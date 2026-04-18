import { Router } from 'express';
import { getDb } from '../db.js';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// In-memory conversation state (use Redis/DB for production)
const conversationState = new Map();

function getOrCreateState(chatSessionId) {
  if (!conversationState.has(chatSessionId)) {
    conversationState.set(chatSessionId, {
      state: 'init',
      regNumber: null,
      phone: null,
      studentId: null,
      dbSessionId: null,
      lastQuery: null,
      pendingOtp: null,
      otpExpiresAt: null
    });
  }
  return conversationState.get(chatSessionId);
}

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Get student data helper
function getStudentData(studentId) {
  const db = getDb();
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
  if (!student) return null;

  const attendanceStats = db.prepare(`
    SELECT COUNT(*) as total, SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present
    FROM attendance WHERE student_id = ?
  `).get(studentId);
  const totalClasses = attendanceStats?.total || 0;
  const presentClasses = attendanceStats?.present || 0;
  const overallAttendance = totalClasses > 0 ? ((presentClasses / totalClasses) * 100).toFixed(1) : 0;

  const subjectAttendance = db.prepare(`
    SELECT s.code, s.name, COUNT(a.id) as total, SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present
    FROM attendance a JOIN subjects s ON a.subject_id = s.id
    WHERE a.student_id = ? GROUP BY a.subject_id
  `).all(studentId).map(row => ({
    ...row,
    percentage: row.total > 0 ? ((row.present / row.total) * 100).toFixed(1) : 0
  }));

  const backlogs = db.prepare(`
    SELECT s.code, s.name, ss.grade FROM student_subjects ss JOIN subjects s ON ss.subject_id = s.id
    WHERE ss.student_id = ? AND ss.is_backlog = 1
  `).all(studentId);

  const semesters = db.prepare(`SELECT semester_number, sgpa, cgpa, year FROM semesters WHERE student_id = ? ORDER BY semester_number`).all(studentId);
  const currentCgpa = semesters.length > 0 ? semesters[semesters.length - 1].cgpa : null;

  const subjectMarks = db.prepare(`
    SELECT s.code, s.name, ss.marks, ss.grade, ss.status
    FROM student_subjects ss JOIN subjects s ON ss.subject_id = s.id
    WHERE ss.student_id = ? AND ss.marks IS NOT NULL ORDER BY ss.id
  `).all(studentId);

  const fees = db.prepare(`SELECT semester, amount, paid_amount, status, due_date, scholarship_amount FROM fees WHERE student_id = ? ORDER BY semester`).all(studentId);
  const pendingFees = fees.filter(f => f.status !== 'paid').reduce((sum, f) => sum + (f.amount - f.paid_amount - (f.scholarship_amount || 0)), 0);

  const notifications = db.prepare(`SELECT * FROM notifications WHERE (student_id = ? OR is_global = 1) ORDER BY created_at DESC LIMIT 10`).all(studentId);

  const events = db.prepare(`
    SELECT ae.*, s.name as subject_name FROM academic_events ae LEFT JOIN subjects s ON ae.subject_id = s.id
    WHERE (ae.student_id = ? OR ae.is_global = 1) AND date(ae.due_date) >= date('now') ORDER BY ae.due_date LIMIT 10
  `).all(studentId);

  const faculty = db.prepare('SELECT * FROM faculty_contacts').all();

  const passedSubjects = subjectMarks.filter(m => m.grade && !['F', 'ABS'].includes(m.grade));
  const strongSubjects = [...passedSubjects].sort((a, b) => (b.marks || 0) - (a.marks || 0)).slice(0, 3);
  const weakSubjects = [...passedSubjects].sort((a, b) => (a.marks || 0) - (b.marks || 0)).slice(0, 3);

  return {
    student,
    overallAttendance: parseFloat(overallAttendance),
    subjectAttendance,
    backlogs,
    semesters,
    currentCgpa,
    subjectMarks,
    fees,
    pendingFees,
    notifications,
    events,
    faculty,
    strongSubjects,
    weakSubjects
  };
}

