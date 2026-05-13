require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRouter = require('./routes/auth');
const sessionsRouter = require('./routes/sessions');
const usersRouter = require('./routes/users');
const subjectsRouter = require('./routes/subjects');

const app = express();

// ─── Middleware ───────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// ─── Health check ─────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ─── Routes ───────────────────────────────────
app.use('/auth', authRouter);
app.use('/sessions', sessionsRouter);
app.use('/users', usersRouter);
app.use('/subjects', subjectsRouter);

// ─── 404 ──────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// ─── Error handler ────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start ────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Adaptive Learning API running on port ${PORT}`);
});
