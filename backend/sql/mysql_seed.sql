-- MySQL Workbench: Sample seed data (run after mysql_schema.sql)
-- Use database: parent_chatbot_db

USE parent_chatbot_db;

-- Sample student
INSERT INTO students (id, registration_number, name, email, phone, parent_phone, parent_name, program, department, current_semester, enrollment_year)
VALUES (1, 'REG2024001', 'Rahul Sharma', 'rahul.sharma@edu.in', '9876543210', '9876512345', 'Mr. Rajesh Sharma', 'B.Tech CSE', 'Computer Science', 4, 2022)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Subjects
INSERT IGNORE INTO subjects (code, name, credits, semester) VALUES
('CS101', 'Data Structures', 4, 1),
('CS102', 'Object Oriented Programming', 4, 1),
('CS201', 'Database Management', 4, 2),
('CS202', 'Operating Systems', 4, 2),
('CS301', 'Machine Learning', 4, 3),
('CS302', 'Computer Networks', 4, 3),
('CS401', 'Software Engineering', 4, 4),
('MATH101', 'Engineering Mathematics', 4, 1),
('ENG101', 'English Communication', 2, 1);

-- Semesters for student 1
INSERT INTO semesters (id, student_id, semester_number, year, cgpa, sgpa, status)
VALUES
(1, 1, 1, 2022, 8.5, 8.5, 'completed'),
(2, 1, 2, 2023, 8.7, 8.9, 'completed'),
(3, 1, 3, 2023, 8.6, 8.4, 'completed'),
(4, 1, 4, 2024, 8.55, 8.3, 'completed')
ON DUPLICATE KEY UPDATE cgpa = VALUES(cgpa), sgpa = VALUES(sgpa);

-- Student-subject enrollments
INSERT IGNORE INTO student_subjects (student_id, subject_id, semester_id, status, marks, grade, is_backlog, is_repeated) VALUES
(1, 1, 1, 'passed', 85, 'A', 0, 0),
(1, 2, 1, 'passed', 78, 'B+', 0, 0),
(1, 8, 1, 'passed', 82, 'A', 0, 0),
(1, 9, 1, 'passed', 88, 'A', 0, 0),
(1, 3, 2, 'passed', 72, 'B', 0, 0),
(1, 4, 2, 'backlog', 45, 'F', 1, 1),
(1, 5, 3, 'passed', 90, 'A+', 0, 0),
(1, 6, 3, 'passed', 75, 'B+', 0, 0),
(1, 7, 4, 'enrolled', NULL, NULL, 0, 0);

