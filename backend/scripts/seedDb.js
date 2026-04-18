import { initDb } from '../db.js';

async function main() {
  const db = await initDb();

  db.exec(`
    INSERT OR REPLACE INTO students (id, registration_number, name, email, phone, parent_phone, parent_name, program, department, current_semester, enrollment_year)
    VALUES (1, 'REG2024001', 'Rahul Sharma', 'rahul.sharma@edu.in', '9876543210', '9876512345', 'Mr. Rajesh Sharma', 'B.Tech CSE', 'Computer Science', 4, 2022)
  `);

  const subjects = [
    ['CS101', 'Data Structures', 4, 1],
    ['CS102', 'Object Oriented Programming', 4, 1],
    ['CS201', 'Database Management', 4, 2],
    ['CS202', 'Operating Systems', 4, 2],
    ['CS301', 'Machine Learning', 4, 3],
    ['CS302', 'Computer Networks', 4, 3],
    ['CS401', 'Software Engineering', 4, 4],
    ['MATH101', 'Engineering Mathematics', 4, 1],
    ['ENG101', 'English Communication', 2, 1],
  ];
  subjects.forEach(s => {
    db.exec(`INSERT OR IGNORE INTO subjects (code, name, credits, semester) VALUES ('${s[0].replace(/'/g, "''")}', '${s[1].replace(/'/g, "''")}', ${s[2]}, ${s[3]})`);
  });

  db.exec(`
    INSERT OR REPLACE INTO semesters (id, student_id, semester_number, year, cgpa, sgpa, status)
    VALUES (1, 1, 1, 2022, 8.5, 8.5, 'completed'),
    (2, 1, 2, 2023, 8.7, 8.9, 'completed'),
    (3, 1, 3, 2023, 8.6, 8.4, 'completed'),
    (4, 1, 4, 2024, 8.55, 8.3, 'completed')
  `);

  const studentSubjects = [
    [1, 1, 1, 'passed', 85, 'A', 0, 0],
    [1, 2, 1, 'passed', 78, 'B+', 0, 0],
    [1, 8, 1, 'passed', 82, 'A', 0, 0],
    [1, 9, 1, 'passed', 88, 'A', 0, 0],
    [1, 3, 2, 'passed', 72, 'B', 0, 0],
    [1, 4, 2, 'backlog', 45, 'F', 1, 1],
    [1, 5, 3, 'passed', 90, 'A+', 0, 0],
    [1, 6, 3, 'passed', 75, 'B+', 0, 0],
    [1, 7, 4, 'enrolled', null, null, 0, 0],
  ];
  studentSubjects.forEach(s => {
    const marks = s[4] === null ? 'NULL' : s[4];
    const grade = s[5] === null ? 'NULL' : `'${s[5]}'`;
    db.exec(`INSERT OR IGNORE INTO student_subjects (student_id, subject_id, semester_id, status, marks, grade, is_backlog, is_repeated) VALUES (${s[0]}, ${s[1]}, ${s[2]}, '${s[3]}', ${marks}, ${grade}, ${s[6]}, ${s[7]})`);
  });

  for (const subId of [1, 2, 3, 4]) {
    for (let day = 1; day <= 20; day++) {
      const date = `2024-02-${String(day).padStart(2, '0')}`;
      const status = (subId === 4 && day % 5 === 0) ? 'absent' : (day % 8 === 0 ? 'absent' : 'present');
      try {
        db.exec(`INSERT OR IGNORE INTO attendance (student_id, subject_id, date, status, semester) VALUES (1, ${subId}, '${date}', '${status}', 4)`);
      } catch (e) {}
    }
  }

  db.exec(`
    INSERT OR IGNORE INTO fees (student_id, semester, amount, paid_amount, due_date, status, payment_date, scholarship_amount)
    VALUES 
    (1, 1, 50000, 50000, '2022-08-15', 'paid', '2022-08-10', 10000),
    (1, 2, 50000, 50000, '2023-01-15', 'paid', '2023-01-12', 10000),
    (1, 3, 50000, 50000, '2023-08-15', 'paid', '2023-08-14', 10000),
    (1, 4, 55000, 30000, '2024-01-15', 'partial', NULL, 15000)
  `);

  db.exec(`
    INSERT OR IGNORE INTO notifications (student_id, title, body, type, date, is_global)
    VALUES 
    (1, 'Mid-Semester Exams', 'Mid-term examinations for Semester 4 will be held from March 20-25, 2024.', 'exam', '2024-03-20', 0),
    (NULL, 'Academic Calendar Update', 'Summer break has been rescheduled. Please check the updated calendar.', 'announcement', '2024-03-15', 1),
    (1, 'Assignment Deadline', 'Data Structures assignment due on March 18, 2024.', 'assignment', '2024-03-18', 0),
    (1, 'Low Attendance Alert', 'Your attendance in Operating Systems is below 75%. Please ensure regular attendance.', 'alert', '2024-03-10', 0)
  `);

  db.exec(`
    INSERT OR IGNORE INTO faculty_contacts (name, role, department, phone, email)
    VALUES 
    ('Dr. Priya Nair', 'Class Advisor', 'Computer Science', '9876123456', 'priya.nair@edu.in'),
    ('Prof. Amit Kumar', 'HOD', 'Computer Science', '9876234567', 'amit.kumar@edu.in'),
    ('Ms. Sneha Reddy', 'Academic Office', 'Administration', '9876345678', 'academic@edu.in')
  `);

  db.exec(`
    INSERT OR IGNORE INTO academic_events (student_id, title, description, type, due_date, subject_id, is_global)
    VALUES 
    (1, 'Operating Systems Mid-Term', 'Chapter 1-4', 'exam', '2024-03-22', 4, 0),
    (1, 'Software Engineering Project', 'Submit SRS document', 'assignment', '2024-03-25', 7, 0),
    (NULL, 'End Semester Exams', 'All subjects', 'exam', '2024-05-01', NULL, 1)
  `);

  if (db._save) db._save();
  console.log('Database seeded successfully!');
  console.log('Test credentials: Registration: REG2024001 | Parent Phone: 9876512345');
}

main().catch(console.error);
