import type { ReactNode } from "react";

export type CampaignChannel = "email" | "sms" | "mixed";
export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "sending"
  | "sent"
  | "paused"
  | "failed"
  | "archived";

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
  campaigns: CampaignSummary[];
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

const CHANNEL_LABEL: Record<CampaignChannel, string> = {
  email: "Email",
  sms: "SMS",
  mixed: "Email + SMS",
};

const STATUS_LABEL: Record<CampaignStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  sending: "Sending",
  sent: "Sent",
  paused: "Paused",
  failed: "Failed",
  archived: "Archived",
};

export function CampaignList({
  campaigns,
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
  if (restricted) return <p role="status">{restrictedMessage ?? "You do not have access to campaigns."}</p>;
  if (loading) return <p role="status">Loading campaigns…</p>;
  if (error) return <p role="alert">{error}</p>;

  return (
    <section aria-label="Campaigns">
      {toolbar}
      {campaigns.length === 0 ? (
        <p>{emptyMessage}</p>
      ) : (
        <table>
          <caption>Campaigns, with the state the parent supplied for each. Nothing here shows send or delivery results.</caption>
          <thead>
            <tr>
              <th scope="col">Campaign</th>
              <th scope="col">Channel</th>
              <th scope="col">Status</th>
              <th scope="col">Audience</th>
              <th scope="col">Scheduled</th>
              <th scope="col">Updated</th>
              {(onOpen || (canManage && (onDuplicate || onArchive || onDelete))) && <th scope="col">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {campaigns.map((campaign) => (
              <tr key={campaign.id} data-status={campaign.status} data-channel={campaign.channel}>
                <th scope="row">{campaign.name}</th>
                <td>{CHANNEL_LABEL[campaign.channel]}</td>
                <td>{STATUS_LABEL[campaign.status]}</td>
                <td>{campaign.audience?.trim() ? campaign.audience : "Not set"}</td>
                <td>{campaign.scheduledAt?.trim() ? campaign.scheduledAt : "Not scheduled"}</td>
                <td>{campaign.updatedAt?.trim() ? campaign.updatedAt : "Not set"}</td>
                {(onOpen || (canManage && (onDuplicate || onArchive || onDelete))) && (
                  <td>
                    {onOpen && (
                      <button type="button" onClick={() => onOpen(campaign)}>Open {campaign.name}</button>
                    )}
                    {canManage && onDuplicate && (
                      <button type="button" onClick={() => onDuplicate(campaign)}>Duplicate {campaign.name}</button>
                    )}
                    {canManage && onArchive && (
                      <button type="button" onClick={() => onArchive(campaign)}>Archive {campaign.name}</button>
                    )}
                    {canManage && onDelete && (
                      <button type="button" onClick={() => onDelete(campaign)}>Delete {campaign.name}</button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default CampaignList;