-- Sample attendance: student 1, subjects 1–4, Feb 2024
INSERT IGNORE INTO attendance (student_id, subject_id, date, status, semester) VALUES
(1, 1, '2024-02-01', 'present', 4), (1, 1, '2024-02-02', 'present', 4), (1, 1, '2024-02-05', 'present', 4), (1, 1, '2024-02-06', 'present', 4), (1, 1, '2024-02-07', 'absent', 4), (1, 1, '2024-02-08', 'present', 4), (1, 1, '2024-02-09', 'present', 4), (1, 1, '2024-02-12', 'present', 4), (1, 1, '2024-02-13', 'present', 4), (1, 1, '2024-02-14', 'present', 4), (1, 1, '2024-02-15', 'absent', 4), (1, 1, '2024-02-16', 'present', 4), (1, 1, '2024-02-19', 'present', 4), (1, 1, '2024-02-20', 'present', 4),
(1, 2, '2024-02-01', 'present', 4), (1, 2, '2024-02-02', 'present', 4), (1, 2, '2024-02-05', 'absent', 4), (1, 2, '2024-02-06', 'present', 4), (1, 2, '2024-02-07', 'present', 4), (1, 2, '2024-02-08', 'present', 4), (1, 2, '2024-02-09', 'present', 4), (1, 2, '2024-02-12', 'present', 4), (1, 2, '2024-02-13', 'present', 4), (1, 2, '2024-02-14', 'present', 4), (1, 2, '2024-02-15', 'present', 4), (1, 2, '2024-02-16', 'present', 4), (1, 2, '2024-02-19', 'present', 4), (1, 2, '2024-02-20', 'present', 4),
(1, 3, '2024-02-01', 'present', 4), (1, 3, '2024-02-02', 'present', 4), (1, 3, '2024-02-05', 'present', 4), (1, 3, '2024-02-06', 'absent', 4), (1, 3, '2024-02-07', 'present', 4), (1, 3, '2024-02-08', 'present', 4), (1, 3, '2024-02-09', 'present', 4), (1, 3, '2024-02-12', 'present', 4), (1, 3, '2024-02-13', 'present', 4), (1, 3, '2024-02-14', 'present', 4), (1, 3, '2024-02-15', 'present', 4), (1, 3, '2024-02-16', 'present', 4), (1, 3, '2024-02-19', 'present', 4), (1, 3, '2024-02-20', 'present', 4),
(1, 4, '2024-02-01', 'present', 4), (1, 4, '2024-02-02', 'present', 4), (1, 4, '2024-02-05', 'absent', 4), (1, 4, '2024-02-06', 'present', 4), (1, 4, '2024-02-07', 'present', 4), (1, 4, '2024-02-08', 'present', 4), (1, 4, '2024-02-09', 'absent', 4), (1, 4, '2024-02-12', 'present', 4), (1, 4, '2024-02-13', 'present', 4), (1, 4, '2024-02-14', 'present', 4), (1, 4, '2024-02-15', 'absent', 4), (1, 4, '2024-02-16', 'present', 4), (1, 4, '2024-02-19', 'present', 4), (1, 4, '2024-02-20', 'present', 4);

-- Fees
INSERT IGNORE INTO fees (student_id, semester, amount, paid_amount, due_date, status, payment_date, scholarship_amount) VALUES
(1, 1, 50000, 50000, '2022-08-15', 'paid', '2022-08-10', 10000),
(1, 2, 50000, 50000, '2023-01-15', 'paid', '2023-01-12', 10000),
(1, 3, 50000, 50000, '2023-08-15', 'paid', '2023-08-14', 10000),
(1, 4, 55000, 30000, '2024-01-15', 'partial', NULL, 15000);

-- Notifications
INSERT IGNORE INTO notifications (student_id, title, body, type, date, is_global) VALUES
(1, 'Mid-Semester Exams', 'Mid-term examinations for Semester 4 will be held from March 20-25, 2024.', 'exam', '2024-03-20', 0),
(NULL, 'Academic Calendar Update', 'Summer break has been rescheduled. Please check the updated calendar.', 'announcement', '2024-03-15', 1),
(1, 'Assignment Deadline', 'Data Structures assignment due on March 18, 2024.', 'assignment', '2024-03-18', 0),
(1, 'Low Attendance Alert', 'Your attendance in Operating Systems is below 75%. Please ensure regular attendance.', 'alert', '2024-03-10', 0);

-- Faculty contacts
INSERT IGNORE INTO faculty_contacts (name, role, department, phone, email) VALUES
('Dr. Priya Nair', 'Class Advisor', 'Computer Science', '9876123456', 'priya.nair@edu.in'),
('Prof. Amit Kumar', 'HOD', 'Computer Science', '9876234567', 'amit.kumar@edu.in'),
('Ms. Sneha Reddy', 'Academic Office', 'Administration', '9876345678', 'academic@edu.in');

-- Academic events
INSERT IGNORE INTO academic_events (student_id, title, description, type, due_date, subject_id, is_global) VALUES
(1, 'Operating Systems Mid-Term', 'Chapter 1-4', 'exam', '2024-03-22', 4, 0),
(1, 'Software Engineering Project', 'Submit SRS document', 'assignment', '2024-03-25', 7, 0),
(NULL, 'End Semester Exams', 'All subjects', 'exam', '2024-05-01', NULL, 1);
