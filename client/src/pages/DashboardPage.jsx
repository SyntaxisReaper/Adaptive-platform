import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

const LEVEL_LABELS = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };

export default function DashboardPage({ onHome, onStartSession }) {
  const { authFetch } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/users/me/dashboard').then(r => r.json()).then(d => { setData(d); setLoading(false); });
  }, [authFetch]);

  if (loading) return <div className="spinner-wrap"><div className="spinner" /></div>;
  if (!data) return null;

  const { sessions, subject_stats, total_sessions, completed_sessions } = data;

  return (
    <div className="dashboard-page animate-fade-up">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
        <div>
          <h1 className="page-title">Progress Dashboard</h1>
          <p className="page-subtitle">{total_sessions} sessions · {completed_sessions} completed</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={onHome}>← Home</button>
      </div>

      {/* Subject Stats */}
      <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Subject Performance</h2>
      <div className="subject-stats-grid" style={{ marginBottom: 28 }}>
        {Object.entries(subject_stats).map(([sub, stats]) => (
          <div key={sub} className="subject-stat-card">
            <div className="subject-stat-name">{sub}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text2)' }}>
              <span>{stats.sessions_count} sessions</span>
              <span style={{ fontWeight: 700, color: stats.accuracy >= 70 ? 'var(--green)' : 'var(--text)' }}>
                {stats.accuracy}%
              </span>
            </div>
            <div className="accuracy-bar" style={{ marginTop: 10 }}>
              <div className="accuracy-fill" style={{ width: `${stats.accuracy}%` }} />
            </div>
            {stats.highest_level > 0 && (
              <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 8 }}>
                Highest level: {LEVEL_LABELS[stats.highest_level]}
              </div>
            )}
            <button
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 12, width: '100%', justifyContent: 'center' }}
              onClick={() => onStartSession(sub)}
            >
              Practice →
            </button>
          </div>
        ))}
      </div>

      {/* Sessions list */}
      <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>All Sessions</h2>
      {sessions.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📊</div>
          <h3>No sessions yet</h3>
          <p>Start your first session to see progress here.</p>
        </div>
      ) : (
        <div className="sessions-list">
          {sessions.map(s => (
            <div key={s.session_id} className="session-row">
              <div className="session-subject">{s.subject}</div>
              <span className={`badge-complete ${s.is_complete ? 'done' : 'active'}`}>
                {s.is_complete ? 'Complete' : 'Active'}
              </span>
              <div className="session-meta">{s.total_questions} Qs · {LEVEL_LABELS[s.current_level]}</div>
              <div className="session-meta" style={{ marginLeft: 'auto' }}>
                {new Date(s.started_at).toLocaleDateString()}
              </div>
              <div
                className="session-accuracy"
                style={{ color: s.accuracy >= 70 ? 'var(--green)' : 'var(--amber)', minWidth: 48, textAlign: 'right' }}
              >
                {s.accuracy}%
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
