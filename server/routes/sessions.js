const express = require('express');
const pool = require('../db/pool');
const { authMiddleware } = require('../middleware/auth');
const { processAnswer, isHesitant } = require('../services/adaptiveEngine');
const { getQuestion } = require('../services/questionGenerator');

const router = express.Router();

// All session routes require auth
router.use(authMiddleware);

// ──────────────────────────────────────────────
// POST /sessions/start
// ──────────────────────────────────────────────
router.post('/start', async (req, res) => {
  const { subject } = req.body;
  if (!subject) return res.status(400).json({ error: 'Subject is required' });

  try {
    // Check for existing incomplete session for this user+subject
    const existing = await pool.query(
      `SELECT * FROM sessions WHERE user_id = $1 AND subject = $2 AND is_complete = FALSE ORDER BY started_at DESC LIMIT 1`,
      [req.user.user_id, subject]
    );

    if (existing.rows[0]) {
      return res.json({ session: existing.rows[0], resumed: true });
    }

    const result = await pool.query(
      `INSERT INTO sessions (user_id, subject, current_level, consecutive_correct, consecutive_wrong)
       VALUES ($1, $2, 1, 0, 0) RETURNING *`,
      [req.user.user_id, subject]
    );

    res.status(201).json({ session: result.rows[0], resumed: false });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to start session' });
  }
});

