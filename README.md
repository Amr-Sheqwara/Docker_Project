  ## Access the Applications : 
  
 frontend: http://localhost

 backend API: http://localhost:3001

## Services & Port Mappings

| Service | Port | Description |
| --- | --- | ---|
| frontend | 80 | Nginx serving static files |
| backend | 3001 | Node.js REST API |
| database | 5432 | PostgreSQL database |

# Requirements to Gather from Developers to Convert an App to Docker

## API Endpoints
-   `GET /app/health` - Health check
-  `GET /api/items` - List all items
-    `POST /api/items` - Create new item

## Enviroment Variables 

###  Backend
| Variable | Default | Description |
| --- | --- | ---|
| `PORT` | 3001 | API port |
| `DATABASE_URL` | - | PostgreSQL connection string |

###  Database
| Variable | Default | Description |
| --- | --- | ---|
| `POSTGRES_USER` | app | Database user |
| `POSTGRES_PASSWORD` | secret | Database password |
| `POSTGRES_DB` | myapp | Database name |