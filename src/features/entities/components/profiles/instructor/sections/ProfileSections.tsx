import { useState } from "react";
import Button from "../../../../../../components/ui/Button";
import type { TeachingLevel } from "../../../../model/teaching";
import type { PublicInstructorProfile } from "../../../../model/professionalProfile";
import ProfileSection from "../../../../profile-kit/ProfileSection";
import LevelGrid from "../../../../profile-kit/LevelGrid";
import { LEVEL_NAMES } from "../../../../profile-kit/profileTypes";
import { SafeImage } from "./profileTypes";

const SPECIALTY_LABELS: Record<string, string> = { instructor: "Instructor", musician: "Musician", dance_performer: "Dance performer" };

function Text({ value }: { value: string }) {
  return <>{value.split(/\n{2,}/).map((paragraph, index) => <p key={index} className="inp__body">{paragraph}</p>)}</>;
}

function List({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="inp-sec__row">
      <h3>{label}</h3>
      <ul className="inp-sec__chips">{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </div>
  );
}

/** Introduction, biography and philosophy; each paragraph block only when non-empty. */
export function AboutSection({ profile, first, description }: { profile: PublicInstructorProfile | null; first: string; description: string | null }) {
  const introduction = profile?.introduction ?? null;
  const biography = profile?.biography ?? (description !== introduction ? description : null);
  const philosophy = profile?.philosophy ?? null;
  if (!introduction && !biography && !philosophy) return null;
  return (
    <ProfileSection id="inp-about" title={`About ${first}`}>
      {introduction && <Text value={introduction} />}
      {biography && <Text value={biography} />}
      {philosophy && (
        <blockquote className="inp__philosophy">
          <h3>Teaching philosophy</h3>
          <Text value={philosophy} />
        </blockquote>
      )}
    </ProfileSection>
  );
}

/** Styles (owned by the related list), levels, languages and specialties. */
export function PracticeSection({
  profile,
  styles,
  specialties,
  levelsFromOffers,
}: {
  profile: PublicInstructorProfile | null;
  styles: { id: string; name: string; href: string }[];
  specialties: string[];
  levelsFromOffers: TeachingLevel[];
}) {
  const profileStyles = profile?.styles ?? [];
  const levels = profile?.levels ?? levelsFromOffers;
  const languages = (profile?.languages ?? []).map((language) => language.name);
  const sure = specialties.filter((s) => Object.prototype.hasOwnProperty.call(SPECIALTY_LABELS, s));
  if (styles.length === 0 && profileStyles.length === 0 && levels.length === 0 && languages.length === 0 && sure.length === 0) return null;
  return (
    <ProfileSection id="inp-styles" title="Styles & levels">
      {(styles.length > 0 || profileStyles.length > 0) && (
        <div className="inp-sec__row">
          <h3>Styles</h3>
          <ul className="inp-sec__chips">
            {styles.map((style) => <li key={style.id}><a href={style.href}>{style.name}</a></li>)}
            {profileStyles.filter((style) => !styles.some((related) => related.id === style.id)).map((style) => (
              <li key={style.id}>{style.parent_name ? `${style.parent_name} · ${style.name}` : style.name}</li>
            ))}
          </ul>
        </div>
      )}
      {levels.length > 0 && <LevelGrid levels={LEVEL_NAMES.map((name) => ({ name, offered: levels.includes("all_levels") || levels.includes(name.toLowerCase() as TeachingLevel) }))} />}
      <List label="Languages" items={languages} />
      {sure.length > 0 && (
        <section aria-labelledby="instructor-specialties">
          <h3 id="instructor-specialties">Artist specialties</h3>
          <ul className="inp-sec__chips">{sure.map((specialty) => <li key={specialty}>{SPECIALTY_LABELS[specialty]}</li>)}</ul>
        </section>
      )}
    </ProfileSection>
  );
}

/** Experience, training and certifications. Nothing here is verified by Salsa Segura. */
export function BackgroundSection({ profile }: { profile: PublicInstructorProfile | null }) {
  const years = [profile?.years_dancing != null ? `${profile.years_dancing} dancing` : "", profile?.years_teaching != null ? `${profile.years_teaching} teaching` : ""].filter(Boolean);
  const training = profile?.training ?? [];
  const certifications = profile?.certifications ?? [];
  if (years.length === 0 && training.length === 0 && certifications.length === 0) return null;
  const yearsSpan = (from: number | null, to: number | null) => (from && to ? `${from}–${to}` : from ? `from ${from}` : to ? String(to) : "");
  return (
    <ProfileSection id="inp-background" title="Background">
      <List label="Years" items={years} />
      {training.length > 0 && (
        <div className="inp-sec__row">
          <h3>Training</h3>
          <ul className="inp-sec__entries">
            {training.map((entry, index) => (
              <li key={`${entry.title}-${index}`}>
                <strong>{entry.title}</strong>
                {[entry.source, yearsSpan(entry.year_from, entry.year_to)].filter(Boolean).length > 0 && <span> · {[entry.source, yearsSpan(entry.year_from, entry.year_to)].filter(Boolean).join(", ")}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {certifications.length > 0 && (
        <div className="inp-sec__row">
          <h3>Certifications</h3>
          <ul className="inp-sec__entries">
            {certifications.map((entry, index) => (
              <li key={`${entry.title}-${index}`}>
                <strong>{entry.title}</strong>
                {[entry.source, entry.year ? String(entry.year) : ""].filter(Boolean).length > 0 && <span> · {[entry.source, entry.year ? String(entry.year) : ""].filter(Boolean).join(", ")}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="inp-sec__note">Listed by the instructor. Salsa Segura does not verify training or certifications.</p>
    </ProfileSection>
  );
}

/** Where the instructor teaches in person, with the home city first. */
export function PlacesSection({ profile, places, first }: { profile: PublicInstructorProfile | null; places: { id: string; href: string; title: string; meta: string; dot: "gold" | "red" }[]; first: string }) {
  const primary = profile?.primary_metro ?? null;
  const areas = profile?.service_areas ?? [];
  if (!primary && areas.length === 0 && places.length === 0) return null;
  return (
    <ProfileSection id="inp-where" title={`Where ${first} teaches`} size="md" className="inp__where">
      {primary && <p className="inp__body">Based in {primary.name}.</p>}
      {areas.length > 0 && (
        <ul className="inp-sec__chips" aria-label="Places served">
          {areas.map((area) => <li key={`${area.metro_slug}-${area.neighborhood ?? ""}`}>{area.neighborhood ? `${area.neighborhood}, ${area.metro_name}` : area.metro_name}</li>)}
        </ul>
      )}
      {places.length > 0 && (
        <ul className="inp-sec__places">
          {places.map((place) => (
            <li key={place.id}>
              <a href={place.href}><span className={`inp-sec__dot inp-sec__dot--${place.dot}`} aria-hidden="true" />{place.title}</a>
              <span>{place.meta}</span>
            </li>
          ))}
        </ul>
      )}
    </ProfileSection>
  );
}

/** Gallery photos with their alt text; a broken image is dropped, never an empty frame. */
export function GallerySection({ profile }: { profile: PublicInstructorProfile | null }) {
  const photos = profile?.gallery ?? [];
  if (photos.length === 0) return null;
  return (
    <ProfileSection id="inp-gallery" title="Photos">
      <ul className="inp-sec__gallery">
        {photos.map((photo) => (
          <li key={photo.id ?? photo.url}>
            <SafeImage src={photo.url} alt={photo.alt} className="inp-sec__photo" />
          </li>
        ))}
      </ul>
    </ProfileSection>
  );
}

function ProfileVideo({ src, href, provider, title }: {
  src: string;
  href: string;
  provider: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const toggleLabel = open ? "Hide player" : "Show player";
  return (
    <>
      <div className="inp-sec__video-actions">
        <a className="inp__linked" href={href} aria-label={`Watch on ${provider}: ${title}`}>Watch on {provider}</a>
        <Button variant="secondary" aria-expanded={open} aria-label={`${toggleLabel}: ${title}`} onClick={() => setOpen(!open)}>
          {toggleLabel}
        </Button>
      </div>
      {/* A blocked iframe can still report load. Keep the direct link independent of the player. */}
      {open && <iframe className="inp-sec__embed" src={src} title={title} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}
    </>
  );
}

/** Embeds only a parsed provider and id from the allowlist, never raw markup. */
export function VideosSection({ profile, preview }: { profile: PublicInstructorProfile | null; preview: boolean }) {
  const videos = (profile?.videos ?? []).flatMap(({ provider, video_id: id, title }) => {
    if (provider === "youtube" && /^[\w-]{1,40}$/.test(id)) {
      return [{ id, provider: "YouTube", title: title ?? "YouTube video", src: `https://www.youtube-nocookie.com/embed/${id}`, href: `https://www.youtube.com/watch?v=${id}` }];
    }
    if (provider === "vimeo" && /^\d{1,40}$/.test(id)) {
      return [{ id, provider: "Vimeo", title: title ?? "Vimeo video", src: `https://player.vimeo.com/video/${id}`, href: `https://vimeo.com/${id}` }];
    }
    return [];
  });
  if (videos.length === 0) return null;
  return (
    <ProfileSection id="inp-videos" title="Videos">
      <ul className="inp-sec__videos">
        {videos.map((video) => (
          <li key={`${video.provider}-${video.id}`}>
            <p className="inp-sec__caption">{video.title}</p>
            {!preview && <ProfileVideo {...video} />}
          </li>
        ))}
      </ul>
    </ProfileSection>
  );
}


/** A named slot another session fills later; nothing renders until then. */
export function EmptySlot({ id }: { id: string }) {
  return <div id={id} hidden />;
}
