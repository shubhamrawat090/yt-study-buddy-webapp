import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Loaded lazily — the markdown renderer is a large dependency and is only
 * needed once the user switches the notes panel to Preview.
 */
export default function MarkdownView({ content }: { content: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>;
}
