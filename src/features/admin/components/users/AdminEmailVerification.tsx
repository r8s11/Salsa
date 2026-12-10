export default function AdminEmailVerification({ email, verified }: { email: string; verified: boolean }) {
  return <>{email}{" "}<span className="admin-chip">{verified ? "Verified" : "Unverified"}</span></>;
}
