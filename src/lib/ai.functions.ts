import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { promptForFormat } from "./mock-ai";

const NoteFormatSchema = z.enum([
  "comprehensive",
  "summary",
  "flashcards",
  "interview",
  "cheatsheet",
]);

const GenerateNotesInput = z.object({
  transcript: z.string().min(40, "Transcript is too short to summarise."),
  format: NoteFormatSchema,
  videoTitle: z.string().min(1),
  geminiKey: z.string().nullable().optional(),
});

export interface GenerateNotesResult {
  content: string;
  provider: "gemini" | "builtin";
}

/**
 * Provider chain: the user's own Gemini key wins; otherwise the built-in AI.
 * The Mock provider runs entirely in the browser (see mock-ai.ts).
 */
export const generateNotes = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => GenerateNotesInput.parse(input))
  .handler(async ({ data }): Promise<GenerateNotesResult> => {
    const system = promptForFormat(data.format, data.videoTitle);
    const transcript = data.transcript.slice(0, 120_000);
    const userKey = data.geminiKey?.trim();

    if (userKey) {
      const content = await callGemini(userKey, system, transcript);
      return { content, provider: "gemini" };
    }

    const lovableKey = process.env["LOVABLE_API_KEY"];
    if (!lovableKey) {
      throw new Error(
        "No AI is configured. Add your own Gemini API key, or switch on Mock AI.",
      );
    }
    const content = await callBuiltIn(lovableKey, system, transcript);
    return { content, provider: "builtin" };
  });

async function callGemini(apiKey: string, system: string, transcript: string): Promise<string> {
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: `TRANSCRIPT:\n\n${transcript}` }] }],
      }),
    },
  );

  if (!res.ok) {
    const body = await res.text();
    if (res.status === 400 || res.status === 403) {
      throw new Error("Your Gemini API key was rejected. Check the key and try again.");
    }
    if (res.status === 429) {
      throw new Error("Your Gemini key hit its rate limit. Wait a moment and retry.");
    }
    throw new Error(`Gemini request failed (${res.status}). ${body.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text.trim()) throw new Error("Gemini returned an empty response.");
  return text;
}

async function callBuiltIn(apiKey: string, system: string, transcript: string): Promise<string> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      instructions: system,
      input: `TRANSCRIPT:\n\n${transcript}`,
      stream: true,
      reasoning: { effort: "low", summary: "auto" },
    }),
  });

  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => "");
    if (res.status === 429) {
      throw new Error("The built-in AI is rate limited right now. Try again shortly.");
    }
    if (res.status === 402) {
      throw new Error(
        "The built-in AI is out of credits. Add credits in Lovable, or paste your own Gemini key.",
      );
    }
    if (res.status === 403) {
      throw new Error("The built-in AI is blocked for this workspace. Paste your own Gemini key.");
    }
    throw new Error(`Built-in AI failed (${res.status}). ${body.slice(0, 200)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const event of events) {
      for (const line of event.split("\n")) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload) as {
            type?: string;
            delta?: string;
            response?: { output_text?: string };
          };
          if (parsed.type === "response.output_text.delta" && parsed.delta) {
            text += parsed.delta;
          } else if (parsed.type === "response.completed" && !text) {
            text = parsed.response?.output_text ?? "";
          }
        } catch {
          // ignore keep-alive / non-JSON frames
        }
      }
    }
  }

  if (!text.trim()) throw new Error("The built-in AI returned an empty response.");
  return text;
}
