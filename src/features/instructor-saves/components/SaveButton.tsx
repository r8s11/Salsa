import { useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import IconButton from "../../../components/ui/IconButton";
import { useSaveInstructor } from "../hooks/useSaveInstructor";

/** Save or unsave one instructor for the signed-in account. Idempotent save. */
export function SaveButton({ instructorId, label }: { instructorId: string; label?: string }) {
  const { save, unsave } = useSaveInstructor();
  const [saved, setSaved] = useState(false);
  const pending = save.isPending || unsave.isPending;

  const onSave = async () => {
    if (pending) return;
    if (saved) {
      await unsave.mutateAsync(instructorId);
      setSaved(false);
    } else {
      await save.mutateAsync(instructorId);
      setSaved(true);
    }
  };

  return (
    <IconButton
      type="button"
      variant="ghost"
      onClick={onSave}
      disabled={pending || save.isError || unsave.isError}
      aria-label={label ?? saved ? "Unsave instructor" : "Save instructor"}
      aria-pressed={saved}
      title={saved ? "Saved" : "Save"}
    >
      {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
    </IconButton>
  );
}
