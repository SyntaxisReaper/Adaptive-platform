import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

const SUBJECT_META = {
  Python:  { icon: '🐍', color: '#3b82f6', grad: 'linear-gradient(135deg, rgba(59,130,246,0.12), transparent)' },
  DSA:     { icon: '🌲', color: '#10b981', grad: 'linear-gradient(135deg, rgba(16,185,129,0.12), transparent)' },
  DBMS:    { icon: '🗄️', color: '#f59e0b', grad: 'linear-gradient(135deg, rgba(245,158,11,0.12), transparent)' },
};

export default function HomePage({ onStartSession, onDashboard }) {
  const { user, authFetch } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [subjRes, dashRes] = await Promise.all([
          fetch('/subjects'),
          authFetch('/users/me/dashboard'),
        ]);
        if (subjRes.ok) { const d = await subjRes.json(); setSubjects(d.subjects); }
        if (dashRes.ok) {
          const d = await dashRes.json();
          setRecentSessions(d.sessions.slice(0, 4));
        }
      } finally { setLoading(false); }
    }
    load();
  }, [authFetch]);

  const levelLabel = (l) => ['', 'Beginner', 'Intermediate', 'Advanced'][l] || '';

  return (
    <div className="page animate-fade-up">
      <h1 className="page-title">Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''} 👋</h1>
      <p className="page-subtitle">Pick a subject to start your adaptive learning session.</p>

      {/* Stats strip */}
      {recentSessions.length > 0 && (
        <div className="stats-strip">
          <div className="stat-chip">
            <span className="stat-label">Sessions</span>
            <span className="stat-value accent">{recentSessions.length}</span>
          </div>
          {recentSessions[0] && (
            <div className="stat-chip">
              <span className="stat-label">Last Accuracy</span>
              <span className="stat-value green">{recentSessions[0].accuracy}%</span>
            </div>
          )}
          {recentSessions[0] && (
            <div className="stat-chip">
              <span className="stat-label">Last Level</span>
              <span className="stat-value" style={{ fontSize: 16 }}>{levelLabel(recentSessions[0].current_level)}</span>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="spinner-wrap"><div className="spinner" /></div>
      ) : (
        <div className="subjects-grid">
          {subjects.map((s) => {
            const meta = SUBJECT_META[s.name] || { icon: '📚', grad: 'none' };
            return (
              <div
                key={s.subject_id}
                className="subject-card"
                style={{ '--accent-grad': meta.grad }}
                onClick={() => onStartSession(s.name)}
              >
                <div className="subject-icon">{meta.icon}</div>
                <div className="subject-name" style={{ color: meta.color }}>{s.name}</div>
                <div className="subject-desc">{s.description}</div>
              </div>
            );
          })}
        </div>
      )}

      {recentSessions.length > 0 && (
        <div style={{ marginTop: 36 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600 }}>Recent Sessions</h2>
            <button className="btn btn-ghost btn-sm" onClick={onDashboard}>View Dashboard →</button>
          </div>
          <div className="sessions-list">
            {recentSessions.map((s) => (
              <div key={s.session_id} className="session-row">
                <div className="session-subject">{s.subject}</div>
                <div className="session-meta">{s.total_questions} Qs · {levelLabel(s.current_level)}</div>
                <span className={`badge-complete ${s.is_complete ? 'done' : 'active'}`}>{s.is_complete ? 'Done' : 'Active'}</span>
                <div className="session-accuracy" style={{ color: s.accuracy >= 70 ? 'var(--green)' : 'var(--amber)' }}>
                  {s.accuracy}%
                </div>
                {!s.is_complete && (
                  <button className="btn btn-ghost btn-sm" onClick={() => onStartSession(s.subject)}>Resume</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
