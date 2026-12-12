import { useEffect } from 'react';
import { canonicalUrl, injectStructuredData } from '../../utils/seo';
import { faqStructuredData, guideQuestions } from './faq';
import type { ParsedGuide } from './markdown/parseGuide';

const FAQ_ID = 'help-faq-data';

/** Publishes FAQPage markup from the guide paragraph the visitor sees, or none. */
export function useFaqStructuredData(parsed: ParsedGuide | undefined, path: string) {
  useEffect(() => {
    document.getElementById(FAQ_ID)?.remove();
    if (!parsed) return;
    const questions = guideQuestions(parsed);
    if (!questions.length) return;
    injectStructuredData(
      JSON.stringify(faqStructuredData(questions, canonicalUrl(path))).replace(/</g, '\\u003c'),
      FAQ_ID,
    );
    return () => document.getElementById(FAQ_ID)?.remove();
  }, [parsed, path]);
}
