import { supabase } from "../../../../lib/supabase";

export type MetroReferenceCounts = {
  events: number;
  profiles: number;
  schools: number;
  venues: number;
  organizers: number;
  instructors: number;
  artists: number;
};

export type AdminMetroRow = {
  slug: string;
  name: string;
  stateRegion: string | null;
  countryCode: string;
  status: "active" | "needs_review" | "archived" | string;
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
  counts: MetroReferenceCounts;
};

export type AdminUnresolvedLocation = {
  kind: "school" | "venue" | "instructor";
  id: string;
  name: string;
  city: string | null;
  stateRegion: string | null;
  country: string | null;
  createdAt: string;
};

export type AdminGeographyIssue = {
  kind: "school" | "venue";
  id: string;
  name: string;
  stateRegion: string | null;
  country: string | null;
};

export type AdminGeographicOverview = {
  metros: AdminMetroRow[];
  unresolved: AdminUnresolvedLocation[];
  recent: { slug: string; name: string; stateRegion: string | null; createdAt: string }[];
  issues: AdminGeographyIssue[];
  generatedAt: string;
};

/** One admin-only RPC: the dashboard never reads protected tables directly. */
export async function fetchGeographicOverview(): Promise<AdminGeographicOverview> {
  const { data, error } = await supabase.rpc("admin_geographic_overview");
  if (error) throw new Error(`Failed to load geography: ${error.message}`);
  return data as AdminGeographicOverview;
}

export type GeographicCorrection =
  | { operation: "merge"; from: string; to: string; reason: string; dryRun: boolean }
  | { operation: "rename"; from: string; to: string; reason: string; dryRun: boolean };

export type CorrectionPreview = {
  dry_run: boolean;
  from: string;
  to?: string;
  places?: unknown;
  references: Record<string, number>;
};

/** Preview (dry run) or apply one correction through the 437 RPCs. */
export async function runGeographicCorrection(correction: GeographicCorrection): Promise<CorrectionPreview> {
  const rpc = correction.operation === "merge" ? "admin_metro_merge" : "admin_metro_rename";
  const { data, error } = await supabase.rpc(rpc, {
    p_from: correction.from,
    p_to: correction.to,
    p_reason: correction.reason,
    p_dry_run: correction.dryRun,
  });
  if (error) throw new Error(error.message);
  return data as CorrectionPreview;
}
