import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

const LEVEL_LABELS = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };

export default function SummaryPage({ sessionId, onHome, onNewSession }) {
  const { authFetch } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchSummary() {
      const res = await authFetch(`/sessions/${sessionId}/summary`);
      const data = await res.json();
      if (!res.ok) { setError(data.error); setLoading(false); return; }
      setSummary(data);
      setLoading(false);
    }
    fetchSummary();
  }, [sessionId, authFetch]);

  if (loading) return <div className="spinner-wrap"><div className="spinner" /></div>;
  if (error) return <div className="quiz-page"><div className="form-error">{error}</div></div>;
  if (!summary) return null;

  const accuracyColor = summary.accuracy_percent >= 70 ? 'var(--green)' : summary.accuracy_percent >= 50 ? 'var(--amber)' : 'var(--red)';

  return (
    <div className="summary-page animate-fade-up">
      <div className="summary-hero">
        <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 8 }}>{summary.subject} · Session Complete</div>
        <div className="summary-accuracy" style={{ WebkitTextFillColor: accuracyColor }}>{summary.accuracy_percent}%</div>
        <div style={{ fontSize: 14, color: 'var(--text2)', marginTop: 6 }}>Accuracy</div>
      </div>

      <div className="summary-stats">
        <div className="card card-sm" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{summary.total_questions}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>Questions</div>
        </div>
        <div className="card card-sm" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--green)' }}>{summary.correct_answers}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>Correct</div>
        </div>
        <div className="card card-sm" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent2)' }}>L{summary.final_level}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>{LEVEL_LABELS[summary.final_level]}</div>
        </div>
      </div>

      {/* Level Journey */}
      <div className="level-journey">
        <div className="journey-title">Level Journey</div>
        <div className="journey-dots">
          {summary.level_journey.map((q, i) => (
            <div key={i} className={`journey-dot ${q.is_correct ? 'correct' : 'wrong'}`} title={`Q${i+1} · L${q.level}`}>
              {q.level}
            </div>
          ))}
        </div>
      </div>

      {/* Hesitation note */}
      {summary.hesitant_count > 0 && (
        <div className="feedback-banner rescue" style={{ marginBottom: 20 }}>
          <span className="feedback-icon">⏱</span>
          <div>
            <div>{summary.hesitant_count} hesitation signal{summary.hesitant_count > 1 ? 's' : ''} detected</div>
            <div className="feedback-explanation">Some answers took longer than usual. Review these concepts in your dashboard.</div>
          </div>
        </div>
      )}

      {/* Answers review */}
      <div style={{ marginBottom: 24 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Answers Review</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {summary.attempts.map((a, i) => (
            <div key={i} className="card card-sm" style={{ borderColor: a.is_correct ? 'rgba(74,222,128,.2)' : 'rgba(248,113,113,.2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 12, color: 'var(--text3)' }}>Q{i+1} · Level {a.level}</span>
                <span style={{ fontSize: 12, color: a.is_correct ? 'var(--green)' : 'var(--red)', fontWeight: 600 }}>
                  {a.is_correct ? `✓ ${a.correct}` : `✗ You: ${a.chosen} · Ans: ${a.correct}`}
                </span>
              </div>
              <div style={{ fontSize: 13, marginBottom: 6 }}>{a.question}</div>
              {a.explanation && <div style={{ fontSize: 12, color: 'var(--text2)' }}>{a.explanation}</div>}
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => onNewSession(summary.subject)}>New Session</button>
        <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onHome}>Home</button>
      </div>
    </div>
  );
}