// ──────────────────────────────────────────────
// GET /sessions/:id/question
// ──────────────────────────────────────────────
router.get('/:id/question', async (req, res) => {
  const { id } = req.params;

  try {
    const sessionRes = await pool.query(
      'SELECT * FROM sessions WHERE session_id = $1 AND user_id = $2',
      [id, req.user.user_id]
    );
    const session = sessionRes.rows[0];
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.is_complete) return res.status(400).json({ error: 'Session already complete' });

    // Get recently asked questions to avoid repeats
    const recentRes = await pool.query(
      `SELECT question_text FROM question_attempts WHERE session_id = $1 ORDER BY attempted_at DESC LIMIT 10`,
      [id]
    );
    const recentTexts = recentRes.rows.map((r) => r.question_text);

    const question = await getQuestion(session.subject, session.current_level, recentTexts);

    // Store the question in the attempt (without answer yet)
    const attemptRes = await pool.query(
      `INSERT INTO question_attempts (session_id, question_text, option_a, option_b, option_c, option_d, correct_option, difficulty_level, explanation)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING attempt_id`,
      [
        id,
        question.question,
        question.option_a,
        question.option_b,
        question.option_c,
        question.option_d,
        question.correct_option,
        session.current_level,
        question.explanation,
      ]
    );

    res.json({
      attempt_id: attemptRes.rows[0].attempt_id,
      question: question.question,
      options: {
        A: question.option_a,
        B: question.option_b,
        C: question.option_c,
        D: question.option_d,
      },
      current_level: session.current_level,
      subject: session.subject,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch question' });
  }
});

// ──────────────────────────────────────────────
// POST /sessions/:id/answer
// ──────────────────────────────────────────────
router.post('/:id/answer', async (req, res) => {
  const { id } = req.params;
  const { attempt_id, chosen_option, time_taken_ms } = req.body;

  if (!attempt_id || !chosen_option)
    return res.status(400).json({ error: 'attempt_id and chosen_option are required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Fetch session
    const sessionRes = await client.query(
      'SELECT * FROM sessions WHERE session_id = $1 AND user_id = $2 FOR UPDATE',
      [id, req.user.user_id]
    );
    const session = sessionRes.rows[0];
    if (!session) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Session not found' }); }

    // Fetch attempt
    const attemptRes = await client.query(
      'SELECT * FROM question_attempts WHERE attempt_id = $1 AND session_id = $2',
      [attempt_id, id]
    );
    const attempt = attemptRes.rows[0];
    if (!attempt) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Attempt not found' }); }
    if (attempt.chosen_option) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Already answered' }); }

    const isCorrect = chosen_option.toUpperCase() === attempt.correct_option.toUpperCase();
    const hesitant = isHesitant(time_taken_ms || 0, attempt.difficulty_level);

    // Update attempt
    await client.query(
      `UPDATE question_attempts SET chosen_option = $1, is_correct = $2, time_taken_ms = $3, is_hesitant = $4 WHERE attempt_id = $5`,
      [chosen_option.toUpperCase(), isCorrect, time_taken_ms || 0, hesitant, attempt_id]
    );

    // Run adaptive engine
    const { newLevel, newConsecCorrect, newConsecWrong, levelChanged, overloadRescue, direction } =
      processAnswer(session, isCorrect);

    // Update session
    await client.query(
      `UPDATE sessions SET current_level = $1, consecutive_correct = $2, consecutive_wrong = $3 WHERE session_id = $4`,
      [newLevel, newConsecCorrect, newConsecWrong, id]
    );

    await client.query('COMMIT');

    res.json({
      is_correct: isCorrect,
      correct_option: attempt.correct_option,
      explanation: attempt.explanation,
      is_hesitant: hesitant,
      new_level: newLevel,
      level_changed: levelChanged,
      overload_rescue: overloadRescue,
      direction,
      feedback_message: getFeedback(isCorrect, overloadRescue, direction, newLevel),
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Failed to process answer' });
  } finally {
    client.release();
  }
});

// ──────────────────────────────────────────────
// GET /sessions/:id/summary
// ──────────────────────────────────────────────
router.get('/:id/summary', async (req, res) => {
  const { id } = req.params;

  try {
    const sessionRes = await pool.query(
      'SELECT * FROM sessions WHERE session_id = $1 AND user_id = $2',
      [id, req.user.user_id]
    );
    const session = sessionRes.rows[0];
    if (!session) return res.status(404).json({ error: 'Session not found' });

    const attemptsRes = await pool.query(
      `SELECT * FROM question_attempts WHERE session_id = $1 AND chosen_option IS NOT NULL ORDER BY attempted_at`,
      [id]
    );
    const attempts = attemptsRes.rows;

    const total = attempts.length;
    const correct = attempts.filter((a) => a.is_correct).length;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const hesitantCount = attempts.filter((a) => a.is_hesitant).length;
    const avgTime = total > 0 ? Math.round(attempts.reduce((s, a) => s + (a.time_taken_ms || 0), 0) / total) : 0;

    // Level journey
    const levelJourney = attempts.map((a, i) => ({
      question_number: i + 1,
      level: a.difficulty_level,
      is_correct: a.is_correct,
    }));

    // Mark complete
    if (!session.is_complete) {
      await pool.query(
        'UPDATE sessions SET is_complete = TRUE, completed_at = NOW() WHERE session_id = $1',
        [id]
      );
    }

    res.json({
      session_id: id,
      subject: session.subject,
      total_questions: total,
      correct_answers: correct,
      accuracy_percent: accuracy,
      hesitant_count: hesitantCount,
      avg_time_ms: avgTime,
      final_level: session.current_level,
      level_journey: levelJourney,
      attempts: attempts.map((a) => ({
        question: a.question_text,
        chosen: a.chosen_option,
        correct: a.correct_option,
        is_correct: a.is_correct,
        level: a.difficulty_level,
        time_ms: a.time_taken_ms,
        explanation: a.explanation,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch summary' });
  }
});

// ──────────────────────────────────────────────
// Helper
// ──────────────────────────────────────────────
function getFeedback(isCorrect, overloadRescue, direction, newLevel) {
  if (overloadRescue) return `Let us rebuild from here. Moving to Level ${newLevel}.`;
  if (isCorrect && direction === 'up') return `Great work! Moving to Level ${newLevel}!`;
  if (isCorrect) return 'Correct! Keep it up.';
  return 'Not quite — check the explanation and keep going!';
}

module.exports = router;
