import type { Token, Tokens } from 'marked';
import type { ParsedGuide } from './markdown/parseGuide';

export interface GuideQuestionGroup {
  question: string;
  answer: string;
}

/** The same characters MarkdownBlocks renders for an inline token. */
function inlineText(token: Token): string {
  const children = 'tokens' in token && token.tokens ? (token.tokens as Token[]) : null;
  if (children?.length) return children.map(inlineText).join('');
  const text = (token as { text?: unknown }).text;
  return typeof text === 'string' ? text : '';
}

function collapse(value: string): string {
  return value.replace(/\s+/gu, ' ').trim();
}

/**
 * Questions a guide already asks and answers in its visible text: a heading
 * ending in `?` with the paragraph beneath it, or a paragraph that opens with
 * a question and continues with the answer. Nothing is invented here, so a
 * page with no visible Q&A yields no entries.
 */
export function guideQuestions(parsed: ParsedGuide): GuideQuestionGroup[] {
  const questions: GuideQuestionGroup[] = [];
  for (let index = 0; index < parsed.tokens.length; index += 1) {
    const token = parsed.tokens[index];
    if (token.type === 'heading') {
      const heading = token as Tokens.Heading;
      if (heading.depth < 2 || heading.depth > 4) continue;
      const question = collapse(inlineText(heading));
      if (!question.endsWith('?')) continue;
      const next = parsed.tokens.slice(index + 1).find((candidate) => candidate.type !== 'space');
      if (next?.type !== 'paragraph') continue;
      const answer = collapse(inlineText(next));
      if (answer) questions.push({ question, answer });
      continue;
    }
    if (token.type !== 'paragraph') continue;
    const text = collapse(inlineText(token));
    const match = /^(.{3,160}?\?)\s+(\S.*)$/su.exec(text);
    if (match) questions.push({ question: match[1], answer: match[2] });
  }
  return questions;
}

export function faqStructuredData(questions: GuideQuestionGroup[], url: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url,
    mainEntity: questions.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
}
