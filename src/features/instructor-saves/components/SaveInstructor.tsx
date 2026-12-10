import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../../contexts/useAuth";
import { SaveButton } from "./SaveButton";

/** Save control: signed-out visitors get a sign-in prompt that returns here. */
export function SaveInstructor({ instructorId, label }: { instructorId: string; label?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) {
    return (
      <button
        type="button"
        onClick={() => {
          navigate(`/signin?from=${encodeURIComponent(location.pathname)}`);
        }}
        aria-label={label ?? "Save instructor"}
      >
        {label ?? "Save"}
      </button>
    );
  }

  return <SaveButton instructorId={instructorId} label={label} />;
}
