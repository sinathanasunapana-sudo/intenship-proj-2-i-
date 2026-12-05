# TaskBuddy — Task Management & Productivity Platform

**Owner:** Sivakumar S  
**Contact Email:** [sivakumar130207@gmail.com](mailto:sivakumar130207@gmail.com)

TaskBuddy is a full-stack task management and productivity web application built with a modern **Yellow + Black** design system, real SQLite persistence, cryptographic authentication, and interactive analytics.

## Features

- **Authentication & Multi-User Isolation**
  - Registration & Login pages with real-time validation and password visibility toggles
  - Passwords hashed with Node `crypto.scryptSync` + per-user random 16-byte salt & constant-time verification
  - `HttpOnly` session cookies persisted in SQLite (`sessions` table)
  - Protected Dashboard routes & per-user task isolation
- **Dashboard & Analytics**
  - Personalized welcome banner
  - KPI cards for Total, Completed, Pending, Overdue tasks, and Completion Percentage
  - Animated SVG Donut Chart, Category Progress Bars, and Priority Distribution tracker
- **Task Management**
  - Add, edit, complete/reopen, and delete tasks (with confirmation modal)
  - Categorize tasks into `Personal`, `Work`, `Study`, and `Other`
  - Priority levels: `High`, `Medium`, `Low`
  - Live search, priority/category/status filtering, and sorting by due date, priority, or created date
- **Contact Section**
  - Dedicated contact section displaying owner details (`Sivakumar S`, `sivakumar130207@gmail.com`) with mailto & clipboard copy support

## Project Structure

```text
├── server.js                  # Application entry point
├── package.json
├── src/
│   ├── app.js                 # HTTP server & API router
│   ├── auth.js                # scrypt password hashing & SQLite session store
│   ├── config.js              # Configuration & constants
│   ├── db.js                  # node:sqlite schema & connection
│   ├── http.js                # JSON body/cookie parsers & static file server
│   ├── validation.js          # Server-side input validation
│   └── routes/
│       ├── authRoutes.js      # Register, login, logout, me
│       └── taskRoutes.js      # Task CRUD, filtering, sorting & stats
├── public/
│   ├── index.html
│   ├── assets/                # Generated TaskBuddy logo & illustrations
│   ├── css/                   # Theme variables, base styles, responsive layout
│   └── js/                    # Modular frontend SPA, charts, views & state
└── tests/
    └── api.test.js            # Automated full-stack integration tests
```

## Running Locally

Requires **Node.js 22.5+** (uses built-in `node:sqlite`). No external `npm install` is required.

```bash
# Run automated integration tests
npm test

# Start the application server (default: http://127.0.0.1:3000)
npm start
```
