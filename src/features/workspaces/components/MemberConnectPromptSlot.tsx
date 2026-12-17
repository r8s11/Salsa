import { useState } from "react";
import MemberConnectPrompt from "./MemberConnectPrompt";
import type { MemberConnectionKind } from "../model";

/**
 * The connect prompt for one listing, dismissed for the visit only. Nothing
 * is remembered: after "Not now" the same toggle stays in Mi Salsa, and the
 * prompt returns on the next visit instead of pretending a choice was made.
 */
export default function MemberConnectPromptSlot({
  kind,
  id,
  name,
  role,
}: {
  kind: MemberConnectionKind;
  id: string;
  name: string;
  role: string;
}) {
  const [dismissed, setDismissed] = useState(false);
  // Connection is the managing member's own call: editors see the team state, not a prompt.
  if (dismissed || (role !== "owner" && role !== "manager" && role !== "admin")) return null;
  return <MemberConnectPrompt kind={kind} id={id} name={name} onDismiss={() => setDismissed(true)} />;
}
