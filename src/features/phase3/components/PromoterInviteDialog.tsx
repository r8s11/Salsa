export interface PromoterInviteDialogProps { open: boolean; onClose: () => void; onConfirm: () => void; email: string; onEmailChange: (v: string) => void; loading?: boolean; error?: string | null; }
export function PromoterInviteDialog({ open = false, onClose = () => {}, onConfirm = () => {}, email = "", onEmailChange = () => {}, loading = false, error = null }: Partial<PromoterInviteDialogProps> = {}) {
  if (!open) return null;
  return <div role="dialog" aria-modal="true"><h2>Invite promoter</h2><input value={email} onChange={(e)=>onEmailChange(e.target.value)} /><button onClick={onClose}>Cancel</button><button disabled={loading} onClick={onConfirm}>{loading?"Sending…":"Send"}</button>{error && <p role="alert">{error}</p>}</div>;
}
export default PromoterInviteDialog;
