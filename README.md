# SwampMeet

SwampMeet is a full-stack campus marketplace built for San Francisco State University students. It supports listing moderation, search and filtering, wishlists, image uploads, user profiles, and real-time buyer-seller messaging.

> This repository is a cleaned portfolio snapshot of a seven-person CSC 648 software engineering project. It preserves team attribution and excludes private deployment credentials, course submissions, generated build caches, and local environment files.

## Highlights

- Multi-role marketplace workflows for members and administrators
- Listing creation, editing, moderation, status tracking, and image uploads
- Keyword and category search across listings and course tags
- Real-time messaging and listing updates with Socket.IO
- Wishlists and dashboard notifications
- MySQL schema with relational constraints, indexes, and seed data
- Automated backend tests with Jest and Supertest
- Docker Compose setup for the frontend, backend, and MySQL
- CI workflow for backend tests, frontend type-checking, and production builds

## Architecture

```mermaid
flowchart LR
    Browser[React + Vite Client]
    API[Express REST API]
    Socket[Socket.IO Gateway]
    DB[(MySQL)]
    Files[(Uploaded Images)]

    Browser -->|HTTP /api| API
    Browser <-->|WebSocket / polling| Socket
    API --> DB
    Socket --> DB
    API --> Files
```

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS, Radix UI, React Router |
| Backend | Node.js, Express 5, Socket.IO |
| Database | MySQL 8, mysql2 |
| Testing | Jest, Supertest |
| Tooling | Docker, Docker Compose, GitHub Actions |

## Repository Structure

```text
.
├── backend/                 Express API, Socket.IO, SQL schema, tests
├── frontend/                React/Vite application
├── .github/workflows/       Continuous integration
├── docker-compose.yml       Local full-stack environment
├── CONTRIBUTORS.md          Original team attribution
└── SECURITY.md              Security and disclosure notes
```

## Run with Docker

### Requirements

- Docker Desktop or Docker Engine with Docker Compose

### Start the application

```bash
cp .env.example .env
docker compose up --build
```

Open `http://localhost:8080`.

The database is initialized from:

- `backend/src/config/schema.sql`
- `backend/src/config/seed.sql`

### Demo accounts

The local seed file documents the demo accounts and passwords. These accounts are fixtures only and must not be reused outside local development.

## Run Locally Without Docker

### Requirements

- Node.js 20+
- npm 10+
- MySQL 8+

### 1. Initialize MySQL

```bash
mysql -u root -p < backend/src/config/schema.sql
mysql -u root -p < backend/src/config/seed.sql
```

### 2. Configure the backend

```bash
cp backend/.env.example backend/.env
```

Update the database settings in `backend/.env`.

### 3. Install dependencies

```bash
npm run install:all
```

### 4. Start both applications

In separate terminals:

```bash
npm run dev:backend
npm run dev:frontend
```

The frontend runs at `http://localhost:5173` and proxies API and upload requests to `http://localhost:5050`.

## Environment Variables

### Backend

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | API port | `5050` |
| `DB_HOST` | MySQL host | `127.0.0.1` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_USER` | MySQL user | required |
| `DB_PASS` | MySQL password | required |
| `DB_NAME` | MySQL database | `team10db` |
| `CORS_ORIGIN` | Comma-separated allowed origins | `http://localhost:5173` |
| `USE_MOCK_DATA` | Enables supported mock service paths | `false` |

### Frontend

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | REST API base path | `/api` |
| `VITE_SOCKET_URL` | Socket.IO server URL | browser origin |

## Quality Checks

```bash
npm run test
npm run typecheck
npm run build
```

The GitHub Actions workflow performs the same checks for every push and pull request.

## API Overview

| Area | Base route |
| --- | --- |
| Health | `/api/health` |
| Authentication | `/api/auth` |
| Listings | `/api/listings` |
| Search | `/api/search` |
| Categories | `/api/categories` |
| Messages | `/api/messages` |
| Wishlists | `/api/wishlists` |
| Users | `/api/users` |
| Uploads | `/api/upload` |

## My Contributions

I served as the back-end lead for the original team project. My work centered on the Express service structure, listing and search APIs, database integration, health checks, frontend-backend coordination, and backend reliability improvements.

## Security Scope

This is an academic prototype, not a production marketplace. Passwords are hashed with bcrypt and database queries use parameterized statements, but production deployment would still require stronger server-side authentication, authorization middleware, rate limiting, audit logging, managed object storage, and formal secret management.

Never commit `.env` files, private keys, cloud credentials, or production database dumps. See [SECURITY.md](SECURITY.md).

The cleanup and validation record is documented in [PUBLIC_REPO_AUDIT.md](PUBLIC_REPO_AUDIT.md).

## Attribution

SwampMeet was created by the CSC 648 Spring 2026 Team 10 contributors listed in [CONTRIBUTORS.md](CONTRIBUTORS.md). The repository is published as a portfolio snapshot, not as a claim of sole authorship.

## License

This project retains the license included with the original course repository. See [LICENSE](LICENSE).
