# Resume Analyzer - MERN Stack with LLM Integration

A modern, full-stack resume analysis application powered by OpenAI's LLM. Upload a PDF resume and get instant analysis including ATS scores, skills detection, education info, and career suggestions.

## 🎯 Features

- **PDF Resume Upload** - Drag & drop or select PDF files
- **AI-Powered Analysis** - Real OpenAI LLM integration with graceful fallback
- **ATS Score** - Accurate Applicant Tracking System compatibility score (0-100)
- **Skills Detection** - Automatic extraction of technical skills
- **Career Insights** - Job title suggestions and personalized career advice
- **Fresher Detection** - Identifies early-career professionals
- **Source Transparency** - Shows whether analysis used real OpenAI API or mock fallback
- **Data Persistence** - MongoDB integration for storing analyses
- **Modern UI** - Beautiful gradient design with animations

## 🛠️ Tech Stack

**Backend:** Node.js + Express.js, MongoDB + Mongoose, OpenAI API, Multer, pdf-parse, Axios

**Frontend:** React 18.2, Vite 5.0, Pure CSS with animations

**Deployment:** Docker & Docker Compose

## 📋 Prerequisites

- **Docker & Docker Compose** installed ([Download](https://www.docker.com/products/docker-desktop))
- **OpenAI API Key** (optional - will use mock analysis if not provided)
  - Get one: https://platform.openai.com/api-keys

## 🚀 Quick Start (Docker - Recommended)

```powershell
# Navigate to project directory
cd "d:\resume analyzer"

# Start all services (backend, frontend, MongoDB)
docker-compose up -d

# Open in browser
# Frontend: http://localhost:5173
# Backend API: http://localhost:5000
```

Services running:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000
- **MongoDB**: localhost:27017 (with volume persistence)

## 🚀 Manual Setup (Without Docker)

### Backend

```powershell
cd "d:\resume analyzer\backend"

# Install dependencies
npm install

# Create .env file (copy from .env.example or create):
# Windows: Copy-Item .env.example .env
# Then edit .env with your settings

# Environment variables needed:
# OPENAI_API_KEY=sk-proj-your-key-here
# MOCK_MODE=false
# MONGO_URI=mongodb://localhost:27017/resume_analyzer
# NO_MONGO=false

# Start server
npm start
# Runs on http://localhost:5000
```

### Frontend

```powershell
cd "d:\resume analyzer\frontend"

# Install dependencies
npm install

# Create .env file:
# VITE_BACKEND_URL=http://localhost:5000

# Start dev server
npm run dev
# Runs on http://localhost:5173
```

### MongoDB Setup

**Option 1: Docker (easiest)**
```powershell
docker run -d -p 27017:27017 --name mongodb mongo
```

**Option 2: Install locally**
- Download from https://www.mongodb.com/try/download/community
- Install and run MongoDB service
- Update `MONGO_URI` in `.env`

**Option 3: Use MongoDB Atlas (Cloud)**
- Sign up at https://www.mongodb.com/cloud/atlas
- Create cluster and get connection string
- Update `MONGO_URI` in `.env`

## ⚙️ Environment Variables

### Backend (.env)

```env
# OpenAI API (get from https://platform.openai.com/api-keys)
OPENAI_API_KEY=sk-proj-your-key-here
OPENAI_API_URL=https://api.openai.com/v1/chat/completions

# Analysis Mode
MOCK_MODE=false              # false = real OpenAI, true = mock analysis
MOCK_MODE_DEMO=false

# Database
MONGO_URI=mongodb://mongo:27017/resume_analyzer
NO_MONGO=false               # false = use MongoDB, true = skip database

# Server
PORT=5000
NODE_ENV=production
```

### Frontend (.env)

```env
VITE_BACKEND_URL=http://localhost:5000
```

## 🎯 How It Works

**Upload Flow:**
1. Upload PDF → Extract text with pdf-parse
2. Send to LLM (OpenAI API with 3 retry attempts + exponential backoff)
3. On error → Gracefully fallback to heuristic mock analysis
4. Calculate ATS score based on resume structure
5. Save to MongoDB
6. Display results with source badge (OpenAI/Mock/Mock-Fallback)

**ATS Score (0-100) evaluates:**
- Contact information (email, phone, LinkedIn)
- Professional summary/objective section
- Work experience with dates & company names
- Education with degrees & universities
- Dedicated skills section
- Projects & certifications
- Technical keywords density
- Resume structure quality

**Score Guide:**
- 80-100: Excellent ATS compatibility
- 60-79: Good, minor improvements needed
- 40-59: Fair, needs optimization
- 0-39: Poor, major restructuring needed

## 🐳 Docker Commands

```powershell
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f backend     # Backend logs
docker-compose logs -f frontend    # Frontend logs
docker-compose logs mongo          # MongoDB logs

# Rebuild containers
docker-compose up -d --build

# Restart service
docker-compose restart backend

# Remove all containers, volumes, images
docker-compose down -v
```

## 🔧 Troubleshooting

### "Internal Server Error" on Upload
```powershell
# Check if OpenAI API key is valid, or enable mock mode:
# In backend/.env: set MOCK_MODE=true
docker-compose up -d --no-deps --build backend
```

### MongoDB Connection Error
```powershell
# Check if mongo service is running
docker-compose ps

# If not running, restart:
docker-compose restart mongo
```

### Frontend Cannot Connect to Backend
```powershell
# Ensure backend is running
docker-compose logs backend

# Verify VITE_BACKEND_URL in frontend/.env matches backend URL
```

### Port Already in Use (Windows PowerShell)
```powershell
# Find and kill process on port 5000
$pid = (Get-NetTCPConnection -LocalPort 5000).OwningProcess
Stop-Process -Id $pid -Force

# For port 5173
$pid = (Get-NetTCPConnection -LocalPort 5173).OwningProcess
Stop-Process -Id $pid -Force
```

## 📁 Project Structure

```
resume-analyzer/
├── backend/
│   ├── src/
│   │   ├── services/llm.js         # LLM & ATS score logic
│   │   ├── models/Resume.js        # MongoDB schema
│   │   ├── routes/api.js           # API endpoints
│   │   ├── uploads/                # Temp file storage
│   │   └── server.js               # Express server
│   ├── .env                        # Environment config
│   ├── .env.example                # Example env
│   ├── Dockerfile
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx                 # Main React component
│   │   ├── styles.css              # All styling (gradients, animations)
│   │   └── main.jsx                # React entry point
│   ├── .env                        # Frontend config
│   ├── vite.config.js
│   ├── Dockerfile
│   └── package.json
│
├── docker-compose.yml              # Multi-container setup
└── README.md                       # This file
```

## 🔌 API Reference

### POST /api/upload

Upload and analyze a resume.

```bash
curl -X POST http://localhost:5000/api/upload \
  -F "file=@resume.pdf"
```

**Response:**
```json
{
  "id": "507f1f77bcf86cd799439011",
  "analysis": {
    "name": "John Doe",
    "contact": {"email": "john@example.com", "phone": "+1-800-123-4567"},
    "skills": ["JavaScript", "React", "Node.js", "MongoDB"],
    "experience_summary": "Full Stack Developer with 5 years...",
    "education": ["B.Tech Computer Science (2019)"],
    "is_fresher": false,
    "ats_score": 78,
    "software_engineer_match_score": 82,
    "suggested_job_titles": ["Senior Full Stack Developer", "Tech Lead"],
    "career_suggestions": ["Learn cloud technologies", "Develop leadership skills"],
    "source": "openai"
  }
}
```

### GET /api/analysis/:id

Retrieve a previous analysis.

```bash
curl http://localhost:5000/api/analysis/507f1f77bcf86cd799439011
```

### PATCH /api/analysis/:id

Update analysis (e.g., education).

```bash
curl -X PATCH http://localhost:5000/api/analysis/507f1f77bcf86cd799439011 \
  -H "Content-Type: application/json" \
  -d '{"analysis": {"education": ["Updated degree"]}}'
```

## 💡 Tips for Best Results

1. ✅ Include clear contact info (email, phone)
2. ✅ Add professional summary/objective
3. ✅ List work experiences with dates
4. ✅ Include education with institution names
5. ✅ Create dedicated skills section
6. ✅ Use standard formatting (avoid graphics/tables)
7. ✅ Include relevant technical keywords
8. ✅ Keep resume to 1-2 pages

## 🧪 Testing Different Modes

**Mock Mode (No OpenAI needed):**
```powershell
# Set MOCK_MODE=true in backend/.env
# Upload any PDF → Uses heuristic analysis
```

**Real OpenAI Mode:**
```powershell
# Set MOCK_MODE=false + valid OPENAI_API_KEY in backend/.env
# Upload PDF → Shows "OpenAI LLM" badge
```

**Error Fallback Testing:**
```powershell
# Set MOCK_MODE=false + invalid OPENAI_API_KEY
# Upload PDF → Falls back to mock, shows "Mock Fallback" badge
```

## 📚 Resources

- [OpenAI API Docs](https://platform.openai.com/docs)
- [Express.js Guide](https://expressjs.com/)
- [MongoDB Docs](https://docs.mongodb.com/)
- [React Documentation](https://react.dev)
- [Docker Docs](https://docs.docker.com/)

---

**Happy Resume Analyzing! 🎉**
