import { DjProfileSurface } from '../../entities/components/profiles/dj/DjProfile';
import { useEntityDetail } from '../../entities/hooks/useEntityDetail';
import { SOCIAL_NETWORKS } from '../../entities/model/dj/socialLinks';
import type { DjFavoriteRecord, DjPresentation } from '../../entities/model/dj/djAppearance';
import type { EntityWorkspace, WorkspaceTopFriend } from '../model';

type Props = {
  workspace: Extract<EntityWorkspace,{kind:'dj'}>;
  draft: Record<string,string>;
  picks: WorkspaceTopFriend[] | undefined;
  records: DjFavoriteRecord[];
};
export function DjDraftPreview({workspace,draft,picks,records}:Props) {
  const existing = useEntityDetail('dj',workspace.entity.slug).data;
  const list = (text:string, separator:string) => text.split(separator).map(s=>s.trim()).filter(Boolean);
  return <section className="ws-dj-preview" id="dj-section-preview" tabIndex={-1} aria-labelledby="ws-dj-preview-title">
    <h2 id="ws-dj-preview-title">Preview of your changes</h2>
    <p className="ws-note">Includes unsaved edits. Visitors see your page as it was last saved.</p>
    <DjProfileSurface preview detail={{
      entity:{...workspace.entity,kind:'dj',description:draft.description,image_url:draft.image_url,website:draft.website,instagram:draft.instagram,music_url:null},
      upcoming:existing?.upcoming ?? workspace.upcoming.map(e=>({...e,city:e.city ?? ''})), past:existing?.past ?? [], related:existing?.related ?? [],
      dj_profile:{...existing?.dj_profile,...draft as DjPresentation, favorite_records:records, tagline:draft.tagline,cover_image_url:draft.cover_image_url,specialties:list(draft.specialties,','),influences:draft.influences,interests:draft.interests,
        social_links:Object.fromEntries(SOCIAL_NETWORKS.map(({key})=>[key,draft[`social_links.${key}`]])), music_links:list(draft.music_links,'\n'),
        top_friends:(picks ?? []).flatMap(p=>p.available && p.slug && p.name ? [{...p,name:p.name,slug:p.slug,image_url:p.image_url ?? null}] : []),
      },
    }} />
  </section>;
}
