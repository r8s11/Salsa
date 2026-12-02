import { supabase } from "../../../lib/supabase";

export type ContentReport = {
  id: string;
  target_kind: "dj" | "comment";
  target_id: string;
  target_name: string | null;
  target_slug: string | null;
  comment_body: string | null;
  reason: string;
  note: string | null;
  created_at: string;
};

export async function fetchContentReports(): Promise<ContentReport[]> {
  const { data, error } = await supabase.rpc("admin_content_reports");
  if (error) throw new Error(error.message);
  return (data as ContentReport[] | null) ?? [];
}

export async function resolveContentReport(id: string, action: "hide" | "dismiss"): Promise<void> {
  const { error } = await supabase.rpc("admin_resolve_content_report", { p_report_id: id, p_action: action });
  if (error) throw new Error(error.message);
}
