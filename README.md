# Parent Verification and Student Information Chatbot System

A secure chatbot system that enables parents to access their child's academic information through a conversational interface after proper authentication.

## Features

### Fully Interactive Conversational Flow
- Chat starts with a greeting and asks what the parent would like to check
- Verification happens **inside the chat** when parent requests information
- Step-by-step: Registration Number → Phone → OTP
- After verification, responds with requested data and follow-up questions
- Handles "Yes/No" for follow-ups (e.g., "Would you like subject-wise attendance?")

### Chatbot Capabilities
- **Academic Monitoring** - Overall/subject-wise/semester attendance, low attendance alerts
- **Academic Status** - Backlogs, repeated subjects, course completion
- **Performance** - Current/year-wise/semester CGPA, subject-wise marks
- **Notifications** - Upcoming exams, assignment deadlines, announcements
- **Financial** - Fee status, pending fees, payment history, scholarship
- **Contacts** - Faculty, class advisor, academic office
- **Insights** - Strong/weak subjects, improvement suggestions

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Backend**: Node.js, Express
- **Database**: SQLite (better-sqlite3)

## Setup

### Prerequisites
- Node.js 18+
- npm

### Quick Start

```bash
# Install all dependencies
cd backend; npm install
cd ../frontend; npm install

# Initialize database with sample data
cd backend
npm run init-db
npm run seed

# Terminal 1 - Start backend (if port 3001 is busy, it will try 3002, 3003...)
cd backend; npm start

# Terminal 2 - Start frontend
cd frontend; npm run dev
```

**If you get "Port 3001 in use"**: The backend will try 3002, 3003, etc. If it starts on 3002, run frontend with:
```powershell
$env:VITE_API_PORT=3002; npm run dev
```
To free port 3001, run: `.\free-port.ps1` (PowerShell) or close the app using that port.

- **Backend** runs on http://localhost:3001
- **Frontend** runs on http://localhost:5173 (proxies API to backend)

### Test Credentials (after seeding)
- **Registration Number**: `REG2024001`
- **Parent Phone**: `9876512345`

**How to use:** Open the chat, say e.g. "I want to check attendance" → enter reg number → phone → OTP (demo shows OTP in response). After verification, ask for attendance, marks, fees, etc. Use "logout" or "exit" to end the session.

### Manual MySQL Workbench setup

Use this if you want to create and populate the database manually in MySQL Workbench (e.g. for a MySQL-backed deployment). The app currently uses SQLite; these scripts give you the same schema and sample data in MySQL.

**What to include:**

1. **Prerequisites**
   - MySQL Server 8.x (or 5.7+) installed and running.
   - MySQL Workbench installed.

2. **Create a connection in MySQL Workbench**
   - Host: `127.0.0.1` (or your MySQL host).
   - Port: `3306`.
   - Username / password: your MySQL user (e.g. `root` or a dedicated app user).

3. **Create database and tables**
   - Open and run: `backend/sql/mysql_schema.sql`.
   - This creates database `parent_chatbot_db` and all tables (students, parents, subjects, semesters, student_subjects, attendance, fees, notifications, faculty_contacts, academic_events, otp_sessions, chat_sessions) plus indexes.

4. **Load sample data**
   - Open and run: `backend/sql/mysql_seed.sql`.
   - Inserts one sample student (REG2024001, parent phone 9876512345), subjects, semesters, marks, attendance, fees, notifications, faculty, and academic events.

5. **Optional: app connection (when using MySQL)**
   - Create a user and grant access, e.g.:
     ```sql
     CREATE USER 'chatbot_app'@'localhost' IDENTIFIED BY 'your_password';
     GRANT ALL ON parent_chatbot_db.* TO 'chatbot_app'@'localhost';
     FLUSH PRIVILEGES;
     ```
   - In `backend/.env` you would then set (once the backend supports MySQL): `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=parent_chatbot_db`.

**Files:**
- `backend/sql/mysql_schema.sql` — schema only.
- `backend/sql/mysql_seed.sql` — sample data (run after schema).

## Project Structure

```
├── backend/
│   ├── routes/
│   │   ├── auth.js      # Authentication endpoints
│   │   └── chatbot.js   # Chat & data retrieval
│   ├── scripts/
│   │   ├── initDb.js    # Database schema
│   │   └── seedDb.js    # Sample data
│   ├── db.js
│   └── server.js
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── AuthFlow.tsx
│       │   └── ChatInterface.tsx
│       ├── App.tsx
│       └── main.tsx
└── README.md
```

## API Endpoints

### Auth
- `POST /api/auth/verify-registration` - Verify student registration number
- `POST /api/auth/verify-phone` - Verify parent phone (direct auth)
- `POST /api/auth/request-otp` - Request OTP
- `POST /api/auth/verify-otp` - Verify OTP
- `POST /api/auth/validate-session` - Validate session
- `POST /api/auth/logout` - End session

### Chatbot (requires X-Session-Id header)
- `POST /api/chatbot/chat` - Send message, get response
- `GET /api/chatbot/summary` - Get quick summary
