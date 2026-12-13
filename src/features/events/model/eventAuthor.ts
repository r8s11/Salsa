import { entityHref } from "../../entities/model";
import type { DatabaseEvent } from "../model/types";

/** The public author an event can honestly attribute. Never a person's name. */
export type EventAuthor = { label: string; href: string };

/**
 * Attribution comes only from public organizer or artist entities. Community
 * submitters stay private, and the record date is never used as an author date.
 */
export function eventAuthor(
  event: Pick<DatabaseEvent, "source_type" | "public_entities">
): EventAuthor | null {
  const entities = event.public_entities;
  if (event.source_type === "organizer" && entities?.organizer?.slug) {
    return { label: entities.organizer.name, href: entityHref(entities.organizer) };
  }
  if (event.source_type === "artist" && entities?.artists?.[0]?.slug) {
    const artist = entities.artists[0];
    return { label: artist.name, href: entityHref(artist) };
  }
  return null;
}
