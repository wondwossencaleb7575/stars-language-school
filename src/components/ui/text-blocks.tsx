/**
 * Renders plain text (from the database) as paragraphs. Blank lines separate
 * paragraphs. React escapes everything, so no HTML from content is ever
 * interpreted. (Rich Markdown with sanitising arrives with the Phase 3 editor.)
 */
export function TextBlocks({ text, className }: { text: string; className?: string }) {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <div className={className}>
      {paragraphs.map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}
