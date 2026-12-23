# TrackBench — Equipment Tracker

A clean, beginner-friendly full-stack **Equipment Tracker** built with **React.js**, **Python FastAPI**, **PostgreSQL**, **SQLAlchemy**, **Pydantic**, **WebSockets**, **JWT authentication**, and **Docker Compose**.

> **Note about running in AI Studio:** The workspace root `index.html` and `server.ts` serve the single **`frontend/src/`** React codebase directly so there is zero duplicate frontend code. Locally or with Docker Compose, `frontend/` talks to the **`backend/`** Python FastAPI + PostgreSQL server using the exact same REST and WebSocket contract. Both servers start with clean empty tables (no dummy seed rows).

---

## Folder Structure

```text
.
├── backend/                     # Python FastAPI + PostgreSQL API
│   ├── app/
│   │   ├── database.py          # SQLAlchemy engine, SessionLocal, get_db()
│   │   ├── main.py              # FastAPI app, CORS, table creation, seed data
│   │   ├── models/
│   │   │   ├── equipment.py     # Equipment SQL table & status enum
│   │   │   └── user.py          # User SQL table for login auth
│   │   ├── schemas/
│   │   │   ├── equipment.py     # Pydantic validation for equipment requests/responses
│   │   │   └── user.py          # Pydantic schemas for register/login/token
│   │   ├── services/
│   │   │   ├── auth_service.py  # bcrypt password hashing & JWT create/verify
│   │   │   └── websocket_manager.py # Tracks open tabs & broadcasts updates
│   │   └── routes/
│   │       ├── auth.py          # /api/auth/register, /login, /me
│   │       ├── equipment.py     # CRUD + search/status filters + WS broadcast
│   │       └── websocket.py     # /ws/equipment endpoint with disconnect cleanup
│   ├── Dockerfile
│   ├── .env.example
│   └── requirements.txt
│
├── frontend/                    # Standalone React.js (.jsx) frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx       # Header bar with auth state & Add button
│   │   │   ├── FilterBar.jsx    # Search input & status filter buttons
│   │   │   ├── StatusBadge.jsx  # Clean accessible status label + icon
│   │   │   ├── EquipmentTable.jsx # Inventory table with inline status selector
│   │   │   ├── EquipmentForm.jsx  # Add / Edit modal form
│   │   │   └── ConfirmDialog.jsx  # Delete confirmation modal
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx    # Main equipment tracker page + live WebSocket sync
│   │   │   └── LoginPage.jsx    # Sign-in and account registration page
│   │   ├── services/
│   │   │   ├── api.js           # REST API wrapper with Bearer token support
│   │   │   └── websocket.js     # WebSocket client with auto-reconnect
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── Dockerfile
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── docker-compose.yml           # Runs PostgreSQL, FastAPI, and React together
├── .gitignore
└── README.md
```

---

## How Each Layer Works

1. **`database.py` (Database Connection):** Creates one SQLAlchemy `engine` connected to PostgreSQL and yields a fresh `Session` per HTTP request via `get_db()`, closing it cleanly in a `finally` block.
2. **`models/` (Tables):** Maps Python classes (`Equipment`, `User`) to PostgreSQL tables. `EquipmentStatus` restricts status values to `Available`, `In Use`, `Maintenance`, and `Retired`.
3. **`schemas/` (Validation):** Pydantic validates every request before it touches the database and controls which fields are returned (for example, `password_hash` is never returned in `UserResponse`).
4. **`services/auth_service.py` (JWT Auth):** Hashes passwords using `bcrypt` and signs short-lived JWT access tokens (`Authorization: Bearer <token>`). Read routes stay simple to inspect while create/update/delete routes require a valid token.
5. **`services/websocket_manager.py` (Real-Time Sync):** Keeps a list of active WebSocket connections. Whenever an item is created, updated, or deleted, FastAPI broadcasts a JSON event (`equipment:created`, `equipment:updated`, or `equipment:deleted`). If a browser tab disconnects, it is safely removed from the list so other tabs keep receiving updates.
6. **`frontend/src/services/websocket.js` (Auto-Reconnect):** Opens `/ws/equipment`, passes incoming events to `Dashboard.jsx` to refresh the table without reloading the page, and automatically reconnects with backoff if the connection drops.

---

## Quick Start with Docker Compose

Make sure Docker Desktop is installed, then run:

```bash
docker compose up --build
```

Services will be available at:
- **React Frontend:** http://localhost:5173
- **FastAPI Backend:** http://localhost:8000
- **Interactive Swagger Docs:** http://localhost:8000/docs
- **PostgreSQL:** `localhost:5432`

To stop all services:

```bash
docker compose down
```

---

## Running Locally Without Docker

### 1. Start PostgreSQL
Create a local database named `equipment_tracker` and copy `backend/.env.example` to `backend/.env` with your PostgreSQL credentials and a random `JWT_SECRET`.

### 2. Run the FastAPI Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Run the React Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in **two browser tabs**, sign in or register in one tab, and change an item's status—the second tab updates automatically without refreshing.

---

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/equipment` | Public | List equipment (supports `?search=` and `?status=`) |
| `GET` | `/api/equipment/{id}` | Public | Fetch a single equipment record |
| `POST` | `/api/equipment` | JWT | Add equipment and broadcast `equipment:created` |
| `PUT` | `/api/equipment/{id}` | JWT | Edit equipment and broadcast `equipment:updated` |
| `PATCH` | `/api/equipment/{id}/status` | JWT | Update status and notify all connected tabs |
| `DELETE` | `/api/equipment/{id}` | JWT | Delete equipment and broadcast `equipment:deleted` |
| `POST` | `/api/auth/register` | Public | Create user account and return JWT |
| `POST` | `/api/auth/login` | Public | Verify password and return JWT |
| `GET` | `/api/auth/me` | JWT | Return currently signed-in user |
| `WS` | `/ws/equipment` | Public | Real-time broadcast channel |
