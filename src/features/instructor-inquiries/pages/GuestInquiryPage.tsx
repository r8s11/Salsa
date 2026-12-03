import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { cancelInquiry, readInquiry, replyToInquiry, signOutOfInquiry } from "../api/inquiryApi";
import { clearSessionToken, readSessionToken } from "../api/guestSession";
import { InquiryConversation, InquiryUnavailable } from "../components/InquiryConversation";
import type { InquiryAdapter } from "../hooks/useInquiryConversation";
import { ReplacementForm } from "./GuestInquiryAccessPage";
import "../components/inquiries.css";
import "./GuestInquiryAccessPage.css";

function GuestUnavailable() {
  return (
    <InquiryUnavailable>
      <div className="inquiry-access">
        <div className="inquiry-access__card">
          <ReplacementForm />
        </div>
      </div>
    </InquiryUnavailable>
  );
}

/**
 * A guest's conversation, read with the session the private link was
 * exchanged for. The session lives in this tab only and never appears in the
 * address or the page.
 */
export default function GuestInquiryPage() {
  const { inquiryId = "" } = useParams();
  const navigate = useNavigate();
  const [token] = useState(() => readSessionToken(inquiryId));
  const [signingOut, setSigningOut] = useState(false);

  useDocumentMeta({
    title: "Your inquiry · Salsa Segura",
    description: "A private conversation with an instructor.",
    robots: "noindex, nofollow",
  });

  if (!token) {
    return (
      <div className="inq-page">
        <GuestUnavailable />
      </div>
    );
  }

  const adapter: InquiryAdapter = {
    side: "requester",
    key: ["guest-inquiry", inquiryId],
    read: () => readInquiry(inquiryId, token),
    reply: (body, clientKey) => replyToInquiry(inquiryId, token, body, clientKey),
    cancel: () => cancelInquiry(inquiryId, token),
  };

  async function signOut() {
    setSigningOut(true);
    try {
      await signOutOfInquiry(inquiryId, token!);
    } catch {
      // Leaving still forgets the session in this tab.
    }
    clearSessionToken(inquiryId);
    navigate("/", { replace: true });
  }

  return (
    <div className="inq-page">
      <InquiryConversation adapter={adapter} unavailable={<GuestUnavailable />} />
      <div className="inq-actions">
        <Button variant="ghost" loading={signingOut} loadingLabel="Signing out…" onClick={() => void signOut()}>
          Sign out of this inquiry
        </Button>
        <span className="inq-hint">You can open it again with a new link from your email.</span>
      </div>
    </div>
  );
}
