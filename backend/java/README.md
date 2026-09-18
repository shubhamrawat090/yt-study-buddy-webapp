# /backend/java — Spring Boot 3 / Java 21 backend

For a beginner-friendly start-to-finish guide, read [`../../JAVA_LOCAL_SETUP.md`](../../JAVA_LOCAL_SETUP.md).

Same REST contract as `/backend/js`. Only one backend runs at a time — pick it with
`VITE_BACKEND_FRAMEWORK_LANG=java` in the project root `.env.local`.

## Run without Docker

Needs JDK 21 and Maven.

```bash
cd backend/java
./mvnw spring-boot:run     # or: mvn spring-boot:run
```

Starts on <http://localhost:8081> with an in-memory H2 database, so there is nothing to
install. Data disappears when you stop it — fine for trying it out.

Keep data between restarts by pointing it at Postgres:

```bash
DATABASE_URL=jdbc:postgresql://localhost:5432/studybuddy \
DATABASE_USER=studybuddy DATABASE_PASSWORD=studybuddy \
mvn spring-boot:run
```

## Run with Docker (nothing to install but Docker)

```bash
cd backend/java
docker compose up --build
```

That starts Postgres and the backend together on port 8081.

## Point the app at it

In the project root `.env.local`:

```dotenv
VITE_BACKEND_FRAMEWORK_LANG=java
VITE_BACKEND_JAVA_URL=http://localhost:8081
```

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8081` | Listening port |
| `CORS_ORIGIN` | `http://localhost:8080` | Where the frontend runs |
| `DATABASE_URL` | in-memory H2 | JDBC URL |
| `DATABASE_USER` / `DATABASE_PASSWORD` | `sa` / empty | DB credentials |
| `GEMINI_API_KEY` | — | Server-side AI key |
| `LOVABLE_API_KEY` | — | AI gateway key |

## Endpoints

Identical to the JS backend: `/api/health`, `/api/youtube/meta`, `/api/youtube/playlist`,
`/api/youtube/transcript`, `/api/notes`, `/api/notes/jobs`, `/api/notes/jobs/{id}`,
`/api/state` (GET/PUT). Requests are scoped by the optional `x-user-id` header.

## Tests

```bash
mvn test
```

JUnit 5 covers the prompt builder, the study-plan maths, the YouTube parsing helpers, and
a full Spring Boot web test of the state and validation endpoints.

> This project is source-only inside Lovable — Lovable cannot compile or run Java. Build
> and run it on your own machine with the commands above.
