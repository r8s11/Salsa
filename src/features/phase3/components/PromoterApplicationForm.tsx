export interface PromoterApplicationFormProps { name: string; email: string; onNameChange: (v: string) => void; onEmailChange: (v: string) => void; onSubmit: () => void; loading?: boolean; error?: string | null; }
export function PromoterApplicationForm({ name = "", email = "", onNameChange = () => {}, onEmailChange = () => {}, onSubmit = () => {}, loading = false, error = null }: Partial<PromoterApplicationFormProps> = {}) {
  return <form onSubmit={(e)=>{e.preventDefault(); onSubmit();}}><label>Name <input value={name} onChange={(e)=>onNameChange(e.target.value)} /></label><label>Email <input value={email} onChange={(e)=>onEmailChange(e.target.value)} /></label><button disabled={loading} type="submit">{loading?"Submitting…":"Apply"}</button>{error && <p role="alert">{error}</p>}</form>;
}
export default PromoterApplicationForm;
