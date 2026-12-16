import type { ReactNode } from "react";
import { CampaignTable } from "./CampaignTable";

export type CampaignChannel = "email" | "sms" | "mixed";
export type CampaignStatus =
  "draft" | "scheduled" | "sending" | "sent" | "paused" | "failed" | "archived";

/** One campaign row as supplied by the parent. Times are the parent's
 *  formatted/display strings; the component never computes send state. */
export interface CampaignSummary {
  id: string;
  name: string;
  channel: CampaignChannel;
  status: CampaignStatus;
  /** Audience label supplied by the parent, e.g. "Wheelhouse regulars". */
  audience?: string;
  /** Parent-formatted scheduled time; omitted for unscheduled campaigns. */
  scheduledAt?: string;
  /** Parent-formatted last-updated time. */
  updatedAt?: string;
}

export interface CampaignListProps {
  campaigns?: CampaignSummary[];
  /** Search/filter/sort controls supplied by the parent, rendered above the list. */
  toolbar?: ReactNode;
  /** Shown when the parent permits opening a campaign. */
  onOpen?: (campaign: CampaignSummary) => void;
  /** Action slots are rendered only when their callback is supplied **and**
   *  `canManage` is true — the parent owns the permission decision. */
  canManage?: boolean;
  onDuplicate?: (campaign: CampaignSummary) => void;
  onArchive?: (campaign: CampaignSummary) => void;
  onDelete?: (campaign: CampaignSummary) => void;
  loading?: boolean;
  error?: string | null;
  restricted?: boolean;
  restrictedMessage?: string;
  emptyMessage?: string;
}

export function CampaignList({
  campaigns = [],
  toolbar,
  onOpen,
  canManage = false,
  onDuplicate,
  onArchive,
  onDelete,
  loading = false,
  error = null,
  restricted = false,
  restrictedMessage,
  emptyMessage = "No campaigns yet.",
}: CampaignListProps) {
  if (restricted)
    return <p role="status">{restrictedMessage ?? "You do not have access to campaigns."}</p>;
  if (loading) return <p role="status">Loading campaigns…</p>;
  if (error) return <p role="alert">{error}</p>;

  return (
    <section aria-label="Campaigns">
      {toolbar}
      {campaigns.length === 0 ? (
        <p>{emptyMessage}</p>
      ) : (
        <CampaignTable
          onOpen={onOpen}
          canManage={canManage}
          onDuplicate={onDuplicate}
          onArchive={onArchive}
          onDelete={onDelete}
          campaigns={campaigns}
        />
      )}
    </section>
  );
}

export default CampaignList;
