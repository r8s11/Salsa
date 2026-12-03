import { supabase } from "../../../lib/supabase";

export type ReportReason = "spam" | "harassment" | "inappropriate" | "other";

export async function submitContentReport(kind: "dj" | "comment", id: string, reason: ReportReason, note: string): Promise<void> {
  const { error } = await supabase.rpc("submit_content_report", { p_target_kind: kind, p_target_id: id, p_reason: reason, p_note: note.trim() || null });
  if (error) throw new Error(error.message);
}
