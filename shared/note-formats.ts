import type { NoteFormat } from "./types";

export const NOTE_FORMATS: { value: NoteFormat; label: string; hint: string }[] = [
  {
    value: "comprehensive",
    label: "Comprehensive Study Notes",
    hint: "Key concepts, code, trade-offs and interview questions.",
  },
  { value: "summary", label: "Short Summary", hint: "A tight recap in a few paragraphs." },
  {
    value: "flashcards",
    label: "Flashcards (Q&A)",
    hint: "Question and answer pairs for revision.",
  },
  { value: "interview", label: "Interview Questions", hint: "Likely questions with model answers." },
  { value: "cheatsheet", label: "Cheat Sheet", hint: "Scannable bullet reference." },
];

/**
 * The instruction block sent to the AI. The transcript is NEVER part of this
 * string — it is appended separately at generation time.
 */
export function promptForFormat(format: NoteFormat, videoTitle: string): string {
  const base = `You are a study assistant. The user is learning from the YouTube lecture "${videoTitle}". Use only the transcript provided. Output GitHub-flavoured Markdown. IMPORTANT: Always write the notes in English, even if the transcript is in another language (e.g. Hindi). Translate concepts, quotes, and examples into English rather than quoting them in the original language.`;
  const instructions: Record<NoteFormat, string> = {
    comprehensive:
      "Write comprehensive study notes: key concepts, code snippets where relevant, architectural trade-offs, common pitfalls, and 5 interview questions with short answers.",
    summary: "Write a concise summary of at most 300 words, then list the main topics as bullets.",
    flashcards: "Write 12 flashcards as bold questions followed by concise answers.",
    interview: "Write 8 likely interview questions with model answers, ordered easy to hard.",
    cheatsheet: "Write a scannable cheat sheet of bullets, grouped under short headings.",
  };
  return `${base}\n\n${instructions[format]}`;
}
