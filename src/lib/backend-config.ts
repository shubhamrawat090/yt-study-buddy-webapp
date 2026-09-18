/**
 * Which backend this app talks to.
 *
 * Controlled by ONE flag, `BACKEND_FRAMEWORK_LANG` (`VITE_BACKEND_FRAMEWORK_LANG`
 * for the browser build). Only one backend is ever contacted — there is no
 * runtime toggle, so the other one never needs to be running.
 *
 *   js   -> /backend/js    (Node + Express)   <- default
 *   java -> /backend/java  (Spring Boot)
 */

export type BackendLang = "js" | "java";

const DEFAULT_URLS: Record<BackendLang, string> = {
  js: "http://localhost:4000",
  java: "http://localhost:8081",
};

type EnvBag = Record<string, string | undefined>;

function readEnv(): EnvBag {
  const browser = (import.meta.env ?? {}) as EnvBag;
  const server =
    typeof process !== "undefined" && process.env ? (process.env as EnvBag) : ({} as EnvBag);
  return { ...server, ...browser };
}

/** Anything other than "java" resolves to "js". */
export function resolveBackendLang(env: EnvBag = readEnv()): BackendLang {
  const raw = (env["VITE_BACKEND_FRAMEWORK_LANG"] ?? env["BACKEND_FRAMEWORK_LANG"] ?? "")
    .toString()
    .trim()
    .toLowerCase();
  return raw === "java" ? "java" : "js";
}

export function resolveBackendUrl(
  lang: BackendLang = resolveBackendLang(),
  env: EnvBag = readEnv(),
): string {
  const key = lang === "java" ? "BACKEND_JAVA_URL" : "BACKEND_JS_URL";
  const raw = (env[`VITE_${key}`] ?? env[key] ?? DEFAULT_URLS[lang]).toString().trim();
  return raw.replace(/\/+$/, "");
}

/** The single active backend for this build. */
export const BACKEND_LANG: BackendLang = resolveBackendLang();
export const BACKEND_URL: string = resolveBackendUrl(BACKEND_LANG);
export const BACKEND_LABEL: string =
  BACKEND_LANG === "java" ? "Java (Spring Boot)" : "JavaScript (Node)";
