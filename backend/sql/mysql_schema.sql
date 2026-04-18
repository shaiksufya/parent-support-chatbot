-- MySQL Workbench: Parent Verification & Student Info Chatbot - Schema
-- Run this in MySQL Workbench to create the database and tables.

CREATE DATABASE IF NOT EXISTS parent_chatbot_db;

USE parent_chatbot_db;

-- Students
CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  registration_number VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(20),
  parent_phone VARCHAR(20) NOT NULL,
  parent_name VARCHAR(255),
  program VARCHAR(100),
  department VARCHAR(100),
  current_semester INT DEFAULT 1,
  enrollment_year INT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Parents (linked to students)
CREATE TABLE IF NOT EXISTS parents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  phone VARCHAR(20) NOT NULL,
  name VARCHAR(255),
  relation VARCHAR(50),
  is_primary TINYINT DEFAULT 1,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- Subjects
CREATE TABLE IF NOT EXISTS subjects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  credits INT DEFAULT 3,
  semester INT
);

-- Semesters (per student)
CREATE TABLE IF NOT EXISTS semesters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  semester_number INT NOT NULL,
  year INT,
  cgpa DECIMAL(4,2),
  sgpa DECIMAL(4,2),
  status VARCHAR(20) DEFAULT 'active',
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  UNIQUE KEY uk_student_semester (student_id, semester_number)
);

-- Student-subject enrollment and marks
CREATE TABLE IF NOT EXISTS student_subjects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  subject_id INT NOT NULL,
  semester_id INT,
  status VARCHAR(20) DEFAULT 'enrolled',
  marks DECIMAL(5,2),
  grade VARCHAR(5),
  is_backlog TINYINT DEFAULT 0,
  is_repeated TINYINT DEFAULT 0,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE SET NULL
);

-- Attendance
CREATE TABLE IF NOT EXISTS attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  subject_id INT NOT NULL,
  date DATE NOT NULL,
  status VARCHAR(20) DEFAULT 'present',
  semester INT,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  UNIQUE KEY uk_attendance (student_id, subject_id, date)
);

-- Fees
CREATE TABLE IF NOT EXISTS fees (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  semester INT,
  amount DECIMAL(10,2) NOT NULL,
  paid_amount DECIMAL(10,2) DEFAULT 0,
  due_date DATE,
  status VARCHAR(20) DEFAULT 'pending',
  payment_date DATE,
  scholarship_amount DECIMAL(10,2) DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT,
  title VARCHAR(255) NOT NULL,
  body TEXT,
  type VARCHAR(50),
  date DATE,
  is_global TINYINT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- Faculty contacts
CREATE TABLE IF NOT EXISTS faculty_contacts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(100),
  department VARCHAR(100),
  phone VARCHAR(20),
  email VARCHAR(255)
);

-- Academic events (exams, assignments)
CREATE TABLE IF NOT EXISTS academic_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  type VARCHAR(50),
  due_date DATE,
  subject_id INT,
  is_global TINYINT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

-- OTP sessions (verification)
CREATE TABLE IF NOT EXISTS otp_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  phone VARCHAR(20) NOT NULL,
  otp VARCHAR(10) NOT NULL,
  student_id INT,
  registration_number VARCHAR(50),
  expires_at DATETIME NOT NULL,
  verified TINYINT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- Chat sessions
CREATE TABLE IF NOT EXISTS chat_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id VARCHAR(100) UNIQUE NOT NULL,
  student_id INT,
  parent_phone VARCHAR(20),
  verified TINYINT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_activity DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- Indexes for common lookups
CREATE INDEX idx_students_reg ON students(registration_number);
CREATE INDEX idx_students_parent_phone ON students(parent_phone);
CREATE INDEX idx_attendance_student ON attendance(student_id);
CREATE INDEX idx_attendance_subject ON attendance(subject_id);
CREATE INDEX idx_fees_student ON fees(student_id);
CREATE INDEX idx_otp_phone ON otp_sessions(phone);
