# AI-Powered Adaptive Learning Engine — AdaptIQ

> Full-stack web application built from PRD + TRD + Application Flow specifications.

## Project Structure

```
jivesh/
├── client/          # React + Vite frontend
├── server/          # Node.js + Express backend
│   ├── db/
│   │   ├── pool.js         # PostgreSQL connection
│   │   └── schema.sql      # Tables + seed data
│   ├── middleware/
│   │   └── auth.js         # JWT middleware
│   ├── routes/
│   │   ├── auth.js         # POST /auth/register, /auth/login
│   │   ├── sessions.js     # POST/GET /sessions/*
│   │   ├── users.js        # GET /users/me/dashboard
│   │   └── subjects.js     # GET /subjects
│   ├── services/
│   │   ├── adaptiveEngine.js    # Level transition logic
│   │   └── questionGenerator.js # LLM + fallback bank
│   └── index.js            # Express entry point
└── Application_Flow_*.html  # Original flow doc
```

## Quick Start

### 1. Database Setup
```bash
# Create a PostgreSQL database, then run:
psql -U <user> -d adaptive_learning -f server/db/schema.sql
```

### 2. Backend
```bash
cd server
cp .env.example .env      # Edit with your DB URL + JWT secret
npm run dev               # Starts on port 5000
```

### 3. Frontend
```bash
cd client
npm run dev               # Starts on port 5173
```

## API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | No | Register, returns JWT |
| POST | `/auth/login` | No | Login, returns JWT |
| GET | `/subjects` | No | Available subjects |
| POST | `/sessions/start` | JWT | Start/resume session |
| GET | `/sessions/:id/question` | JWT | Fetch next question |
| POST | `/sessions/:id/answer` | JWT | Submit answer + time_taken_ms |
| GET | `/sessions/:id/summary` | JWT | End-of-session report |
| GET | `/users/me/dashboard` | JWT | All-time progress stats |

## Adaptive Engine Rules

| Trigger | Action |
|---------|--------|
| Session start | Level = 1 |
| 1 correct at L1 | Advance → L2 |
| 2 consecutive correct at L2 | Advance → L3 |
| 2 consecutive wrong (any level) | Downgrade (min L1) — Overload Rescue |
| Any correct | Reset consecutive_wrong |
| Any wrong | Reset consecutive_correct |

## LLM Integration

- Primary: OpenAI `gpt-4o-mini` with 3s timeout
- Cache: per `(subject, level)` pair, 24-hour TTL
- Fallback: curated question bank (≥12 questions/subject/level in seed)

Set `OPENAI_API_KEY` in `server/.env` to enable. Leave blank to use the bank only.
