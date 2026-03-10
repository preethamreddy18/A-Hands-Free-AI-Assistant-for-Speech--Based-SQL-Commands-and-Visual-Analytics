# 🎙️ AI Assistant for Speech-Based SQL Commands and Visual Analytics

A hands-free AI assistant that converts natural language speech into SQL queries and provides visual analytics. Interact with your database using voice commands and get instant visualizations of your data.

## ✨ Features

- 🎤 **Voice-to-SQL**: Speak naturally to generate SQL queries using AI
- 🎙️ **OpenAI Whisper Integration**: Optional accurate speech-to-text transcription
- 🤖 **Multiple AI Providers**: Supports OpenAI GPT-4, Google Gemini, and OpenRouter
- 📊 **Visual Analytics**: Automatic chart generation (bar, line, pie, scatter plots)
- 🔒 **SQL Safety**: Built-in 4-layer validation and confirmation for dangerous operations
- 💾 **Multi-Database Support**: Work with multiple MySQL databases seamlessly
- 📝 **Query History**: Track your conversation and query execution with context awareness
- 🎨 **Modern UI**: Beautiful, responsive interface with animations
- ⚡ **Real-time Execution**: Instant SQL generation and execution

## 🏗️ Architecture

### Backend (Python/Flask)
- **Flask REST API** for query processing
- **OpenAI Whisper** for speech-to-text transcription (optional)
- **MySQL integration** with smart database detection
- **AI-powered SQL generation** using OpenAI GPT-4o-mini/Gemini/OpenRouter
- **4-layer SQL validation** system
- **Schema caching** for improved performance
- **Comprehensive error handling** with user-friendly messages

### Frontend (React/TypeScript)
- **Dual speech recognition**: Browser Web Speech API + optional Whisper backend
- **Real-time query visualization** with Recharts library
- **Syntax highlighting** for SQL queries
- **Responsive design** with Bootstrap and Framer Motion
- **Confirmation modals** for dangerous operations (DROP, TRUNCATE)

## 📋 Prerequisites

- **Python 3.10+**
- **Node.js 16+** and npm
- **MySQL Server 5.7+**
- **At least one AI API key**:
  - OpenAI API key, or
  - Google Gemini API key, or
  - OpenRouter API key

## 🚀 Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd "A Hands-Free AI Assistant for Speech- Based SQL Commands and Visual Analytics_new"
```

### 2. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Install Python dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env
```

### 3. Configure Environment Variables

Edit `backend/.env` with your settings:

```env
# MySQL Configuration
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=ai_analyst_db

# AI Provider API Keys (set at least one)
OPENAI_API_KEY=your_openai_api_key
GEMINI_API_KEY=your_gemini_api_key
OPENROUTER_API_KEY=your_openrouter_api_key

# Optional: Configure AI Models
OPENAI_MODEL=gpt-4o-mini
GEMINI_MODEL=gemini-2.0-flash
OPENROUTER_MODEL=openrouter/openai/gpt-4o-mini
```

### 4. Frontend Setup

```bash
# Navigate to frontend directory
cd ../frontend

# Install dependencies
npm install
```

### 5. Database Setup

Make sure MySQL is running. The application will automatically:
- Create the database if it doesn't exist
- Set up sample tables (Departments, Employees, Projects)
- Seed with sample data

## ▶️ Running the Application

### Start Backend Server

```bash
# From backend directory
python app.py
```

Backend runs on: `http://localhost:5000`

### Start Frontend Server

```bash
# From frontend directory
npm start
```

Frontend runs on: `http://localhost:3000`

## 🔬 Implementation Details

This system implements five core requirements with modern AI technologies:

### 1. Speech Input 🎤
- **Browser Web Speech API** (default) - No backend needed
- **OpenAI Whisper** (optional) - Backend `/api/transcribe-audio` endpoint
- Supports: mp3, wav, m4a, webm, mp4, mpeg formats

### 2. Speech-to-Text Conversion 🎙️
- **OpenAI Whisper-1 Model** for accurate transcription
- English language optimized
- Handles background noise and accents

### 3. Text-to-SQL Translation 🤖
- **AI Models**: GPT-4o-mini (default), Gemini-2.0-flash, or OpenRouter
- Note: Uses modern alternatives to deprecated T5/Codex
- Context-aware generation with conversation history
- Schema-aware for accurate table/column references

