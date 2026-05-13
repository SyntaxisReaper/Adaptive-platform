const express = require('express');
const pool = require('../db/pool');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET /users/me/dashboard
router.get('/me/dashboard', authMiddleware, async (req, res) => {
  const userId = req.user.user_id;

  try {
    // All completed sessions
    const sessionsRes = await pool.query(
      `SELECT s.*, 
        (SELECT COUNT(*) FROM question_attempts a WHERE a.session_id = s.session_id AND a.chosen_option IS NOT NULL) AS total_q,
        (SELECT COUNT(*) FROM question_attempts a WHERE a.session_id = s.session_id AND a.is_correct = TRUE) AS correct_q
       FROM sessions s
       WHERE s.user_id = $1
       ORDER BY s.started_at DESC`,
      [userId]
    );

    const sessions = sessionsRes.rows.map((s) => ({
      session_id: s.session_id,
      subject: s.subject,
      current_level: s.current_level,
      is_complete: s.is_complete,
      started_at: s.started_at,
      completed_at: s.completed_at,
      total_questions: parseInt(s.total_q),
      correct_answers: parseInt(s.correct_q),
      accuracy: s.total_q > 0 ? Math.round((s.correct_q / s.total_q) * 100) : 0,
    }));

    // Per-subject stats
    const subjects = ['Python', 'DSA', 'DBMS'];
    const subjectStats = {};
    for (const sub of subjects) {
      const subSessions = sessions.filter((s) => s.subject === sub);
      const total = subSessions.reduce((acc, s) => acc + s.total_questions, 0);
      const correct = subSessions.reduce((acc, s) => acc + s.correct_answers, 0);
      subjectStats[sub] = {
        sessions_count: subSessions.length,
        total_questions: total,
        accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
        highest_level: subSessions.length > 0 ? Math.max(...subSessions.map((s) => s.current_level)) : 0,
      };
    }

    // Hesitation data
    const hesitationRes = await pool.query(
      `SELECT qa.difficulty_level, AVG(qa.time_taken_ms) as avg_ms, COUNT(*) FILTER (WHERE qa.is_hesitant) as hesitant_count
       FROM question_attempts qa
       JOIN sessions s ON s.session_id = qa.session_id
       WHERE s.user_id = $1 AND qa.chosen_option IS NOT NULL
       GROUP BY qa.difficulty_level
       ORDER BY qa.difficulty_level`,
      [userId]
    );

    res.json({
      sessions,
      subject_stats: subjectStats,
      hesitation_data: hesitationRes.rows,
      total_sessions: sessions.length,
      completed_sessions: sessions.filter((s) => s.is_complete).length,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch dashboard' });
  }
});

module.exports = router;
