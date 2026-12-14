import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router-dom';
import { GUIDES, guideBySlug, guidePath, loadGuideSource, type GuideMeta } from '../guides';
import { parseGuide } from '../markdown/parseGuide';
import { MarkdownBlocks } from '../markdown/MarkdownBlocks';
import { useDocumentMeta } from '../../../shared/seo/useDocumentMeta';
import { canonicalUrl } from '../../../utils/seo';
import { useFaqStructuredData } from '../useFaqStructuredData';
import NotFoundPage from '../../../pages/NotFoundPage';
import { Link, useLocation, useParams } from "react-router-dom";
import "../../../components/marketing/LegalPage.css";
import '../help.css';

function Guide({guide}:{guide:GuideMeta}) {
/** hidden="until-found" needs beforematch: React drops the value without it. */
const untilFound = typeof window !== "undefined" && "onbeforematch" in HTMLElement.prototype;
      { rootMargin: "-84px 0px -62% 0px" }
  const source = useQuery({queryKey:['help-guide',guide.slug],queryFn:()=>loadGuideSource(guide.slug),select:parseGuide});
  useDocumentMeta({title:guide.title,description:guide.description,canonical:canonicalUrl(guidePath(guide.slug)),robots:'index, follow'});
  useFaqStructuredData(source.data, guidePath(guide.slug));
  useEffect(()=>{
    try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex','-1');
    target.focus({preventScroll:true});
  },[source.data,hash]);
  const headings = source.data?.headings.filter(h=>h.depth===2) ?? [];
  return <div className="legal-page help-page"><article className="legal-page__inner">
    <Link className="help-back" to="/help">All guides</Link>
    <h1 lang={guide.lang}>{guide.title}</h1>
    <p className="legal-page__updated">Last reviewed: {new Date(guide.lastReviewed+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'})}</p>
    <div className="help-reading">
      {headings.length > 0 && <nav aria-labelledby="help-contents-title" className="help-contents">
        <h2 id="help-contents-title">On this page</h2>
        <ul lang={guide.lang}>{headings.map(heading=><li key={heading.slug}><a href={'#'+heading.slug}>{heading.text}</a></li>)}</ul>
      </nav>}
      <div className="help-prose">
        {source.isPending ? <p role="status">Loading guide…</p> : source.isError ? <p role="alert">We could not load this guide. <Link to="/contact">Contact Salsa Segura</Link>.</p> : <div lang={guide.lang}><MarkdownBlocks parsed={source.data} /></div>}
        <nav aria-label="Other guides" className="help-related"><h2>Other guides</h2><ul>{GUIDES.filter(other=>other.slug!==guide.slug).map(other=><li key={other.slug}><Link to={guidePath(other.slug)} lang={other.lang}>{other.title}</Link></li>)}</ul></nav>
      </div>
  const { hash } = useLocation();
  useEffect(() => {
    if (!source.data || !hash) return;
    let id: string;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;
    // Move the keyboard start point to the section, not just the viewport, so
    // Tab continues from the heading a help link pointed at.
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    target.scrollIntoView();
  }, [source.data, hash]);
              {/* until-found keeps a closed rail searchable and lets a #section
                  deep link open it, but React drops the value where no
                  beforematch exists (Safari), leaving a dead hidden rail. */}
              <ul
                id="help-contents-list"
                lang={guide.lang}
                hidden={narrow && !railOpen && untilFound ? "until-found" : narrow && !railOpen}
                onBeforeMatch={() => setRailChoice(true)}
              >
    </div>
  </article></div>;
}
export default function HelpGuidePage() {
  const {slug} = useParams<{slug:string}>();
  const guide = guideBySlug(slug);
  return guide ? <Guide key={guide.slug} guide={guide} /> : <NotFoundPage recovery={{to:'/help', label:'All guides'}} />;
}
