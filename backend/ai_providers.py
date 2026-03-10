import os
import re
from dataclasses import dataclass
from typing import Optional

import google.generativeai as genai
from openai import OpenAI
import requests


@dataclass
class AIProviderConfig:
    provider: str
    api_key: str
    model: str
    base_url: Optional[str] = None


class AIProviderError(RuntimeError):
    pass


def resolve_provider() -> Optional[AIProviderConfig]:
    if os.getenv("OPENAI_API_KEY"):
        return AIProviderConfig(
            provider="openai",
            api_key=os.environ["OPENAI_API_KEY"],
            model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        )
    if os.getenv("GEMINI_API_KEY"):
        return AIProviderConfig(
            provider="gemini",
            api_key=os.environ["GEMINI_API_KEY"],
            model=os.getenv("GEMINI_MODEL", "gemini-1.5-flash"),
        )
    if os.getenv("OPENROUTER_API_KEY"):
        return AIProviderConfig(
            provider="openrouter",
            api_key=os.environ["OPENROUTER_API_KEY"],
            model=os.getenv("OPENROUTER_MODEL", "openrouter/openai/gpt-4o-mini"),
            base_url="https://openrouter.ai/api/v1",
        )
    return None


def _sanitize_sql(sql: str) -> str:
    cleaned = sql.strip()
    cleaned = re.sub(r"```sql|```", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(?i)^sql\s*query\s*:\s*", "", cleaned)
    cleaned = cleaned.replace("\u201c", '"').replace("\u201d", '"')
    cleaned = cleaned.replace("\u2018", "'").replace("\u2019", "'")
    cleaned = re.sub(r";\s*$", "", cleaned)
    
    # Normalize database and table names to lowercase to avoid case-sensitivity issues
    # This handles: USE Database -> USE database, SELECT * FROM Table -> SELECT * FROM table
    def lowercase_identifiers(match):
        # Preserve SQL keywords in uppercase but lowercase identifiers
        parts = match.group(0).split()
        if len(parts) >= 2:
            keyword = parts[0].upper()
            identifier = parts[1].lower().strip('`"\'')
            return f"{keyword} {identifier}"
        return match.group(0)
    
    # Pattern for USE database, FROM table, INTO table, TABLE name
    cleaned = re.sub(r'\b(USE|FROM|INTO|TABLE|DATABASE|JOIN)\s+[`"]?([A-Za-z0-9_]+)[`"]?', 
                     lambda m: f"{m.group(1)} {m.group(2).lower()}", 
                     cleaned, 
                     flags=re.IGNORECASE)
    
    return cleaned.strip()


def _generate_sql_original(question: str, schema: str, conversation_history: Optional[list] = None) -> str:
    config = resolve_provider()
    if not config:
        raise AIProviderError("No AI provider configured. Set OpenAI, Gemini, or OpenRouter API key.")

    # Build context-aware prompt
    system_prompt = (
        "You are an expert MySQL database assistant with deep understanding of user intent and context. "
        "Your task is to:\n"
        "1. Carefully analyze the user's request to identify ALL separate operations they want to perform\n"
        "2. If the request contains MULTIPLE operations (e.g., 'use database AND show tables', 'create table AND insert data'), generate ALL required SQL commands\n"
        "3. Consider the database schema and relationships between tables\n"
        "4. Generate accurate, efficient SQL commands that fulfill ALL the user's needs\n"
        "5. Support all SQL operations: SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, USE, SHOW, etc.\n\n"
        "CRITICAL NAMING CONVENTION:\n"
        "- ALWAYS use lowercase for database names, table names, and column names\n"
        "- Example: USE ankit (not USE Ankit or USE ANKIT)\n"
        "- Example: SELECT * FROM employees (not SELECT * FROM Employees)\n"
        "- SQL keywords can be uppercase (SELECT, FROM, WHERE) but identifiers MUST be lowercase\n\n"
        "Context Understanding Rules:\n"
        "- If user says 'use X AND show/display Y', generate: USE x; followed by appropriate SELECT/SHOW\n"
        "- If user asks to 'create database X AND create table Y', generate both CREATE statements\n"
        "- If user mentions 'show all content/data in database X', generate: USE x; SHOW TABLES; (or SELECT from specific table if mentioned)\n"
        "- If user asks multiple questions separated by 'and', 'then', 'also', generate multiple SQL commands\n"
        "- Separate multiple commands with semicolons\n"
        "- If user mentions 'all', include all relevant records\n"
        "- Infer table names from context (e.g., 'employees' when user says 'workers' or 'staff')\n"
        "- Use JOINs when query involves multiple related tables\n"
        "- Apply reasonable defaults (e.g., ORDER BY for listings, proper WHERE clauses)\n\n"
        "IMPORTANT: When user mentions creating database AND table structure together:\n"
        "- If they say 'create database X with/but/and columns Y Z', interpret as wanting a table\n"
        "- Generate: CREATE TABLE x (columns...)\n"
        "- Include all mentioned field names as VARCHAR(255) by default\n"
        "- Add an auto-increment id as primary key\n"
        "- Example: 'create database ankit but name email mobile' → CREATE TABLE ankit (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255), email VARCHAR(255), mobile VARCHAR(255))\n\n"
        "MULTI-COMMAND EXAMPLES:\n"
        "- 'use ankit database and show all tables' → USE ankit; SHOW TABLES;\n"
        "- 'use ankit and show all content' → USE ankit; SELECT * FROM (first_table_found);\n"
        "- 'create database test and create table users' → CREATE DATABASE test; USE test; CREATE TABLE users (id INT AUTO_INCREMENT PRIMARY KEY);\n\n"
        "CRITICAL: Respond with SQL command(s) ONLY. If multiple operations, separate with semicolons. No markdown, no explanations, no comments. ALL identifiers in lowercase."
    )

    context_section = f"DATABASE SCHEMA:\n{schema}\n\n"
    
    # Add conversation history if available
    if conversation_history:
        history_text = "PREVIOUS CONVERSATION:\n"
        for idx, item in enumerate(conversation_history[-5:], 1):  # Last 5 interactions
            history_text += f"{idx}. User: {item.get('question', '')}\n"
            if item.get('sql'):
                history_text += f"   SQL: {item.get('sql', '')}\n"
                if item.get('executed'):
                    history_text += f"   Status: Executed successfully\n"
        context_section += history_text + "\n"
    
    user_request = (
        f"CURRENT REQUEST:\n{question}\n\n"
        "INSTRUCTIONS:\n"
        "1. Analyze the request to understand which database/table the user is referring to\n"
        "2. If user mentions a specific database name, include it in the query (e.g., SELECT * FROM database.table)\n"
        "3. If database name is mentioned but not in schema, assume user wants to create/use that database\n"
        "4. Generate clear, executable SQL that matches the user's intent\n"
        "5. Use proper database.table notation when user specifies a database\n\n"
        "Generate the appropriate SQL command:"
    )

    full_prompt = context_section + user_request

    if config.provider == "openai":
        # Disable proxy to avoid httpx issues
        import os as _os
        _proxies_backup = {}
        for key in ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy']:
            if key in _os.environ:
                _proxies_backup[key] = _os.environ[key]
                del _os.environ[key]
        
        try:
            client = OpenAI(api_key=config.api_key)
            response = client.chat.completions.create(
                model=config.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": full_prompt}
                ],
                temperature=0.2,  # Slightly higher for better context understanding
                max_tokens=500,
            )
            text = response.choices[0].message.content
        finally:
            # Restore proxy settings
            for key, value in _proxies_backup.items():
                _os.environ[key] = value
    elif config.provider == "gemini":
        genai.configure(api_key=config.api_key)
        model = genai.GenerativeModel(
            model_name=config.model,
            system_instruction=system_prompt
        )
        response = model.generate_content(full_prompt)
        if not response or not response.text:
            raise AIProviderError("Empty response received from Gemini API.")
        text = response.text
    elif config.provider == "openrouter":
        headers = {
            "Authorization": f"Bearer {config.api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": config.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": full_prompt}
            ],
            "temperature": 0.2,
            "max_tokens": 500,
        }
        resp = requests.post(f"{config.base_url}/chat/completions", json=payload, headers=headers, timeout=45)
        if resp.status_code >= 400:
            raise AIProviderError(f"OpenRouter request failed: {resp.status_code} {resp.text}")
        data = resp.json()
        try:
            text = data["choices"][0]["message"]["content"]
        except (KeyError, IndexError) as exc:
            raise AIProviderError("Unexpected OpenRouter response format.") from exc
    else:
        raise AIProviderError(f"Unsupported provider: {config.provider}")

    sanitized = _sanitize_sql(text)
    if not sanitized:
        raise AIProviderError("Generated SQL was empty. Please try rephrasing your question.")
    
    # Validate that it's a recognized SQL command (check first command if multiple)
    first_cmd = sanitized.split(';')[0].strip()
    lowered = first_cmd.lower().strip()
    valid_starts = ["select", "insert", "update", "delete", "create", "alter", "drop", 
                    "show", "describe", "desc", "explain", "truncate", "with", "use"]
    
    if not any(lowered.startswith(cmd) for cmd in valid_starts):
        raise AIProviderError(
            f"AI generated invalid SQL. Got: '{first_cmd[:100]}'. "
            f"Expected SQL command starting with: {', '.join([cmd.upper() for cmd in valid_starts])}"
        )
    
    return sanitized


