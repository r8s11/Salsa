import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { GUIDES, guidePath, loadGuideSource } from '../guides';
import { MarkdownBlocks } from '../markdown/MarkdownBlocks';
import { useDocumentMeta } from '../../../shared/seo/useDocumentMeta';
import { canonicalUrl } from '../../../utils/seo';
import routeMeta from '../../../shared/seo/routeMeta.json';
import '../../../pages/LegalPage.css';
import '../help.css';

const TASKS_HEADING = '## Start with a task';

/**
 * The index leads with tasks, then the role guides. Both come from
 * docs/user-guides/README.md; the role list is the guide manifest.
 */
function splitAfterTasks(source: string): [string, string] {
  const start = source.indexOf(TASKS_HEADING);
  if (start < 0) return ['', source];
  const next = source.indexOf('\n## ', start + TASKS_HEADING.length);
  return next < 0 ? [source, ''] : [source.slice(0, next), source.slice(next + 1)];
}

export default function HelpIndexPage() {
  useDocumentMeta({...routeMeta.help, canonical:canonicalUrl('/help'), robots:'index, follow'});
  const source = useQuery({queryKey:['help-guide','index'],queryFn:()=>loadGuideSource('index')});
  const [lead, rest] = source.data ? splitAfterTasks(source.data) : ['', ''];
  const roles = <nav aria-labelledby="help-roles" className="help-guides">
    <h2 id="help-roles">Guides by role</h2>
    <ul>{GUIDES.map(guide=><li key={guide.slug}><Link to={guidePath(guide.slug)}>{guide.title}</Link><p>{guide.description}</p></li>)}</ul>
  </nav>;
  return <main className="legal-page help-page"><article className="legal-page__inner">
    <h1>Help</h1>
    <p>Start with what you want to do, or open the guide for your role. Your personal account, listing workspaces, and organizer access have different permissions.</p>
    {source.isPending ? <><p role="status">Loading guide…</p>{roles}</> : source.isError ? <><p role="alert">We could not load this guide. <Link to="/contact">Contact Salsa Segura</Link>.</p>{roles}</> : <>
      <div className="help-tasks"><MarkdownBlocks source={lead} /></div>
      {roles}
      <MarkdownBlocks source={rest} />
    </>}
  </article></main>;
}
