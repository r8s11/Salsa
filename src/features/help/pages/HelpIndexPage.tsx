import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { GUIDES, guidePath, loadGuideSource } from '../guides';
import { MarkdownBlocks } from '../markdown/MarkdownBlocks';
import { parseGuide } from '../markdown/parseGuide';
import { useDocumentMeta } from '../../../shared/seo/useDocumentMeta';
import { canonicalUrl } from '../../../utils/seo';
import routeMeta from '../../../shared/seo/routeMeta.json';
import { useFaqStructuredData } from '../useFaqStructuredData';
import "../../../components/marketing/LegalPage.css";
import '../help.css';

const TASKS_HEADING = '## Start with a task';

/** Keep task links ahead of background reading without duplicating guide copy. */
function splitTasks(source: string): [string, string] {
  const start = source.indexOf(TASKS_HEADING);
  if (start < 0) return ['', source];
  const next = source.indexOf('\n## ', start + TASKS_HEADING.length);
  return [
    source.slice(start, next < 0 ? undefined : next),
    source.slice(0, start) + (next < 0 ? '' : source.slice(next + 1)),
  ];
}

export default function HelpIndexPage() {
  useDocumentMeta({...routeMeta.help, canonical:canonicalUrl('/help'), robots:'index, follow'});
  const source = useQuery({queryKey:['help-guide','index'],queryFn:()=>loadGuideSource('index')});
  const parsed = useMemo(()=>source.data ? parseGuide(source.data) : undefined,[source.data]);
  useFaqStructuredData(parsed, '/help');
  const [tasks, reference] = source.data ? splitTasks(source.data) : ['', ''];
  const roles = <nav aria-labelledby="help-roles" className="help-guides">
    <h2 id="help-roles" tabIndex={-1}>Guides by role</h2>
    <ul>{GUIDES.map(guide=><li key={guide.slug} lang={guide.lang}><Link to={guidePath(guide.slug)}>{guide.title}</Link><p>{guide.description}</p></li>)}</ul>
  </nav>;
  return <div className="legal-page help-page"><article className="legal-page__inner">
    <h1>Help</h1>
    <p>Start with what you want to do, or open the <a href="#help-roles">guide for your role</a>. Your personal account, listing workspaces, and organizer access have different permissions.</p>
    {source.isPending && <p role="status">Loading guide…</p>}
    {source.isError && <p role="alert">We could not load this guide. <Link to="/contact">Contact Salsa Segura</Link>.</p>}
    <div className="help-choices">
      {tasks && <nav aria-labelledby="start-with-a-task" className="help-tasks"><MarkdownBlocks parsed={parseGuide(tasks)} /></nav>}
      {roles}
    </div>
    {reference && <div className="help-reference help-prose"><MarkdownBlocks parsed={parseGuide(reference)} /></div>}
  </article></div>;
}
