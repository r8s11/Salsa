import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { GUIDES, guidePath, loadGuideSource } from './guides';
import { guideQuestions } from './faq';
import { parseGuide } from './markdown/parseGuide';
import HelpGuidePage from './pages/HelpGuidePage';
import HelpIndexPage from './pages/HelpIndexPage';

const collapse = (value: string) => value.replace(/\s+/gu, ' ').trim();

function renderHelp(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/help" element={<HelpIndexPage />} />
          <Route path="/help/:slug" element={<HelpGuidePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

type FaqGraph = {
  '@type': string;
  url: string;
  mainEntity: { '@type': string; name: string; acceptedAnswer: { '@type': string; text: string } }[];
};

function faqGraph(): FaqGraph | null {
  const script = document.getElementById('help-faq-data');
  if (!script) return null;
  expect(script.getAttribute('type')).toBe('application/ld+json');
  return JSON.parse(script.textContent!) as FaqGraph;
}

const slugs = ['index' as const, ...GUIDES.map((guide) => guide.slug)];
const sources = new Map(
  await Promise.all(slugs.map(async (slug) => [slug, await loadGuideSource(slug)] as const)),
);
const expected = new Map(slugs.map((slug) => [slug, guideQuestions(parseGuide(sources.get(slug)!))] as const));

describe('guide FAQ structured data', () => {
  it('reads the question the dancers guide already answers', () => {
    const entry = expected.get('dancers')!.find((item) => item.question === 'Forgot your password?');

    expect(entry?.answer).toContain('request a reset link');
  });

  it('has pages with and without visible Q&A, so the rule is not vacuous', () => {
    expect(expected.get('dancers')!.length).toBeGreaterThan(0);
    expect(expected.get('primera-noche')).toEqual([]);
  });

  it.each(slugs)('%s publishes markup that matches its rendered text', async (slug) => {
    const path = slug === 'index' ? '/help' : guidePath(slug);
    const view = renderHelp(path);

    await waitFor(() => expect(document.querySelector('.help-page')).not.toBeNull());
    await waitFor(() => expect(view.queryByText('Loading guide…')).toBeNull());

    const graph = faqGraph();
    const questions = expected.get(slug)!;
    if (!questions.length) {
      expect(graph).toBeNull();
      view.unmount();
      return;
    }

    expect(graph).not.toBeNull();
    expect(graph!['@type']).toBe('FAQPage');
    expect(graph!.url).toBe(`https://www.salsasegura.com${path}`);
    expect(graph!.mainEntity.map((entry) => entry.name)).toEqual(questions.map((item) => item.question));

    const visible = collapse(document.body.textContent ?? '');
    for (const entry of graph!.mainEntity) {
      expect(entry['@type']).toBe('Question');
      expect(entry.acceptedAnswer['@type']).toBe('Answer');
      // Every marked question and answer must be the text the visitor reads.
      expect(visible).toContain(collapse(entry.name));
      expect(visible).toContain(collapse(entry.acceptedAnswer.text));
      expect(entry.acceptedAnswer.text).not.toMatch(/[*\]]\(|^\*\*/u);
    }

    view.unmount();
    expect(faqGraph()).toBeNull();
  });
});
