import { Router } from 'express';
import { getDb } from '../db.js';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

router.use((req, res, next) => {
  req.db = getDb();
  next();
});

// Generate OTP (6 digits)
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Verify registration number and get student
router.post('/verify-registration', (req, res) => {
  try {
    const { registrationNumber } = req.body;
    if (!registrationNumber) {
      return res.status(400).json({ success: false, message: 'Registration number is required' });
    }

    const student = req.db.prepare(`
      SELECT id, registration_number, name, parent_phone, parent_name
      FROM students WHERE LOWER(TRIM(registration_number)) = LOWER(TRIM(?))
    `).get(registrationNumber.trim());

    if (!student) {
      return res.status(404).json({ success: false, message: 'Invalid registration number. Please check and try again.' });
    }

    res.json({
      success: true,
      message: 'Registration verified',
      data: {
        studentId: student.id,
        maskedPhone: student.parent_phone ? `****${student.parent_phone.slice(-4)}` : null,
        parentName: student.parent_name
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Verify parent phone number
router.post('/verify-phone', (req, res) => {
  try {
    const { registrationNumber, phone } = req.body;
    if (!registrationNumber || !phone) {
      return res.status(400).json({ success: false, message: 'Registration number and phone are required' });
    }

    const student = req.db.prepare(`
      SELECT id, registration_number, name, parent_phone
      FROM students 
      WHERE LOWER(TRIM(registration_number)) = LOWER(TRIM(?))
    `).get(registrationNumber.trim());

    if (!student) {
      return res.status(404).json({ success: false, message: 'Invalid registration number.' });
    }

    const cleanPhone = (p) => (p || '').replace(/\D/g, '').slice(-10);
    const cleanInput = cleanPhone(phone);
    const cleanParent = cleanPhone(student.parent_phone);

    if (cleanInput !== cleanParent) {
      return res.status(401).json({ success: false, message: 'Phone number does not match our records for this student.' });
    }

    const sessionId = uuidv4();
    req.db.prepare(`
      INSERT INTO chat_sessions (session_id, student_id, parent_phone, verified)
      VALUES (?, ?, ?, 1)
    `).run(sessionId, student.id, phone.trim());

    const studentData = req.db.prepare('SELECT name, registration_number FROM students WHERE id = ?').get(student.id);
    res.json({
      success: true,
      message: 'Verification successful',
      sessionId,
      studentId: student.id,
      studentName: studentData?.name,
      registrationNumber: studentData?.registration_number
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Request OTP
router.post('/request-otp', (req, res) => {
  try {
    const { registrationNumber, phone } = req.body;
    if (!registrationNumber || !phone) {
      return res.status(400).json({ success: false, message: 'Registration number and phone are required' });
    }

    const student = req.db.prepare(`
      SELECT id, parent_phone FROM students 
      WHERE LOWER(TRIM(registration_number)) = LOWER(TRIM(?))
    `).get(registrationNumber.trim());

    if (!student) {
      return res.status(404).json({ success: false, message: 'Invalid registration number' });
    }

    const cleanPhone = phone.replace(/\D/g, '');
    const cleanParentPhone = (student.parent_phone || '').replace(/\D/g, '');
    if (cleanPhone !== cleanParentPhone && !cleanParentPhone.endsWith(cleanPhone.slice(-10))) {
      return res.status(401).json({ success: false, message: 'Phone number not registered for this student' });
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    req.db.prepare(`
      INSERT INTO otp_sessions (phone, otp, student_id, registration_number, expires_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(phone.trim(), otp, student.id, registrationNumber.trim(), expiresAt);

    // In production, send OTP via SMS. For demo, return it (remove in production!)
    res.json({
      success: true,
      message: 'OTP sent to your registered mobile number',
      demoOtp: process.env.NODE_ENV !== 'production' ? otp : undefined
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Verify OTP
router.post('/verify-otp', (req, res) => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) {
      return res.status(400).json({ success: false, message: 'Phone and OTP are required' });
    }

    const session = req.db.prepare(`
      SELECT * FROM otp_sessions 
      WHERE phone = ? AND otp = ? AND verified = 0 AND datetime(expires_at) > datetime('now')
      ORDER BY created_at DESC LIMIT 1
    `).get(phone.trim(), otp.trim());

    if (!session) {
      return res.status(401).json({ success: false, message: 'Invalid or expired OTP' });
    }

    req.db.prepare('UPDATE otp_sessions SET verified = 1 WHERE id = ?').run(session.id);

    const sessionId = uuidv4();
    req.db.prepare(`
      INSERT INTO chat_sessions (session_id, student_id, parent_phone, verified)
      VALUES (?, ?, ?, 1)
    `).run(sessionId, session.student_id, phone.trim());

    const studentData = req.db.prepare('SELECT name, registration_number FROM students WHERE id = ?').get(session.student_id);
    res.json({
      success: true,
      message: 'OTP verified successfully',
      sessionId,
      studentId: session.student_id,
      studentName: studentData?.name,
      registrationNumber: studentData?.registration_number
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Validate session
router.post('/validate-session', (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId) {
      return res.status(400).json({ success: false, message: 'Session ID required' });
    }

    const session = req.db.prepare(`
      SELECT cs.*, s.name as student_name, s.registration_number 
      FROM chat_sessions cs 
      JOIN students s ON cs.student_id = s.id
      WHERE cs.session_id = ? AND cs.verified = 1
    `).get(sessionId);

    if (!session) {
      return res.status(401).json({ success: false, message: 'Invalid or expired session' });
    }

    req.db.prepare('UPDATE chat_sessions SET last_activity = CURRENT_TIMESTAMP WHERE session_id = ?').run(sessionId);

    res.json({
      success: true,
      studentId: session.student_id,
      studentName: session.student_name,
      registrationNumber: session.registration_number
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Logout
router.post('/logout', (req, res) => {
  try {
    const { sessionId } = req.body;
    if (sessionId) {
      req.db.prepare('DELETE FROM chat_sessions WHERE session_id = ?').run(sessionId);
    }
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

export default router;
