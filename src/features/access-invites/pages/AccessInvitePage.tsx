import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../contexts/useAuth";
import { setAuthReturnDestination } from "../../../lib/authReturnDestination";
import { supabase } from "../../../lib/supabase";
import { Desk, DeskSkeleton } from "../../../components/desk/Desk";
import Button from "../../../components/ui/Button";
import { MEMBER_ROLE_LABELS } from "../../workspaces/model";
import { membershipPath, membershipPublicPath } from "../../workspaces/membership";
import "./AccessInvitePage.css";
import { ACCESS_INVITE_KEY, type InvitePreview } from "../model";


/**
 * `/access/:token`: what a DM invite link opens.
 *
 * Opening only records that the link was fetched (a message preview counts),
 * never burns it. The person redeems explicitly, signs in or creates an
 * account if needed, and the redeem call grants the membership.
 */
export default function AccessInvitePage() {
  const { token = "" } = useParams<{ token: string }>();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const path = `/access/${token}`;

  const preview = useQuery({
    queryKey: [ACCESS_INVITE_KEY, token],
    queryFn: async (): Promise<InvitePreview> => {
      const { data, error } = await supabase.rpc("public_entity_access_invite", { p_token: token });
      if (error) throw new Error(error.message);
      return (data as InvitePreview | null) ?? { state: "invalid" };
    },
    enabled: token.length > 0,
    staleTime: Infinity,
    retry: false,
  });

  const { refetch } = preview;
  // Coming back from sign-in or email confirmation lands here again.
  useEffect(() => {
    if (user) void refetch();
  }, [user, refetch]);

  const goToAuth = (mode: "signin" | "signup") => {
    setAuthReturnDestination(path);
    navigate("/signin", { state: { from: path, mode } });
  };

  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const redeem = async () => {
    setRedeeming(true);
    setRedeemError(null);
    const { data, error } = await supabase.rpc("redeem_entity_access_invite", { p_token: token });
    setRedeeming(false);
    if (error) {
      setRedeemError(error.message);
      return;
    }
    const result = data as { kind: InvitePreview["kind"]; id: string };
    navigate(membershipPath(result.kind!, result.id), { replace: true });
  };

  const data = preview.data;
  const entityLink = data?.kind && data.slug ? membershipPublicPath(data.kind, data.slug) : null;

  return (
    <main className="access-invite">
      <Desk>
        <div className="ws access-invite__shell">
          {preview.isPending || loading ? (
            <DeskSkeleton rows={4} />
          ) : preview.isError ? (
            <>
              <h1 className="ws-masthead__name">This invite couldn’t be checked</h1>
              <p className="access-invite__copy">Check your connection and open the link again.</p>
              <Button onClick={() => void preview.refetch()}>Try again</Button>
            </>
          ) : data?.state === "valid" ? (
            <>
              {data.image_url && <img className="access-invite__image" src={data.image_url} alt="" />}
              <p className="ws-masthead__kicker">Salsa Segura invite</p>
              <h1 className="ws-masthead__name">{data.name}</h1>
              <p className="access-invite__copy">
                The Salsa Segura team invited you to help run this listing
                {data.city ? ` in ${data.city}` : ""}.
              </p>
              <p className="access-invite__promise">
                {data.role_promise === "owner"
                  ? "You’ll join as owner. You can add teammates later."
                  : `This listing already has an owner. You’ll join as ${MEMBER_ROLE_LABELS.editor.toLowerCase()}. They can promote you later.`}
              </p>
              {!user ? (
                <div className="access-invite__actions">
                  <Button onClick={() => goToAuth("signin")}>Sign in and redeem</Button>
                  <Button variant="secondary" onClick={() => goToAuth("signup")}>
                    Create an account
                  </Button>
                </div>
              ) : (
                <div className="access-invite__actions">
                  <Button loading={redeeming} onClick={() => void redeem()}>
                    Redeem invite as {user.email}
                  </Button>
                  {redeemError && <p className="access-invite__error" role="alert">{redeemError}</p>}
                </div>
              )}
              {entityLink && (
                <p className="access-invite__foot">
                  <Link to={entityLink}>See the public listing</Link>
                </p>
              )}
            </>
          ) : (
            <>
              <h1 className="ws-masthead__name">
                {data?.state === "redeemed"
                  ? "This invite was already used"
                  : data?.state === "revoked"
                    ? "This link is no longer active"
                    : data?.state === "unavailable"
                      ? "This listing is no longer available"
                      : "This invite link is not valid"}
              </h1>
              <p className="access-invite__copy">
                {data?.state === "redeemed"
                  ? "Open your workspace to continue, or sign in with the account that redeemed it."
                  : data?.state === "revoked"
                    ? "Ask the team for a new link."
                    : data?.state === "unavailable"
                      ? "There is nothing to manage here any more."
                      : "Check the link, or ask the team for a new one."}
              </p>
              {entityLink && <Link to={entityLink}>See the public listing</Link>}
              <p className="access-invite__foot">
                <Link to="/host">Go to your workspace</Link>
              </p>
            </>
          )}
        </div>
      </Desk>
    </main>
  );
}
