import { initDb } from '../db.js';

async function main() {
  const db = await initDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_number TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      parent_phone TEXT NOT NULL,
      parent_name TEXT,
      program TEXT,
      department TEXT,
      current_semester INTEGER DEFAULT 1,
      enrollment_year INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS parents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      phone TEXT NOT NULL,
      name TEXT,
      relation TEXT,
      is_primary INTEGER DEFAULT 1,
      FOREIGN KEY (student_id) REFERENCES students(id)
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      credits INTEGER DEFAULT 3,
      semester INTEGER
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS semesters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      semester_number INTEGER NOT NULL,
      year INTEGER,
      cgpa REAL,
      sgpa REAL,
      status TEXT DEFAULT 'active',
      FOREIGN KEY (student_id) REFERENCES students(id),
      UNIQUE(student_id, semester_number)
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS student_subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      semester_id INTEGER,
      status TEXT DEFAULT 'enrolled',
      marks REAL,
      grade TEXT,
      is_backlog INTEGER DEFAULT 0,
      is_repeated INTEGER DEFAULT 0,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id),
      FOREIGN KEY (semester_id) REFERENCES semesters(id)
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      date DATE NOT NULL,
      status TEXT DEFAULT 'present',
      semester INTEGER,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id),
      UNIQUE(student_id, subject_id, date)
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS fees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      semester INTEGER,
      amount REAL NOT NULL,
      paid_amount REAL DEFAULT 0,
      due_date DATE,
      status TEXT DEFAULT 'pending',
      payment_date DATE,
      scholarship_amount REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id)
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      title TEXT NOT NULL,
      body TEXT,
      type TEXT,
      date DATE,
      is_global INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id)
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS faculty_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT,
      department TEXT,
      phone TEXT,
      email TEXT
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS academic_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      type TEXT,
      due_date DATE,
      subject_id INTEGER,
      is_global INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (subject_id) REFERENCES subjects(id)
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS otp_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL,
      otp TEXT NOT NULL,
      student_id INTEGER,
      registration_number TEXT,
      expires_at DATETIME NOT NULL,
      verified INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id)
    )
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT UNIQUE NOT NULL,
      student_id INTEGER,
      parent_phone TEXT,
      verified INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_activity DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id)
    )
  `);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_students_reg ON students(registration_number)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_students_parent_phone ON students(parent_phone)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_attendance_subject ON attendance(subject_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_fees_student ON fees(student_id)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_sessions(phone)`);

  if (db._save) db._save();
  console.log('Database initialized successfully.');
}

main().catch(console.error);