def generate_sql_with_fallback(question: str, schema: str, conversation_history: Optional[list] = None) -> str:
    """Generate SQL with automatic fallback between providers and retry logic."""
    import time

    # Get all available providers
    providers = []
    # 1️⃣ OpenRouter first
    if os.getenv("OPENROUTER_API_KEY"):
        providers.append(AIProviderConfig(
            provider="openrouter",
            api_key=os.environ["OPENROUTER_API_KEY"],
            model=os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.1-8b-instruct"),
            base_url="https://openrouter.ai/api/v1",
        ))

    # 2️⃣ Gemini second
    if os.getenv("GEMINI_API_KEY"):
        providers.append(AIProviderConfig(
            provider="gemini",
            api_key=os.environ["GEMINI_API_KEY"],
            model=os.getenv("GEMINI_MODEL", "gemini-2.0-flash"),
        ))

    # 3️⃣ OpenAI last
    if os.getenv("OPENAI_API_KEY"):
        providers.append(AIProviderConfig(
            provider="openai",
            api_key=os.environ["OPENAI_API_KEY"],
            model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        ))
    if not providers:
        raise AIProviderError("No AI provider configured. Set OpenAI, Gemini, or OpenRouter API key.")

    # Try each provider with retry logic
    last_error = None
    for config in providers:
        for attempt in range(3):  # Retry up to 3 times per provider
            try:
                # Temporarily set the provider as the active one
                original_env = {}
                for key in ["OPENAI_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "OPENAI_MODEL", "GEMINI_MODEL", "OPENROUTER_MODEL"]:
                    if key in os.environ:
                        original_env[key] = os.environ[key]
                        del os.environ[key]

                # Set current provider
                os.environ[f"{config.provider.upper()}_API_KEY"] = config.api_key
                os.environ[f"{config.provider.upper()}_MODEL"] = config.model

                # Call the original generate_sql function
                result = _generate_sql_original(question, schema, conversation_history)

                # Restore environment
                for key, value in original_env.items():
                    os.environ[key] = value

                return result

            except Exception as e:
                # Restore environment
                for key, value in original_env.items():
                    os.environ[key] = value

                error_msg = str(e).lower()
                last_error = e

                # Check if it's a rate limit error
                if "429" in error_msg or "rate limit" in error_msg or "resource exhausted" in error_msg or "quota exceeded" in error_msg:
                    if attempt < 2:  # Don't wait after last attempt
                        wait_time = (attempt + 1) * 2  # Exponential backoff: 2s, 4s
                        time.sleep(wait_time)
                        continue
                    else:
                        # Try next provider
                        break
                else:
                    # Non-rate-limit error, try next provider immediately
                    break

    # If all providers failed
    if last_error:
        raise AIProviderError(f"All AI providers failed. Last error: {last_error}")
    else:
        raise AIProviderError("Failed to generate SQL: No providers available or all requests failed.")


# Rename the original function and replace it with the fallback version
_generate_sql_original = _generate_sql_original
generate_sql = generate_sql_with_fallback