function matchRequestType(msg) {
  const m = (msg || '').trim().toLowerCase();
  if (m.length < 2) return null;
  if (/attendance|present|absent|show attendance|check attendance/i.test(m)) return 'attendance';
  if (/mark|grade|score|subject.*mark|show mark|check mark|marks/i.test(m)) return 'marks';
  if (/cgpa|gpa|grade point|performance|show cgpa|check cgpa|current cgpa/i.test(m)) return 'cgpa';
  if (/backlog|fail|failed|repeated|backlogs/i.test(m)) return 'backlogs';
  if (/fee|payment|pending|pay|fee detail|fee status|check fee|show fee|fees/i.test(m)) return 'fee';
  if (/exam|test|upcoming|exams|show exam/i.test(m)) return 'exams';
  if (/assignment|deadline|due|assignments/i.test(m)) return 'assignments';
  if (/faculty|teacher|contact|advisor|who|faculty contact/i.test(m)) return 'faculty';
  if (/notification|announcement|update|notifications/i.test(m)) return 'notifications';
  if (/^(yes|yeah|yep|sure|please|ok|okay|y)$/i.test(m) || m === 'yes please') return 'yes';
  if (/^(no|nope|later|nah)$/i.test(m)) return 'no';
  if (/logout|exit|bye|sign out|thank you|close|end session/i.test(m)) return 'logout';
  if (/hello|hi|hey|good (morning|afternoon|evening)|greetings/i.test(m)) return 'greeting';
  if (/help|menu|options|what can you|what do you|how does/i.test(m)) return 'help';
  return null;
}

const FOLLOW_UP = "Is there anything else you would like to check?";

