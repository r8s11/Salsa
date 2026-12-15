import { useState } from "react";

export interface ReferralLinkPermissions {
  copy?: boolean;
  open?: boolean;
  edit?: boolean;
  disable?: boolean;
}

export interface ReferralLinkCardProps {
  url: string;
  promoterName?: string;
  campaignName?: string;
  eventName?: string;
  status?: string;
  createdAt?: string;
  expiresAt?: string;
  permissions?: ReferralLinkPermissions;
  onCopy?: () => Promise<boolean> | boolean;
  onEdit?: () => void;
  onDisable?: () => void;
  disabled?: boolean;
}

function shortDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export function ReferralLinkCard({
  url,
  promoterName,
  campaignName,
  eventName,
  status,
  createdAt,
  expiresAt,
  permissions = {},
  onCopy,
  onEdit,
  onDisable,
  disabled = false,
}: ReferralLinkCardProps) {
  const created = createdAt ? shortDate(createdAt) : null;
  const expires = expiresAt ? shortDate(expiresAt) : null;
  return (
    <article aria-label="Referral link" data-disabled={disabled}>
      <p style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}>{url}</p>
      <dl>
        {promoterName && (<><dt>Promoter</dt><dd>{promoterName}</dd></>)}
        {campaignName && (<><dt>Campaign</dt><dd>{campaignName}</dd></>)}
        {eventName && (<><dt>Event</dt><dd>{eventName}</dd></>)}
        {status && (<><dt>Status</dt><dd>{disabled ? "Disabled" : status}</dd></>)}
        {created && (<><dt>Created</dt><dd><time dateTime={createdAt}>{created}</time></dd></>)}
        {expires && (<><dt>Expires</dt><dd><time dateTime={expiresAt}>{expires}</time></dd></>)}
      </dl>
      <div>
        {permissions.open && !disabled && (
          <a href={url} target="_blank" rel="noreferrer noopener">
            Open
          </a>
        )}
        {permissions.copy && onCopy && (
          <CopyButton onCopy={onCopy} />
        )}
        {permissions.edit && onEdit && !disabled && (
          <button type="button" onClick={onEdit}>
            Edit
          </button>
        )}
        {permissions.disable && onDisable && !disabled && (
          <button type="button" onClick={onDisable}>
            Disable
          </button>
        )}
      </div>
    </article>
  );
}


function CopyButton({ onCopy }: { onCopy: () => Promise<boolean> | boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          setCopied(false);
          const ok = await onCopy();
          if (ok) setCopied(true);
        }}
      >
        Copy
      </button>
      {copied && <span role="status">Copied</span>}
    </>
  );
}
export default ReferralLinkCard;
