import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import QuizPage from './pages/QuizPage';
import SummaryPage from './pages/SummaryPage';
import DashboardPage from './pages/DashboardPage';
import './index.css';

// Page enum
const PAGES = { HOME: 'home', QUIZ: 'quiz', SUMMARY: 'summary', DASHBOARD: 'dashboard' };

function AppShell() {
  const { user, logout } = useAuth();
  const [page, setPage] = useState(PAGES.HOME);
  const [activeSubject, setActiveSubject] = useState(null);
  const [sessionId, setSessionId] = useState(null);

  if (!user) return <AuthPage />;

  const startSession = (subject) => {
    setActiveSubject(subject);
    setPage(PAGES.QUIZ);
  };

  const endSession = (sid) => {
    setSessionId(sid);
    setPage(PAGES.SUMMARY);
  };

  return (
    <div className="app-shell">
      {/* Topbar */}
      <nav className="topbar">
        <button
          className="topbar-brand"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          onClick={() => setPage(PAGES.HOME)}
        >
          ⚡ AdaptIQ
        </button>
        <div className="topbar-actions">
          {page !== PAGES.DASHBOARD && (
            <button className="btn btn-ghost btn-sm" onClick={() => setPage(PAGES.DASHBOARD)}>
              📊 Dashboard
            </button>
          )}
          <span className="topbar-email">{user.email}</span>
          <button className="btn btn-ghost btn-sm" onClick={logout}>Sign out</button>
        </div>
      </nav>

      {/* Pages */}
      {page === PAGES.HOME && (
        <HomePage
          onStartSession={startSession}
          onDashboard={() => setPage(PAGES.DASHBOARD)}
        />
      )}
      {page === PAGES.QUIZ && (
        <QuizPage
          subject={activeSubject}
          onEnd={endSession}
          onHome={() => setPage(PAGES.HOME)}
        />
      )}
      {page === PAGES.SUMMARY && (
        <SummaryPage
          sessionId={sessionId}
          onHome={() => setPage(PAGES.HOME)}
          onNewSession={startSession}
        />
      )}
      {page === PAGES.DASHBOARD && (
        <DashboardPage
          onHome={() => setPage(PAGES.HOME)}
          onStartSession={startSession}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
