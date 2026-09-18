export const config = {
  port: Number(process.env["PORT"] ?? 4000),
  corsOrigins: (process.env["CORS_ORIGIN"] ?? "http://localhost:8080")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  databaseUrl: process.env["DATABASE_URL"]?.trim() || null,
  geminiKey: process.env["GEMINI_API_KEY"]?.trim() || null,
  lovableKey: process.env["LOVABLE_API_KEY"]?.trim() || null,
  version: "1.0.0",
};
