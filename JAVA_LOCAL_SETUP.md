# Run YT Study-Buddy with the Java backend

The hosted app uses its built-in JavaScript functions. You do **not** need to run the Node backend locally.

Use these steps only when you want the local frontend to send YouTube and AI requests to the Spring Boot backend in `backend/java`.

## 1. Install the required tools

Install:

- **Java 21 JDK**
- **Maven 3.9 or newer**
- **Node.js 20+** or **Bun** for the frontend

Check them in a terminal:

```bash
java -version
mvn -version
node -v
```

## 2. Select Java for your local frontend

Create a file named `.env.local` in the project root (beside `package.json`) with:

```dotenv
VITE_BACKEND_FRAMEWORK_LANG=java
VITE_BACKEND_JAVA_URL=http://localhost:8081
```

Use `.env.local`, not the platform-managed `.env`. Restart the frontend after changing this file.

To return to the built-in JavaScript backend later, delete `.env.local` or change the first line to:

```dotenv
VITE_BACKEND_FRAMEWORK_LANG=js
```

## 3. Start the Java backend

Open a terminal in the project folder:

```bash
cd backend/java
mvn spring-boot:run
```

Wait until the terminal says the application started. The Java backend runs at:

```text
http://localhost:8081
```

It uses a temporary in-memory database by default, so PostgreSQL and Docker are not required.

## 4. Start the frontend

Open a second terminal in the project root:

```bash
bun install
bun run dev
```

If you use npm instead:

```bash
npm install
npm run dev
```

Open `http://localhost:8080`.

## 5. Confirm Java is running

Open this address in your browser:

```text
http://localhost:8081/api/health
```

You should see a small response containing `"ok": true` and `"backend": "java"`.

## Optional: AI notes

The Java backend can use the Gemini key saved through the app's AI settings. You can also set a server key before starting Java:

**macOS / Linux**

```bash
export GEMINI_API_KEY=your_key_here
mvn spring-boot:run
```

**Windows PowerShell**

```powershell
$env:GEMINI_API_KEY="your_key_here"
mvn spring-boot:run
```

Never commit a real API key to the repository.

## Optional: keep Java data after restart

The default in-memory database is erased when Java stops. For permanent Java-side storage, use the PostgreSQL instructions in `backend/java/README.md`.

## Troubleshooting

- **The frontend still uses JavaScript:** stop and restart `bun run dev` after creating `.env.local`.
- **Port 8081 is busy:** stop the other program using it, or set a different Java `PORT` and use the same port in `VITE_BACKEND_JAVA_URL`.
- **Browser reports a connection error:** confirm `http://localhost:8081/api/health` opens and the frontend is at `http://localhost:8080`.
- **Java does not start:** confirm `java -version` reports version 21 and `mvn -version` succeeds.