# Full-Stack Docker App

A containerized three-tier web application built with **Nginx**, **Node.js (Express)**, and **PostgreSQL**, orchestrated with **Docker Compose** using isolated networks, service healthchecks, and persistent storage.

---

## Architecture

The stack separates public-facing traffic from database access across two Docker bridge networks:

```text
Browser
  |
  +---> frontend (Nginx :80)       [frontend-net]
  |
  +---> backend (Node.js :3001)    [frontend-net, backend-net]
          |
          +---> db (PostgreSQL :5432, internal only)  [backend-net]
                  |
                  +---> volume: postgres-data
```

* **Network isolation:** `frontend` cannot reach `db` directly; only `backend` bridges `frontend-net` and `backend-net`.
* **Startup ordering:** `backend` waits for `db` to pass its `pg_isready` healthcheck (`condition: service_healthy`) and includes startup connection retries.
* **Persistence & seeding:** Database data persists in the `postgres-data` named volume, and [Backend/init.sql](Backend/init.sql) creates and seeds the `items` table on first initialization.

---

## Services & Port Mappings

| Service | Host Port | Container Port | Network(s) | Description |
| --- | --- | --- | --- | --- |
| `frontend` | `80` | `80` | `frontend-net` | Nginx serving static files from `./Frontend` |
| `backend` | `3001` | `3001` | `frontend-net`, `backend-net` | Node.js / Express REST API |
| `db` | - | `5432` | `backend-net` | PostgreSQL 15 Alpine database (internal only) |

---

## Quick Start

### Prerequisites

* [Docker](https://www.docker.com/) and Docker Compose v2

### 1. Configure Environment Variables

Create your local `.env` file from the provided template (`.env` is gitignored):

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Update the values in `.env` if needed before starting the containers.

### 2. Build and Start the Stack

```bash
docker compose up --build
```

Or use the hardened Compose configuration (pinned Alpine images, internal DB network, resource limits, and log rotation):

```bash
docker compose -f docker-compose-optimised.yml up --build
```

### 3. Access the Application

* **Frontend:** http://localhost
* **Backend Health Check:** http://localhost:3001/app/health

### Useful Commands

```bash
# Stop containers
docker compose down

# Stop containers and remove the PostgreSQL volume (resets database and re-runs init.sql)
docker compose down -v
```

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/app/health` | API and database health check (also aliased at `/api/health`) |
| `GET` | `/api/items` | List all items ordered newest first |
| `POST` | `/api/items` | Create a new item (`{ "name": "Example" }`) |
| `DELETE` | `/api/items/:id` | Delete an item by ID |

---

## Environment Variables

Defined in `.env` (see [.env.example](.env.example)):

### Backend

| Variable | Example / Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Port the Express server listens on |
| `DATABASE_URL` | `postgresql://<user>:<password>@db:5432/<db>` | PostgreSQL connection string |

### Database

| Variable | Example | Description |
| --- | --- | --- |
| `POSTGRES_USER` | `your_db_user` | PostgreSQL superuser name |
| `POSTGRES_PASSWORD` | `your_db_password` | PostgreSQL password |
| `POSTGRES_DB` | `your_db_name` | Default database created on startup |

---

## Project Structure

```text
.
├── Backend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── init.sql
│   ├── package.json
│   └── server.js
├── Frontend/
│   └── index.html
├── project-2/
│   ├── go-app/
│   │   ├── .dockerignore
│   │   ├── Dockerfile
│   │   ├── Dockerfile-optimized
│   │   └── main.go
│   └── node-app/
│       ├── .dockerignore
│       ├── Dockerfile
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           └── server.ts
├── .env.example
├── .gitignore
├── docker-compose.yml
├── docker-compose-optimised.yml
└── README.md
```

---

## Multi-Stage Build Examples (`project-2/`)

* **Go HTTP Service (`project-2/go-app`):** Compiles a static Go binary (`CGO_ENABLED=0`) in the builder stage and runs as a non-root user on `alpine:3.21` (`port 8080`).
  ```bash
  docker build -f ./project-2/go-app/Dockerfile-optimized -t my-goapp ./project-2/go-app
  docker run -d -p 8080:8080 my-goapp
  ```
* **Node.js + TypeScript Service (`project-2/node-app`):** Compiles TypeScript in the builder stage and runs production-only dependencies as `USER node` on `node:20-alpine` (`port 3000`).
  ```bash
  docker build -t my-nodeapp ./project-2/node-app
  docker run -d -p 3000:3000 my-nodeapp
  ```

---

## Docker Hub Images

Pre-built images are published to Docker Hub under **`amrsheqwara/docker-project`**.

### Available Tags

| Image Tag | Service | Exposed Port | Description |
| --- | --- | --- | --- |
| `amrsheqwara/docker-project:backend-v1` | Full-Stack Backend | `3001` | Node.js / Express REST API (non-root `nodejs` user) |
| `amrsheqwara/docker-project:goapp-v1` | Go HTTP Service | `8080` | Multi-stage static Go binary on `alpine:3.21` |
| `amrsheqwara/docker-project:nodeapp-v1` | Node.js + TypeScript | `3000` | Multi-stage compiled TypeScript API on `node:20-alpine` |

### Pull and Run

```bash
# Go service
docker pull amrsheqwara/docker-project:goapp-v1
docker run -d -p 8080:8080 amrsheqwara/docker-project:goapp-v1

# Node.js + TypeScript service
docker pull amrsheqwara/docker-project:nodeapp-v1
docker run -d -p 3000:3000 amrsheqwara/docker-project:nodeapp-v1

# Full-stack backend (requires PostgreSQL DATABASE_URL)
docker pull amrsheqwara/docker-project:backend-v1
docker run -d -p 3001:3001 -e DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<db>" amrsheqwara/docker-project:backend-v1
```
