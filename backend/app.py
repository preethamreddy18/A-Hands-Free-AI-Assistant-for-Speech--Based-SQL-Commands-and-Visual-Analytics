import logging
import os
import re
import time
from typing import Any, Dict
import tempfile

import mysql.connector
import pandas as pd
from dotenv import load_dotenv
from flask import Blueprint, Flask, jsonify, request
from flask_cors import CORS
from werkzeug.utils import secure_filename
from openai import OpenAI

from ai_providers import AIProviderError, generate_sql
from database import (
    execute_select_query,
    execute_write_query,
    fetch_schema_statements,
    init_database,
)


# Allowed SQL command types
ALLOWED_COMMANDS = {
    "SELECT", "INSERT", "UPDATE", "DELETE", "CREATE", "ALTER", "DROP",
    "TRUNCATE", "SHOW", "DESCRIBE", "DESC", "EXPLAIN", "WITH", "USE"
}

# Dangerous commands that require explicit confirmation
DANGEROUS_COMMANDS = {"DROP", "TRUNCATE"}

SCHEMA_CACHE_TTL_SECONDS = 300
_schema_cache: Dict[str, Any] = {"value": "", "expires_at": 0.0}
_conversation_history: list = []  # Store conversation context

api_bp = Blueprint("api", __name__, url_prefix="/api")


@api_bp.post("/transcribe-audio")
def api_transcribe_audio():
    """
    Speech-to-Text using OpenAI Whisper.
    Accepts audio file upload and returns transcribed text.
    """
    if 'audio' not in request.files:
        return jsonify({"error": "No audio file provided"}), 400
    
    audio_file = request.files['audio']
    
    if not audio_file or audio_file.filename == '':
        return jsonify({"error": "Empty audio file"}), 400
    
    # Validate file extension
    allowed_extensions = {'.mp3', '.mp4', '.mpeg', '.mpga', '.m4a', '.wav', '.webm'}
    file_ext = os.path.splitext(audio_file.filename)[1].lower()
    
    if file_ext not in allowed_extensions:
        return jsonify({"error": f"Unsupported audio format. Allowed: {', '.join(allowed_extensions)}"}), 400
    
    # Check if OpenAI API key is available
    openai_api_key = os.getenv("OPENAI_API_KEY")
    if not openai_api_key:
        return jsonify({"error": "OpenAI API key not configured. Please set OPENAI_API_KEY in .env file"}), 500
    
    try:
        # Save uploaded file to temporary location
        with tempfile.NamedTemporaryFile(delete=False, suffix=file_ext) as temp_audio:
            audio_file.save(temp_audio.name)
            temp_audio_path = temp_audio.name
        
        try:
            # Use OpenAI Whisper for transcription
            client = OpenAI(api_key=openai_api_key)
            
            with open(temp_audio_path, 'rb') as audio:
                transcript = client.audio.transcriptions.create(
                    model="whisper-1",
                    file=audio,
                    language="en"  # Specify English for better accuracy
                )
            
            transcribed_text = transcript.text.strip()
            
            logging.info(f"Whisper transcription: {transcribed_text}")
            
            return jsonify({
                "transcript": transcribed_text,
                "model": "whisper-1"
            })
            
        finally:
            # Clean up temporary file
            if os.path.exists(temp_audio_path):
                os.unlink(temp_audio_path)
                
    except Exception as exc:
        logging.exception("Failed to transcribe audio with Whisper")
        return jsonify({"error": f"Transcription failed: {str(exc)}"}), 500


@api_bp.post("/generate-sql")
def api_generate_sql():
    payload: Dict[str, Any] = request.get_json(force=True, silent=True) or {}
    question = (payload.get("question") or "").strip()
    if not question:
        return jsonify({"error": "Question is required."}), 400

    try:
        schema = _get_schema_context()
    except Exception as exc:  # pragma: no cover - defensive
        logging.exception("Failed to fetch schema context for AI prompt")
        return jsonify({"error": f"Unable to load schema: {exc}"}), 500

    try:
        # Pass conversation history for better context understanding
        sql_query = generate_sql(question=question, schema=schema, conversation_history=_conversation_history)
        
        # Log the generated SQL for debugging
        logging.info(f"Generated SQL: {sql_query}")
        
        # Store in conversation history
        _conversation_history.append({
            "question": question,
            "sql": sql_query
        })
        
        # Keep only last 10 interactions to prevent memory bloat
        if len(_conversation_history) > 10:
            _conversation_history.pop(0)
            
    except AIProviderError as exc:
        logging.error(f"AI Provider Error: {exc}")
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:  # pragma: no cover - defensive
        logging.exception("Unexpected error while generating SQL")
        return jsonify({"error": f"Failed to generate SQL: {exc}"}), 500

    return jsonify({"sql_query": sql_query})


