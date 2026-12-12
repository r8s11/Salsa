import type { PublicEntityRef } from "../../entities/model";
import { entityHref } from "../../entities/model";
import type { DatabaseEvent } from "./types";

export type EventProvenanceInfo = {
  kind: "known" | "unknown" | "private";
  label: string;
  description: string;
  publicLinks: Array<{ label: string; href: string; external: boolean }>;
};

function safePublicWebsite(value: unknown): string | null {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function getEventProvenance(event: Pick<
  DatabaseEvent,
  "source_type" | "contact_website" | "public_entities"
>): EventProvenanceInfo {
  const publicLinks: Array<{ label: string; href: string; external: boolean }> = [];
  const entities = event.public_entities;
  const refs: PublicEntityRef[] = [
    ...(entities?.organizer ? [entities.organizer] : []),
    ...(entities?.venue ? [entities.venue] : []),
    ...(entities?.school ? [entities.school] : []),
    ...(entities?.schools ?? []),
    ...(entities?.instructors ?? []),
    ...(entities?.djs ?? []),
  ];

  const seen = new Set<string>();
  for (const ref of refs) {
    if (!ref?.slug || seen.has(`${ref.kind}:${ref.id}`)) continue;
    seen.add(`${ref.kind}:${ref.id}`);
    publicLinks.push({ label: ref.name, href: entityHref(ref), external: false });
  }

  const website = safePublicWebsite(event.contact_website);
  if (website) publicLinks.push({ label: "Official event website", href: website, external: true });

  switch (event.source_type) {
    case "organizer":
      return {
        kind: "known",
        label: "Organizer publication",
        description: "This approved record was published through an organizer workflow.",
        publicLinks,
      };
    case "artist":
      return {
        kind: "known",
        label: "Artist publication",
        description: "This approved record was published through an artist workflow.",
        publicLinks,
      };
    case "moderator":
    case "user_submission":
      return {
        kind: "private",
        label: event.source_type === "moderator" ? "Moderator-approved submission" : "Community submission",
        description: "The submitter identity is private. It is not shown on the public listing.",
        publicLinks,
      };
    case "admin":
      return {
        kind: "known",
        label: "Salsa Segura publication",
        description: "This approved record was published or maintained through an administrator workflow.",
        publicLinks,
      };
    case "imported":
      return {
        kind: "known",
        label: "Imported listing",
        description: "This approved record came from an imported source. Public details should still be checked with the host.",
        publicLinks,
      };
    default:
      return {
        kind: "unknown",
        label: "Publication source unknown",
        description: "This record does not carry a recognized publication source.",
        publicLinks,
      };
  }
}
