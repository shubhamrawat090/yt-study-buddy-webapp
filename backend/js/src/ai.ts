import { config } from "./config.js";
import type { AiProviderId } from "../../../shared/types.js";

export interface GenerateArgs {
  system: string;
  transcript: string;
  geminiKey?: string | null;
}

export interface GenerateResult {
  content: string;
  provider: AiProviderId;
}

/** Provider chain: request key -> server GEMINI_API_KEY -> Lovable AI gateway. */
export async function generateNoteContent({
  system,
  transcript,
  geminiKey,
}: GenerateArgs): Promise<GenerateResult> {
  const text = transcript.slice(0, 120_000);
  const key = geminiKey?.trim() || config.geminiKey;

  if (key) {
    return { content: await callGemini(key, system, text), provider: "gemini" };
  }
  if (config.lovableKey) {
    return { content: await callBuiltIn(config.lovableKey, system, text), provider: "builtin" };
  }
  throw new Error("No AI is configured. Set GEMINI_API_KEY or LOVABLE_API_KEY, or send a key.");
}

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
    if (res.status === 400 || res.status === 403) {
      throw new Error("Your Gemini API key was rejected. Check the key and try again.");
    }
    if (res.status === 429) {
      throw new Error("Your Gemini key hit its rate limit. Wait a moment and retry.");
    }
    throw new Error(`Gemini request failed (${res.status}).`);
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
    if (res.status === 429) throw new Error("The AI is rate limited right now. Try again shortly.");
    if (res.status === 402) throw new Error("The AI gateway is out of credits.");
    throw new Error(`AI gateway failed (${res.status}).`);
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
          if (parsed.type === "response.output_text.delta" && parsed.delta) text += parsed.delta;
          else if (parsed.type === "response.completed" && !text) {
            text = parsed.response?.output_text ?? "";
          }
        } catch {
          /* keep-alive frame */
        }
      }
    }
  }

  if (!text.trim()) throw new Error("The AI returned an empty response.");
  return text;
}