@api_bp.post("/execute-sql")
def api_execute_sql():
    payload: Dict[str, Any] = request.get_json(force=True, silent=True) or {}
    query = (payload.get("query") or "").strip()
    if not query:
        return jsonify({"error": "Query is required."}), 400

    # Split multiple commands if separated by semicolons
    queries = [q.strip() for q in query.split(';') if q.strip()]
    
    if len(queries) == 0:
        return jsonify({"error": "No valid SQL commands found."}), 400
    
    # Handle single query (most common case)
    if len(queries) == 1:
        return _execute_single_query(queries[0])
    
    # Handle multiple queries
    return _execute_multiple_queries(queries)


def _execute_single_query(query: str):
    """Execute a single SQL query."""
    query_type = _get_query_type(query)
    
    if not query_type:
        return jsonify({"error": "Unable to determine SQL command type."}), 400
    
    if query_type not in ALLOWED_COMMANDS:
        return jsonify({"error": f"Command type '{query_type}' is not allowed."}), 403

    try:
        # Execute based on query type
        if query_type in ["SELECT", "SHOW", "DESCRIBE", "DESC", "EXPLAIN", "WITH"]:
            # Read-only queries
            columns, rows = execute_select_query(query)
            result = jsonify({"columns": columns, "rows": rows})
        else:
            # Write queries (INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, TRUNCATE)
            affected_rows, message = execute_write_query(query)
            
            # Clear schema cache for DDL commands
            if query_type in ["CREATE", "ALTER", "DROP"]:
                _schema_cache["expires_at"] = 0.0
            
            result = jsonify({
                "affected_rows": affected_rows,
                "message": message,
                "query_type": query_type
            })
        
        # Update conversation history with execution result
        if _conversation_history and _conversation_history[-1].get("sql") == query:
            _conversation_history[-1]["executed"] = True
            _conversation_history[-1]["result_type"] = query_type
        
        return result
    except mysql.connector.Error as exc:  # MySQL specific errors
        error_msg = str(exc)
        
        # Make error messages more user-friendly
        if "Table" in error_msg and "doesn't exist" in error_msg:
            table_match = re.search(r"Table '([^']+)' doesn't exist", error_msg)
            if table_match:
                error_msg = f"❌ Table '{table_match.group(1)}' does not exist. Please create it first or check the table name."
        elif "Can't create database" in error_msg and "database exists" in error_msg:
            db_match = re.search(r"Can't create database '([^']+)'", error_msg)
            db_name = db_match.group(1) if db_match else "specified database"
            error_msg = f"❌ Database '{db_name}' already exists. Use 'CREATE DATABASE IF NOT EXISTS {db_name}' to avoid this error, or use 'DROP DATABASE {db_name}' first if you want to recreate it."
        elif "database" in error_msg.lower() and "doesn't exist" in error_msg.lower():
            error_msg = f"❌ {error_msg} Please create the database first or check the database name."
        elif "Unknown column" in error_msg:
            error_msg = f"❌ {error_msg} Please check your column names."
        elif "Duplicate entry" in error_msg:
            error_msg = f"❌ Duplicate entry detected. {error_msg}"
        elif "Data too long" in error_msg:
            error_msg = f"❌ Data too long for column. {error_msg}"
        elif "Cannot add or update a child row" in error_msg:
            error_msg = f"❌ Foreign key constraint failed. {error_msg}"
        else:
            error_msg = f"❌ Database error: {error_msg}"
        
        logging.warning(f"SQL execution error: {error_msg}")
        return jsonify({"error": error_msg}), 400
    except Exception as exc:  # pragma: no cover - defensive
        logging.exception("Failed to execute SQL query")
        return jsonify({"error": f"❌ Unexpected error: {str(exc)}"}), 500


