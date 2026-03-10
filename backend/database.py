import os
import re
from datetime import date, datetime
from decimal import Decimal
from typing import Any, List, Tuple, Optional

import mysql.connector


def _server_connection():
    return mysql.connector.connect(
        host=os.getenv("MYSQL_HOST", "localhost"),
        port=int(os.getenv("MYSQL_PORT", 3306)),
        user=os.getenv("MYSQL_USER", "root"),
        password=os.getenv("MYSQL_PASSWORD", "root"),
        autocommit=True,
    )


def _database_name() -> str:
    return os.getenv("MYSQL_DATABASE", "ai_analyst_db")


def _is_valid_database_name(name: str) -> bool:
    """Validate that a string is a valid MySQL database name."""
    if not name or not name.strip():
        return False
    # MySQL database names can contain letters, digits, underscore, and dollar sign
    # But we'll be more restrictive: alphanumeric and underscore only, no spaces or special chars
    name = name.strip()
    return bool(re.match(r'^[a-zA-Z0-9_]+$', name)) and len(name) > 0 and len(name) <= 64


def _extract_database_from_query(query: str) -> Optional[str]:
    """
    Smart database extraction from SQL queries.
    Extracts database name from:
    - SELECT * FROM database.table
    - USE database
    - CREATE TABLE database.table
    - INSERT INTO database.table
    etc.
    """
    if not query or not query.strip():
        return None
    
    query_upper = query.strip().upper()
    
    # Pattern 1: USE database (highest priority)
    use_match = re.search(r'\bUSE\s+[`"]?(\w+)[`"]?', query_upper, re.IGNORECASE)
    if use_match:
        db_name = use_match.group(1).strip()
        # Validate it's a proper database name
        if _is_valid_database_name(db_name):
            return db_name.lower()
    
    # Pattern 2: database.table format in FROM clause
    # More robust parsing that handles subqueries and complex SQL
    query_lower = query.lower().strip()
    
    # Find FROM clause, but skip if it's in a subquery (inside parentheses)
    # Look for FROM that's not inside parentheses
    paren_count = 0
    from_pos = -1
    for i, char in enumerate(query_lower):
        if char == '(':
            paren_count += 1
        elif char == ')':
            paren_count -= 1
        elif paren_count == 0 and query_lower[i:i+5] == ' from ':
            from_pos = i + 1
            break
    
    if from_pos != -1:
        after_from = query[from_pos + 5:].strip()
        # Skip if it starts with '(' (subquery)
        if not after_from.startswith('('):
            # Extract the table name part (stop at space, comma, WHERE, JOIN, etc.)
            # Look for database.table pattern
            match = re.search(r'^[`"]?([a-zA-Z0-9_]+)[`"]?\s*\.\s*[`"]?([a-zA-Z0-9_]+)[`"]?', after_from)
            if match:
                db_name = match.group(1).strip()
                # Validate it's a proper database name
                if _is_valid_database_name(db_name):
                    return db_name.lower()
    
    # Pattern 3: database.table in INSERT INTO
    insert_match = re.search(r'\bINSERT\s+INTO\s+[`"]?([a-zA-Z0-9_]+)[`"]?\s*\.\s*[`"]?([a-zA-Z0-9_]+)[`"]?', 
                             query_upper, re.IGNORECASE)
    if insert_match:
        db_name = insert_match.group(1).strip()
        if _is_valid_database_name(db_name):
            return db_name.lower()
    
    # Pattern 4: CREATE DATABASE or DROP DATABASE
    create_db_match = re.search(r'\b(?:CREATE|DROP)\s+DATABASE\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?[`"]?(\w+)[`"]?', 
                                query_upper, re.IGNORECASE)
    if create_db_match:
        return None  # Don't auto-USE when creating/dropping
    
    return None


