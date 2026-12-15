import { Fragment, type ReactNode } from "react";
import "./EventDescription.css";

const URL_PATTERN = /https?:\/\/[^\s<>"'`]+/gi;
const TRAILING = /[.,;:!?]$/;

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function linkLine(line: string, lineKey: number): ReactNode[] {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let index = 0;
  for (const match of line.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    const raw = match[0];
    let url = raw;
    let suffix = "";
    while (TRAILING.test(url)) {
      suffix = url.slice(-1) + suffix;
      url = url.slice(0, -1);
    }
    while (url.endsWith(")") && !url.includes("(")) {
      suffix = ")" + suffix;
      url = url.slice(0, -1);
    }
    if (start > cursor) nodes.push(line.slice(cursor, start));
    nodes.push(
      isHttpUrl(url) ? (
        <a
          key={`link-${lineKey}-${index}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {url}
        </a>
      ) : (
        <Fragment key={`text-${lineKey}-${index}`}>{raw}</Fragment>
      )
    );
    if (suffix) nodes.push(<Fragment key={`tail-${lineKey}-${index}`}>{suffix}</Fragment>);
    cursor = start + raw.length;
    index += 1;
  }
  if (cursor < line.length) nodes.push(line.slice(cursor));
  return nodes;
}

/**
 * Renders an organizer's plain-text description. Paragraphs are separated by a
 * blank line, single line breaks stay visible, and only http(s) URLs become
 * links. HTML and embedded markup stay visible as text and are never executed.
 */
export default function EventDescription({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const paragraphs = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return null;
  return (
    <div className={className ? `event-description ${className}` : "event-description"}>
      {paragraphs.map((paragraph, paragraphIndex) => (
        <p key={paragraphIndex}>
          {paragraph.split("\n").map((line, lineIndex) => (
            <Fragment key={lineIndex}>
              {lineIndex > 0 && <br />}
              {linkLine(line, paragraphIndex * 1000 + lineIndex)}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  );
}
