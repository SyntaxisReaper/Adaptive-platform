import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

const LEVEL_LABELS = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };
const TIMER_LIMITS = { 1: 30, 2: 45, 3: 60 }; // seconds

export default function QuizPage({ subject, onEnd, onHome }) {
  const { authFetch } = useAuth();
  const [session, setSession] = useState(null);
  const [question, setQuestion] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [qCount, setQCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(null);
  const [timerMax, setTimerMax] = useState(30);
  const startTimeRef = useRef(null);
  const timerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Start session
  useEffect(() => {
    async function startSession() {
      const res = await authFetch('/sessions/start', { method: 'POST', body: JSON.stringify({ subject }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setSession(data.session);
    }
    startSession();
  }, [authFetch, subject]);

  // Fetch question when session is ready
  const fetchQuestion = useCallback(async (sess) => {
    if (!sess) return;
    setLoading(true);
    setSelected(null);
    setResult(null);
    clearInterval(timerRef.current);
    try {
      const res = await authFetch(`/sessions/${sess.session_id}/question`);
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setQuestion(data);
      setAttemptId(data.attempt_id);
      setQCount(c => c + 1);
      const limit = TIMER_LIMITS[data.current_level] || 30;
      setTimerMax(limit);
      setTimeLeft(limit);
      startTimeRef.current = Date.now();
      timerRef.current = setInterval(() => {
        setTimeLeft(t => {
          if (t <= 1) { clearInterval(timerRef.current); handleTimeout(); return 0; }
          return t - 1;
        });
      }, 1000);
    } finally { setLoading(false); }
  }, [authFetch]); // eslint-disable-line

  useEffect(() => {
    if (session) fetchQuestion(session);
    return () => clearInterval(timerRef.current);
  }, [session]); // eslint-disable-line

  const handleTimeout = useCallback(() => {
    if (!selected && attemptId && session) {
      submitAnswer('X'); // wrong answer on timeout
    }
  }, [selected, attemptId, session]); // eslint-disable-line

  const submitAnswer = async (option) => {
    if (submitting || result) return;
    clearInterval(timerRef.current);
    setSelected(option);
    setSubmitting(true);
    const timeTaken = Date.now() - startTimeRef.current;
    try {
      const res = await authFetch(`/sessions/${session.session_id}/answer`, {
        method: 'POST',
        body: JSON.stringify({ attempt_id: attemptId, chosen_option: option, time_taken_ms: timeTaken }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error); return; }
      setResult(data);
      // Update session level
      setSession(s => ({ ...s, current_level: data.new_level }));
    } finally { setSubmitting(false); }
  };

  const nextQuestion = () => {
    if (qCount >= 10) {
      onEnd(session.session_id);
    } else {
      fetchQuestion({ ...session, current_level: result?.new_level || session.current_level });
    }
  };

  if (error) return (
    <div className="quiz-page">
      <div className="form-error" style={{ marginBottom: 16 }}>{error}</div>
      <button className="btn btn-ghost" onClick={onHome}>← Back to Home</button>
    </div>
  );

  if (!session || loading) return (
    <div className="quiz-page"><div className="spinner-wrap"><div className="spinner" /></div></div>
  );

  const lvl = session.current_level;
  const timerPct = timeLeft !== null ? (timeLeft / timerMax) * 100 : 100;
  const timerColor = timerPct > 50 ? 'var(--accent)' : timerPct > 25 ? 'var(--amber)' : 'var(--red)';

  return (
    <div className="quiz-page">
      <div className="quiz-header">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn btn-ghost btn-sm" onClick={onHome}>←</button>
          <span className={`level-badge l${lvl}`}>Level {lvl} · {LEVEL_LABELS[lvl]}</span>
        </div>
        <div style={{ fontSize: 13, color: 'var(--text2)' }}>
          {subject} · Q{qCount}/10 · ⏱ {timeLeft}s
        </div>
      </div>

      {/* Timer bar */}
      <div className="timer-bar">
        <div className="timer-fill" style={{ width: `${timerPct}%`, background: timerColor }} />
      </div>

      {/* Question */}
      {question && (
        <>
          <div className="question-card">
            <div className="question-number">Question {qCount}</div>
            <div className="question-text">{question.question}</div>
          </div>

          <div className="options-grid">
            {['A','B','C','D'].map(opt => {
              let cls = 'option-btn';
              if (result) {
                if (opt === result.correct_option) cls += ' correct';
                else if (opt === selected && !result.is_correct) cls += ' wrong';
              } else if (opt === selected) cls += ' selected';
              return (
                <button key={opt} className={cls} disabled={!!result || submitting} onClick={() => submitAnswer(opt)}>
                  <span className="option-key">{opt}</span>
                  {question.options[opt]}
                </button>
              );
            })}
          </div>

          {/* Feedback */}
          {result && (
            <div className={`feedback-banner ${result.overload_rescue ? 'rescue' : result.is_correct ? 'correct' : 'wrong'}`}>
              <span className="feedback-icon">
                {result.overload_rescue ? '🛟' : result.is_correct ? '✅' : '❌'}
              </span>
              <div>
                <div>{result.feedback_message}</div>
                {result.explanation && (
                  <div className="feedback-explanation">{result.explanation}</div>
                )}
              </div>
            </div>
          )}

          {result && (
            <button className="btn btn-primary btn-full" onClick={nextQuestion}>
              {qCount >= 10 ? 'View Summary →' : 'Next Question →'}
            </button>
          )}
        </>
      )}
    </div>
  );
}