### 4. SQL Validation & Execution ✅
Four-layer validation system:
- **Layer 1**: Command type validation (only allowed commands)
- **Layer 2**: Dangerous operation confirmation (DROP, TRUNCATE)
- **Layer 3**: Syntax sanitization and normalization
- **Layer 4**: Database-level validation with helpful error messages

### 5. Data Visualization 📊
- **Recharts Library** (React-based charting)
- Note: Alternative to Power BI for ease of integration
- Supports: Bar, Line, Area, Pie, Scatter, and Table views
- Interactive tooltips and responsive design

📄 See [IMPLEMENTATION_DETAILS.md](./IMPLEMENTATION_DETAILS.md) for comprehensive technical documentation.

## 📖 Usage

### Voice Commands

1. Click the microphone button to start listening
2. Speak your query naturally, for example:
   - *"Show me all employees"*
   - *"Create a new database called inventory"*
   - *"Update employee salary where id is 5"*
   - *"Delete all records from temporary table"*

### Text Commands

You can also type your queries directly in the text box.

### Query Examples

```sql
-- View data
SELECT * FROM Employees WHERE salary > 50000

-- Create database
CREATE DATABASE IF NOT EXISTS inventory

-- Insert data
INSERT INTO Employees (name, salary, dept_id) VALUES ('John Doe', 75000, 1)

-- Update data
UPDATE Employees SET salary = 80000 WHERE id = 5

-- Dangerous operations (requires confirmation)
DROP TABLE temporary_table
TRUNCATE TABLE logs
```

### Visual Analytics

Charts are automatically generated for SELECT queries:
- **Bar charts** for categorical data
- **Line charts** for time series
- **Pie charts** for distributions
- **Scatter plots** for correlations

## 🛡️ Security Features

- **SQL validation**: Only allowed commands can be executed
- **Confirmation dialogs**: Dangerous operations (DROP, TRUNCATE) require explicit confirmation
- **Database validation**: Checks for database existence before operations
- **Error handling**: User-friendly error messages with actionable suggestions

## 🔧 Configuration

### Allowed SQL Commands

The system allows these SQL commands:
- `SELECT`, `INSERT`, `UPDATE`, `DELETE`
- `CREATE`, `ALTER`, `DROP`
- `TRUNCATE`, `SHOW`, `DESCRIBE`, `EXPLAIN`
- `USE`, `WITH`

### Dangerous Commands

These commands require confirmation:
- `DROP` (tables, databases)
- `TRUNCATE` (clear all table data)

## 🐛 Troubleshooting

### Database Connection Issues

```
Error: 2003 (HY000): Can't connect to MySQL server
```
**Solution**: Check MySQL is running and credentials in `.env` are correct

### Duplicate Database Error

```
Error: 1007 (HY000): Can't create database; database exists
```
**Solution**: Use `CREATE DATABASE IF NOT EXISTS database_name` or drop the existing database first

### AI Provider Errors

```
Error: Authentication failed
```
**Solution**: Verify your API key is valid and has sufficient credits

### Python Version Warning

```
FutureWarning: Python version 3.10 will stop being supported
```
**Solution**: This is just a warning. Upgrade to Python 3.11+ when convenient

## 📁 Project Structure

```
├── backend/
│   ├── app.py                 # Flask application
│   ├── ai_providers.py        # AI integration
│   ├── database.py           # Database operations
│   ├── requirements.txt      # Python dependencies
│   └── .env                  # Environment variables
├── frontend/
│   ├── src/
│   │   ├── components/       # React components
│   │   ├── hooks/           # Custom hooks
│   │   ├── styles/          # CSS styles
│   │   └── types/           # TypeScript types
│   ├── package.json         # Node dependencies
│   └── tsconfig.json        # TypeScript config
└── README.md
```

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- **OpenAI** for GPT models
- **Google** for Gemini AI
- **OpenRouter** for unified AI access
- **Recharts** for beautiful visualizations
- **React Bootstrap** for UI components

## 📧 Support

For issues and questions:
- Open an issue on GitHub
- Check existing issues for solutions
- Review the troubleshooting section

---