def _execute_multiple_queries(queries: list):
    """Execute multiple SQL queries and return combined results."""
    results = []
    all_columns = []
    all_rows = []
    messages = []
    total_affected = 0
    current_database = None  # Track current database context
    
    try:
        for idx, query in enumerate(queries, 1):
            query_type = _get_query_type(query)
            
            if not query_type:
                messages.append(f"⚠️ Query {idx}: Unable to determine command type")
                continue
            
            if query_type not in ALLOWED_COMMANDS:
                messages.append(f"⚠️ Query {idx}: Command '{query_type}' not allowed")
                continue
            
            # Execute query
            if query_type in ["SELECT", "SHOW", "DESCRIBE", "DESC", "EXPLAIN", "WITH"]:
                columns, rows = execute_select_query(query, current_database)
                all_columns = columns  # Use last SELECT result
                all_rows.extend(rows)
                messages.append(f"✅ Query {idx} ({query_type}): Retrieved {len(rows)} rows")
            elif query_type == "USE":
                # Extract database name from USE statement
                db_match = re.search(r'\bUSE\s+[`"]?(\w+)[`"]?', query.strip(), re.IGNORECASE)
                if db_match:
                    current_database = db_match.group(1).lower()
                    # Validate database exists
                    try:
                        execute_write_query(query)
                        messages.append(f"✅ Query {idx}: Database context switched to '{current_database}'")
                    except Exception as e:
                        messages.append(f"❌ Query {idx}: Failed to switch database - {str(e)}")
                        current_database = None
                else:
                    messages.append(f"⚠️ Query {idx}: Invalid USE statement")
            else:
                affected_rows, message = execute_write_query(query, current_database)
                total_affected += affected_rows
                messages.append(f"✅ Query {idx} ({query_type}): {message}")
                
                # Clear schema cache for DDL commands
                if query_type in ["CREATE", "ALTER", "DROP"]:
                    _schema_cache["expires_at"] = 0.0
        
        # Determine what to return based on results
        if all_rows:
            # If there are SELECT results, return them
            return jsonify({
                "columns": all_columns,
                "rows": all_rows,
                "messages": messages,
                "multi_query": True
            })
        else:
            # Otherwise return write operation summary
            return jsonify({
                "affected_rows": total_affected,
                "message": "\n".join(messages),
                "query_type": "MULTI",
                "messages": messages,
                "multi_query": True
            })
            
    except mysql.connector.Error as exc:
        error_msg = f"❌ Database error in multi-query execution: {str(exc)}"
        logging.warning(f"SQL execution error: {error_msg}")
        return jsonify({
            "error": error_msg,
            "partial_results": messages
        }), 400
    except Exception as exc:
        logging.exception("Failed to execute multi-query SQL")
        return jsonify({
            "error": f"❌ Unexpected error: {str(exc)}",
            "partial_results": messages
        }), 500


@api_bp.post("/clear-history")
def api_clear_history():
    """Clear conversation history for a fresh start."""
    global _conversation_history
    _conversation_history = []
    return jsonify({"message": "Conversation history cleared."})


