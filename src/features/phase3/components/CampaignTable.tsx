import type { CampaignChannel, CampaignStatus } from "./CampaignList";
import type { CampaignSummary } from "./CampaignList";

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

export interface CampaignTableProps {
  onOpen: ((campaign: CampaignSummary) => void) | undefined;
  canManage: boolean;
  onDuplicate: ((campaign: CampaignSummary) => void) | undefined;
  onArchive: ((campaign: CampaignSummary) => void) | undefined;
  onDelete: ((campaign: CampaignSummary) => void) | undefined;
  campaigns: CampaignSummary[];
}

export function CampaignTable({
  onOpen,
  canManage,
  onDuplicate,
  onArchive,
  onDelete,
  campaigns,
}: CampaignTableProps) {
  return (
    <table>
      <caption>
        Campaigns, with the state the parent supplied for each. Nothing here shows send or delivery
        results.
      </caption>
      <thead>
        <tr>
          <th scope="col">Campaign</th>
          <th scope="col">Channel</th>
          <th scope="col">Status</th>
          <th scope="col">Audience</th>
          <th scope="col">Scheduled</th>
          <th scope="col">Updated</th>
          {(onOpen || (canManage && (onDuplicate || onArchive || onDelete))) && (
            <th scope="col">Actions</th>
          )}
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
                  <button type="button" onClick={() => onOpen(campaign)}>
                    Open {campaign.name}
                  </button>
                )}
                {canManage && onDuplicate && (
                  <button type="button" onClick={() => onDuplicate(campaign)}>
                    Duplicate {campaign.name}
                  </button>
                )}
                {canManage && onArchive && (
                  <button type="button" onClick={() => onArchive(campaign)}>
                    Archive {campaign.name}
                  </button>
                )}
                {canManage && onDelete && (
                  <button type="button" onClick={() => onDelete(campaign)}>
                    Delete {campaign.name}
                  </button>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