router.post('/chat', (req, res) => {
  try {
    const body = req.body || {};
    const msg = (body.message || '').trim();
    const sessionId = body.chatSessionId || req.headers['x-session-id'] || uuidv4();

    if (!msg) {
      return res.json({
        reply: "Hello! Welcome to the Parent Support Chatbot. I can help you check attendance, marks, CGPA, fee details, and academic updates. What would you like to check today?",
        type: 'text',
        chatSessionId: sessionId
      });
    }

    const state = getOrCreateState(sessionId);
    let reply = '';
    let type = 'text';

    // === Logout (Stage 5 only) ===
    if (matchRequestType(msg) === 'logout' && state.state === 'authenticated') {
      try {
        const db = getDb();
        if (state.dbSessionId) db.prepare('DELETE FROM chat_sessions WHERE session_id = ?').run(state.dbSessionId);
      } catch (e) {}
      conversationState.delete(sessionId);
      return res.json({
        reply: "Thank you for using the Parent Support Chatbot. Your session has been securely closed.",
        type: 'logout',
        chatSessionId: sessionId
      });
    }

    // === Stage 1: Start - First user message ===
    if (state.state === 'init') {
      state.state = 'awaiting_request';
    }

    // === Stage 1: Start - Parent asks for info → start verification ===
    if (state.state === 'awaiting_request') {
      const reqType = matchRequestType(msg);
      if (reqType && !['yes', 'no', 'greeting', 'help'].includes(reqType)) {
        state.pendingRequest = reqType;
        state.state = 'verify_reg';
        reply = "For security, I need to verify your identity first.\n\nPlease enter your child's Registration Number.";
        return res.json({ reply, type, chatSessionId: sessionId });
      }
      if (reqType === 'greeting' || reqType === 'help') {
        reply = "Hello! Welcome to the Parent Support Chatbot. I can help you check attendance, marks, CGPA, fee details, and academic updates. What would you like to check today?";
        return res.json({ reply, type, chatSessionId: sessionId });
      }
      if (msg.length > 2 && !/^(no|nope)$/i.test(msg)) {
        state.pendingRequest = 'general';
        state.state = 'verify_reg';
        reply = "For security, I need to verify your identity first.\n\nPlease enter your child's Registration Number.";
        return res.json({ reply, type, chatSessionId: sessionId });
      }
      reply = "Hello! Welcome to the Parent Support Chatbot. I can help you check attendance, marks, CGPA, fee details, and academic updates. What would you like to check today?";
      return res.json({ reply, type, chatSessionId: sessionId });
    }

    // === Stage 2: Registration Number ===
    if (state.state === 'verify_reg') {
      const db = getDb();
      const student = db.prepare(`
        SELECT id, registration_number, name, parent_phone FROM students
        WHERE LOWER(TRIM(registration_number)) = LOWER(TRIM(?))
      `).get(msg);

      if (!student) {
        reply = "I couldn't find that registration number. Please enter a valid one.";
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      state.regNumber = student.registration_number;
      state.studentId = student.id;
      state.state = 'verify_phone';
      reply = "Registration number verified. Please enter the registered parent mobile number.";
      return res.json({ reply, type, chatSessionId: sessionId });
    }

    // === Stage 3: Mobile Number ===
    if (state.state === 'verify_phone') {
      const db = getDb();
      const clean = (p) => (p || '').replace(/\D/g, '').slice(-10);
      const cleanInput = clean(msg);
      const student = db.prepare('SELECT parent_phone FROM students WHERE id = ?').get(state.studentId);
      const cleanParent = clean(student?.parent_phone);

      if (cleanInput !== cleanParent) {
        reply = "The mobile number does not match our records. Please try again.";
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      const otp = generateOTP();
      state.phone = msg.trim();
      state.pendingOtp = otp;
      state.state = 'verify_otp';

      db.prepare(`
        INSERT INTO otp_sessions (phone, otp, student_id, registration_number, expires_at)
        VALUES (?, ?, ?, ?, datetime('now', '+5 minutes'))
      `).run(state.phone, otp, state.studentId, state.regNumber);

      const otpHint = process.env.NODE_ENV !== 'production' ? ` (Demo OTP: ${otp})` : '';
      reply = `I have sent an OTP to the registered mobile number. Please enter the OTP.${otpHint}`;
      return res.json({ reply, type, chatSessionId: sessionId, demoOtp: process.env.NODE_ENV !== 'production' ? otp : undefined });
    }

    // === Stage 4: OTP Verification ===
    if (state.state === 'verify_otp') {
      const db = getDb();
      const otpSession = db.prepare(`
        SELECT id FROM otp_sessions
        WHERE phone = ? AND otp = ? AND verified = 0 AND datetime(expires_at) > datetime('now')
        ORDER BY created_at DESC LIMIT 1
      `).get(state.phone, msg.trim());

      if (!otpSession) {
        reply = "Incorrect OTP. Please try again.";
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      db.prepare('UPDATE otp_sessions SET verified = 1 WHERE id = ?').run(otpSession.id);

      const dbSessionId = uuidv4();
      db.prepare(`INSERT INTO chat_sessions (session_id, student_id, parent_phone, verified) VALUES (?, ?, ?, 1)`).run(dbSessionId, state.studentId, state.phone);

      state.dbSessionId = dbSessionId;
      state.state = 'authenticated';
      state.lastQuery = null;

      reply = "Verification successful! You can now access your child's academic information.";
      return res.json({ reply, type, chatSessionId: sessionId });
    }

    // === Stage 5 & 6: Verified User / Service Interaction ===
    if (state.state === 'authenticated') {
      const data = getStudentData(state.studentId);
      if (!data) {
        reply = "Unable to fetch student data. Please try again.";
        return res.json({ reply, type: 'error', chatSessionId: sessionId });
      }

      const reqType = matchRequestType(msg);

      // Follow-up: "yes" to show subject-wise (after attendance)
      if (reqType === 'yes' && state.lastQuery === 'attendance') {
        if (data.subjectAttendance.length === 0) {
          reply = "No subject-wise attendance data available yet.\n\n" + FOLLOW_UP;
        } else {
          reply = data.subjectAttendance.map(s => `${s.name}: ${s.percentage}%`).join('\n') + "\n\n" + FOLLOW_UP;
        }
        state.lastQuery = null;
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Follow-up: "no" - skip, ask what else
      if (reqType === 'no' && state.lastQuery) {
        state.lastQuery = null;
        reply = FOLLOW_UP;
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Attendance
      if (reqType === 'attendance' || (state.pendingRequest === 'attendance' && !state.lastQuery)) {
        state.lastQuery = 'attendance';
        state.pendingRequest = null;
        reply = `Your child's overall attendance is ${data.overallAttendance}%.\n\nWould you like to see subject-wise attendance as well?`;
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Marks (format: Subject: Marks)
      if (reqType === 'marks') {
        state.lastQuery = null;
        if (data.subjectMarks.length === 0) {
          reply = "No subject marks available yet.\n\n" + FOLLOW_UP;
        } else {
          reply = data.subjectMarks.map(m => `${m.name}: ${m.marks ?? 'N/A'}`).join('\n') + "\n\n" + FOLLOW_UP;
        }
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // CGPA (format: Current CGPA: X | Semester 1: X, Semester 2: X)
      if (reqType === 'cgpa') {
        state.lastQuery = null;
        let cgpaText = `Current CGPA: ${data.currentCgpa ?? 'N/A'}`;
        if (data.semesters.length > 0) {
          cgpaText += '\n' + data.semesters.map(s => `Semester ${s.semester_number}: ${s.sgpa}`).join('\n');
        }
        reply = cgpaText + "\n\n" + FOLLOW_UP;
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Fee (format: Fee Status, Remaining Amount, Due Date)
      if (reqType === 'fee') {
        state.lastQuery = null;
        const latestFee = data.fees[data.fees.length - 1];
        const status = data.pendingFees > 0 ? 'Pending' : 'Paid';
        const dueDate = latestFee?.due_date ? new Date(latestFee.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' }) : 'N/A';
        reply = `Fee Status: ${status}\nRemaining Amount: ₹${data.pendingFees.toFixed(0)}\nDue Date: ${dueDate}\n\n` + FOLLOW_UP;
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Backlogs
      if (reqType === 'backlogs') {
        state.lastQuery = null;
        if (data.backlogs.length === 0) {
          reply = "No backlogs! Your child has cleared all subjects.\n\n" + FOLLOW_UP;
        } else {
          reply = data.backlogs.map(b => `• ${b.name} (${b.code}) – Grade: ${b.grade || 'Pending'}`).join('\n') + "\n\n" + FOLLOW_UP;
        }
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Exams
      if (reqType === 'exams') {
        state.lastQuery = null;
        const exams = data.events.filter(e => e.type === 'exam');
        reply = exams.length > 0
          ? exams.map(e => `• ${e.title} – ${e.due_date}`).join('\n') + "\n\n" + FOLLOW_UP
          : "No upcoming exams at the moment.\n\n" + FOLLOW_UP;
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Assignments
      if (reqType === 'assignments') {
        state.lastQuery = null;
        const assignments = data.events.filter(e => e.type === 'assignment');
        reply = assignments.length > 0
          ? assignments.map(a => `• ${a.title} – Due: ${a.due_date}`).join('\n') + "\n\n" + FOLLOW_UP
          : "No pending assignment deadlines.\n\n" + FOLLOW_UP;
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Faculty
      if (reqType === 'faculty') {
        state.lastQuery = null;
        reply = data.faculty.map(f => `• ${f.name} (${f.role}) – ${f.phone || f.email || '-'}`).join('\n') + "\n\n" + FOLLOW_UP;
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Notifications
      if (reqType === 'notifications') {
        state.lastQuery = null;
        reply = data.notifications.length === 0
          ? "No notifications at the moment.\n\n" + FOLLOW_UP
          : data.notifications.map(n => `• ${n.title}\n  ${n.body || ''}`).join('\n\n') + "\n\n" + FOLLOW_UP;
        return res.json({ reply, type, chatSessionId: sessionId });
      }

      // Help / unknown
      reply = "I can help with attendance, marks, CGPA, fees, exams, faculty contacts, and more. What would you like to check? Type **logout** or **exit** to end your session.";
      return res.json({ reply, type, chatSessionId: sessionId });
    }

    reply = "Hello! Welcome to the Parent Support Chatbot. I can help you check attendance, marks, CGPA, fee details, and academic updates. What would you like to check today?";
    res.json({ reply, type, chatSessionId: sessionId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ reply: 'Sorry, something went wrong. Please try again.', type: 'error' });
  }
});

export default router;