def init_database() -> None:
    """Ensure database, schema, and starter data exist."""
    db_name = _database_name()
    conn = _server_connection()
    try:
        cursor = conn.cursor()
        try:
            cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{db_name}`")
            cursor.execute(f"USE `{db_name}`")
            _create_schema(cursor)
            _seed_sample_data(cursor)
        finally:
            cursor.close()
    finally:
        conn.close()


def _create_schema(cursor) -> None:
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS Departments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            dept_name VARCHAR(100) NOT NULL UNIQUE
        )
        """
    )
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS Employees (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            salary DECIMAL(10, 2) NOT NULL,
            dept_id INT,
            CONSTRAINT fk_employees_departments FOREIGN KEY (dept_id)
                REFERENCES Departments(id)
                ON DELETE SET NULL
        )
        """
    )
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS Sales (
            id INT AUTO_INCREMENT PRIMARY KEY,
            employee_id INT NOT NULL,
            product_name VARCHAR(100) NOT NULL,
            sale_amount DECIMAL(10, 2) NOT NULL,
            sale_date DATE NOT NULL,
            CONSTRAINT fk_sales_employees FOREIGN KEY (employee_id)
                REFERENCES Employees(id)
                ON DELETE CASCADE
        )
        """
    )


def _seed_sample_data(cursor) -> None:
    cursor.execute("SELECT COUNT(*) FROM Departments")
    if cursor.fetchone()[0] == 0:
        cursor.executemany(
            "INSERT INTO Departments (dept_name) VALUES (%s)",
            [("Engineering",), ("Sales",), ("Finance",), ("Marketing",)],
        )

    cursor.execute("SELECT COUNT(*) FROM Employees")
    if cursor.fetchone()[0] == 0:
        cursor.executemany(
            "INSERT INTO Employees (name, salary, dept_id) VALUES (%s, %s, %s)",
            [
                ("Alice Johnson", 95000.00, 1),
                ("Brian Smith", 87000.00, 1),
                ("Cynthia Lee", 72000.00, 2),
                ("Daniel Perez", 65000.00, 2),
                ("Eva Green", 81000.00, 3),
                ("Frank Moore", 59000.00, 4),
            ],
        )

    cursor.execute("SELECT COUNT(*) FROM Sales")
    if cursor.fetchone()[0] == 0:
        cursor.executemany(
            """
            INSERT INTO Sales (employee_id, product_name, sale_amount, sale_date)
            VALUES (%s, %s, %s, %s)
            """,
            [
                (3, "Premium Support", 5400.00, "2024-01-15"),
                (4, "Onboarding Package", 3200.00, "2024-02-03"),
                (3, "AI Upgrade", 8800.00, "2024-03-22"),
                (2, "Automation Toolkit", 12300.00, "2024-04-12"),
                (1, "Analytics Suite", 17800.00, "2024-02-26"),
                (5, "Financial Audit", 4600.00, "2024-05-30"),
            ],
        )


def _database_connection():
    return mysql.connector.connect(
        host=os.getenv("MYSQL_HOST", "localhost"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.getenv("MYSQL_USER", "root"),
        password=os.getenv("MYSQL_PASSWORD", "root"),
        database=_database_name(),
    )


def fetch_schema_statements() -> str:
    """Fetch schema with sample data insights for better AI context from ALL databases."""
    statements: List[str] = []
    conn = _server_connection()
    try:
        cursor = conn.cursor()
        try:
            # Get all databases
            cursor.execute("SHOW DATABASES")
            databases = [row[0] for row in cursor.fetchall()]
            
            # Skip system databases
            system_dbs = {'information_schema', 'mysql', 'performance_schema', 'sys'}
            user_databases = [db for db in databases if db not in system_dbs]
            
            for db_name in user_databases:
                try:
                    statements.append(f"-- DATABASE: {db_name}")
                    statements.append(f"USE `{db_name}`;")
                    
                    # Switch to the database
                    cursor.execute(f"USE `{db_name}`")
                    
                    # Get tables in this database
                    cursor.execute("SHOW TABLES")
                    tables = [row[0] for row in cursor.fetchall()]
                    
                    if not tables:
                        statements.append(f"-- No tables in {db_name}")
                        statements.append("")
                        continue
                    
                    for table in tables:
                        try:
                            # Get table structure
                            cursor.execute(f"SHOW CREATE TABLE `{table}`")
                            result = cursor.fetchone()
                            if result and len(result) >= 2:
                                create_stmt = result[1]  # Get the CREATE TABLE statement
                                statements.append(f"-- Table: {db_name}.{table}")
                                statements.append(f"{create_stmt}")
                            else:
                                statements.append(f"-- Table: {db_name}.{table}")
                                statements.append(f"-- Could not retrieve CREATE TABLE statement")
                            
                            # Get row count for context
                            cursor.execute(f"SELECT COUNT(*) FROM `{table}`")
                            row_count_result = cursor.fetchone()
                            row_count = row_count_result[0] if row_count_result else 0
                            statements.append(f"-- Row count: {row_count}")
                            
                            # Get sample data (first 3 rows) for AI to understand data patterns
                            if row_count > 0:
                                cursor.execute(f"SELECT * FROM `{table}` LIMIT 3")
                                sample_rows = cursor.fetchall()
                                columns = [desc[0] for desc in cursor.description]
                                statements.append(f"-- Sample data (columns: {', '.join(columns)}):")
                                for row in sample_rows:
                                    statements.append(f"--   {row}")
                            
                            statements.append("")  # Empty line between tables
                        except Exception as table_error:
                            statements.append(f"-- Error processing table {db_name}.{table}: {str(table_error)}")
                            statements.append("")
                    
                    statements.append("")  # Empty line between databases
                except Exception as db_error:
                    statements.append(f"-- Error processing database {db_name}: {str(db_error)}")
                    statements.append("")
        finally:
            cursor.close()
    finally:
        conn.close()
    return "\n".join(statements)


def execute_select_query(query: str, database: Optional[str] = None) -> Tuple[List[str], List[List[Any]]]:
    """Execute a SELECT query with smart database detection and error handling."""
    conn = _server_connection()  # Connect to server first
    try:
        cursor = conn.cursor()
        try:
            # Use provided database or extract from query
            db_to_use = database or _extract_database_from_query(query)
            if db_to_use:
                # Validate database name before using it
                if not _is_valid_database_name(db_to_use):
                    # If extraction returned invalid name, fall back to default
                    db_to_use = None
                else:
                    # Check if database exists (case-insensitive)
                    cursor.execute("SHOW DATABASES")
                    available_dbs = [row[0] for row in cursor.fetchall()]
                    available_dbs_lower = [db.lower() for db in available_dbs]
                    if db_to_use.lower() not in available_dbs_lower:
                        raise mysql.connector.Error(
                            f"Database '{db_to_use}' does not exist. Available databases: {', '.join(available_dbs)}"
                        )
                # Find the correct case
                index = available_dbs_lower.index(db_to_use.lower())
                actual_db = available_dbs[index]
                cursor.execute(f"USE `{actual_db}`")
            else:
                # Use default database
                cursor.execute(f"USE `{_database_name()}`")
            
            cursor.execute(query)
            columns = [desc[0] for desc in cursor.description]
            raw_rows = cursor.fetchall()
            rows: List[List[Any]] = []
            for row in raw_rows:
                formatted: List[Any] = []
                for value in row:
                    if isinstance(value, Decimal):
                        formatted.append(float(value))
                    elif isinstance(value, (datetime, date)):
                        formatted.append(value.isoformat())
                    else:
                        formatted.append(value)
                rows.append(formatted)
        finally:
            cursor.close()
    finally:
        conn.close()
    return columns, rows


def execute_write_query(query: str, database: Optional[str] = None) -> Tuple[int, str]:
    """
    Execute a write query (INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, TRUNCATE).
    Returns (affected_rows, success_message) with smart database detection and error handling.
    """
    conn = _server_connection()  # Connect to server first
    try:
        cursor = conn.cursor()
        try:
            # Use provided database or extract from query
            db_to_use = database or _extract_database_from_query(query)
            query_upper = query.strip().upper()
            
            # Special handling for CREATE DATABASE to check if it already exists
            if query_upper.startswith("CREATE DATABASE"):
                # Extract database name from CREATE DATABASE query
                create_db_match = re.search(r'CREATE\s+DATABASE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"]?(\w+)[`"]?', 
                                           query, re.IGNORECASE)
                if create_db_match:
                    new_db_name = create_db_match.group(1)
                    if _is_valid_database_name(new_db_name):
                        cursor.execute("SHOW DATABASES")
                        existing_dbs = [row[0].lower() for row in cursor.fetchall()]
                        
                        # If database exists and query doesn't have IF NOT EXISTS
                        if new_db_name.lower() in existing_dbs and 'IF NOT EXISTS' not in query_upper:
                            raise mysql.connector.Error(
                                f"Database '{new_db_name}' already exists. "
                                f"Use 'CREATE DATABASE IF NOT EXISTS {new_db_name}' to create it only if it doesn't exist, "
                                f"or 'DROP DATABASE {new_db_name}' first to recreate it."
                            )
            
            if db_to_use:
                # Validate database name before using it
                if not _is_valid_database_name(db_to_use):
                    # If extraction returned invalid name, fall back to default
                    db_to_use = None
                elif not query_upper.startswith("CREATE DATABASE"):
                    # Check if database exists (except for CREATE DATABASE)
                    cursor.execute("SHOW DATABASES")
                    available_dbs = [row[0] for row in cursor.fetchall()]
                    available_dbs_lower = [db.lower() for db in available_dbs]
                    if db_to_use.lower() not in available_dbs_lower:
                        raise mysql.connector.Error(
                            f"Database '{db_to_use}' does not exist. Available databases: {', '.join(available_dbs)}"
                        )
                    # Find the correct case
                    index = available_dbs_lower.index(db_to_use.lower())
                    actual_db = available_dbs[index]
                    cursor.execute(f"USE `{actual_db}`")
            else:
                # Use default database for table operations
                if not query_upper.startswith(("CREATE DATABASE", "DROP DATABASE", "SHOW")):
                    cursor.execute(f"USE `{_database_name()}`")
            
            cursor.execute(query)
            conn.commit()
            
            affected_rows = cursor.rowcount
            
            # Generate appropriate success message
            query_upper = query.strip().upper()
            if query_upper.startswith("CREATE DATABASE"):
                message = "Database created successfully."
            elif query_upper.startswith("CREATE TABLE"):
                message = "Table created successfully."
            elif query_upper.startswith("CREATE"):
                message = "Object created successfully."
            elif query_upper.startswith("ALTER"):
                message = "Object altered successfully."
            elif query_upper.startswith("DROP DATABASE"):
                message = "Database dropped successfully."
            elif query_upper.startswith("DROP TABLE"):
                message = "Table dropped successfully."
            elif query_upper.startswith("DROP"):
                message = "Object dropped successfully."
            elif query_upper.startswith("TRUNCATE"):
                message = "Table truncated successfully."
            elif query_upper.startswith("INSERT"):
                message = f"Inserted {affected_rows} row(s) successfully."
            elif query_upper.startswith("UPDATE"):
                message = f"Updated {affected_rows} row(s) successfully."
            elif query_upper.startswith("DELETE"):
                message = f"Deleted {affected_rows} row(s) successfully."
            else:
                message = f"Query executed successfully. Affected rows: {affected_rows}"
            
            return affected_rows, message
        finally:
            cursor.close()
    finally:
        conn.close()
