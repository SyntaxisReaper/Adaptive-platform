/**
 * Question Generator Service
 * Primary: LLM (OpenAI) | Fallback: Curated question bank
 */
const pool = require('../db/pool');

const LEVEL_NAMES = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };

// Simple in-memory cache: key = "subject:level" → { question, expiresAt }
const cache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

async function generateWithLLM(subject, level) {
  if (!process.env.OPENAI_API_KEY) return null;

  const prompt = `You are an adaptive education engine.
Generate a multiple-choice question for the subject: ${subject}
at difficulty level: ${level} (${LEVEL_NAMES[level]}).
Return ONLY valid JSON with this exact schema:
{
  "question": "...",
  "option_a": "...",
  "option_b": "...",
  "option_c": "...",
  "option_d": "...",
  "correct_option": "A" | "B" | "C" | "D",
  "explanation": "..."
}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        temperature: 0.7,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

async function getFromBank(subject, level, excludeTexts = []) {
  const res = await pool.query(
    `SELECT * FROM question_bank
     WHERE subject = $1 AND difficulty_level = $2
     AND question_text != ALL($3::text[])
     ORDER BY RANDOM() LIMIT 1`,
    [subject, level, excludeTexts.length ? excludeTexts : ['']]
  );
  return res.rows[0] || null;
}

async function getQuestion(subject, level, recentQuestions = []) {
  const cacheKey = `${subject}:${level}`;
  const cached = cache.get(cacheKey);
  const now = Date.now();

  // Use LLM if key expired or not cached
  let question = null;
  if (!cached || cached.expiresAt < now) {
    question = await generateWithLLM(subject, level);
    if (question) {
      cache.set(cacheKey, { question, expiresAt: now + CACHE_TTL_MS });
    }
  } else {
    question = cached.question;
  }

  // Fallback to question bank
  if (!question) {
    const bankQ = await getFromBank(subject, level, recentQuestions);
    if (!bankQ) {
      // Absolute fallback — any question for the subject
      const fallback = await pool.query(
        'SELECT * FROM question_bank WHERE subject = $1 ORDER BY RANDOM() LIMIT 1',
        [subject]
      );
      if (!fallback.rows[0]) throw new Error('No questions available');
      return formatBankQuestion(fallback.rows[0]);
    }
    return formatBankQuestion(bankQ);
  }

  return question;
}

function formatBankQuestion(row) {
  return {
    question: row.question_text,
    option_a: row.option_a,
    option_b: row.option_b,
    option_c: row.option_c,
    option_d: row.option_d,
    correct_option: row.correct_option,
    explanation: row.explanation,
  };
}

module.exports = { getQuestion };