@api_bp.post("/upload-excel")
def api_upload_excel():
    """Upload Excel file, create database/table, and import data."""
    if 'file' not in request.files:
        return jsonify({"error": "No file provided."}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No file selected."}), 400
    
    if not file.filename.endswith(('.xlsx', '.xls', '.csv')):
        return jsonify({"error": "Only Excel files (.xlsx, .xls) and CSV files (.csv) are supported."}), 400
    
    try:
        # Read file based on extension
        if file.filename.endswith('.csv'):
            df = pd.read_csv(file)
        else:
            df = pd.read_excel(file, engine='openpyxl')
        
        if df.empty:
            return jsonify({"error": "File is empty."}), 400
        
        # Clean column names: remove NaN columns and clean names
        df.columns = [str(col).strip() for col in df.columns]
        df = df.loc[:, df.columns.notna() & (df.columns != 'nan') & (df.columns != '')]
        if df.empty:
            return jsonify({"error": "No valid columns found in Excel file."}), 400
        
        # Generate table name from filename
        table_name = secure_filename(file.filename.rsplit('.', 1)[0].lower().replace(' ', '_'))
        db_name = f"{table_name}_db"
        
        # Create database and table
        conn = mysql.connector.connect(
            host=os.getenv("MYSQL_HOST", "localhost"),
            port=int(os.getenv("MYSQL_PORT", 3306)),
            user=os.getenv("MYSQL_USER", "root"),
            password=os.getenv("MYSQL_PASSWORD", "root"),
        )
        cursor = conn.cursor()
        
        # Create database
        cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{db_name}`")
        cursor.execute(f"USE `{db_name}`")
        
        # Create table based on DataFrame
        columns = []
        for col in df.columns:
            col_name = str(col).lower().replace(' ', '_').replace('-', '_').replace('.', '_')
            # Infer data type
            if df[col].dtype == 'object':
                col_type = "VARCHAR(255)"
            elif 'int' in str(df[col].dtype):
                col_type = "INT"
            elif 'float' in str(df[col].dtype):
                col_type = "FLOAT"
            elif 'datetime' in str(df[col].dtype):
                col_type = "DATETIME"
            else:
                col_type = "VARCHAR(255)"
            columns.append(f"`{col_name}` {col_type}")
        
        create_table_sql = f"CREATE TABLE IF NOT EXISTS `{table_name}` (id INT AUTO_INCREMENT PRIMARY KEY, {', '.join(columns)})"
        cursor.execute(create_table_sql)
        
        # Insert data, handling NaN values
        for _, row in df.iterrows():
            values = []
            for col in df.columns:
                val = row[col]
                if pd.isna(val):
                    values.append(None)
                else:
                    values.append(val)
            placeholders = ', '.join(['%s'] * len(values))
            col_names = [f'`{str(col).lower().replace(" ", "_").replace("-", "_").replace(".", "_")}`' for col in df.columns]
            insert_sql = f"INSERT INTO `{table_name}` ({', '.join(col_names)}) VALUES ({placeholders})"
            cursor.execute(insert_sql, values)
        
        conn.commit()
        cursor.close()
        conn.close()
        
        # Clear schema cache
        _schema_cache["expires_at"] = 0.0
        
        return jsonify({
            "message": f"Successfully imported {len(df)} rows into database '{db_name}', table '{table_name}'.",
            "database": db_name,
            "table": table_name,
            "rows_imported": len(df),
            "columns": list(df.columns),
            "file_type": "csv" if file.filename.endswith('.csv') else "excel"
        })
        
    except Exception as exc:
        logging.exception("Failed to upload Excel file")
        return jsonify({"error": f"Failed to process Excel file: {str(exc)}"}), 500


def health_check():
    return jsonify({"status": "ok"})


def create_app() -> Flask:
    load_dotenv()
    logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))

    cors_origins = os.getenv("CORS_ORIGINS", "*")

    global SCHEMA_CACHE_TTL_SECONDS
    try:
        SCHEMA_CACHE_TTL_SECONDS = int(os.getenv("SCHEMA_CACHE_TTL", str(SCHEMA_CACHE_TTL_SECONDS)))
    except ValueError:
        SCHEMA_CACHE_TTL_SECONDS = 300

    flask_app = Flask(__name__)
    flask_app.config["JSON_SORT_KEYS"] = False
    flask_app.config["JSONIFY_PRETTYPRINT_REGULAR"] = False

    CORS(flask_app, resources={r"/api/*": {"origins": cors_origins}})

    flask_app.register_blueprint(api_bp)
    flask_app.add_url_rule("/health", "health_check", health_check, methods=["GET"])

    try:
        init_database()
    except Exception as exc:  # pragma: no cover - defensive
        flask_app.logger.exception("Failed to initialize MySQL database")
        raise

    return flask_app


def _get_query_type(query: str) -> str:
    """Extract the SQL command type from a query."""
    # Remove comments and normalize
    cleaned = re.sub(r"/\*.*?\*/", "", query, flags=re.DOTALL)
    cleaned = re.sub(r"--.*?$", "", cleaned, flags=re.MULTILINE)
    cleaned = cleaned.strip().upper()
    
    # Check for common SQL commands
    for cmd in ALLOWED_COMMANDS:
        if cleaned.startswith(cmd):
            return cmd
    
    return ""


def _get_schema_context() -> str:
    now = time.time()
    ttl = max(5, SCHEMA_CACHE_TTL_SECONDS)
    if now >= _schema_cache["expires_at"]:
        schema = fetch_schema_statements()
        _schema_cache["value"] = schema
        _schema_cache["expires_at"] = now + ttl
    return _schema_cache["value"]


app = create_app()


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", 5000)),
        debug=os.getenv("FLASK_DEBUG", "false").lower() == "true",
    )
