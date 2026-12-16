import { useCallback, useState } from "react";
import type { EntityForm } from "../model";

/** One entity waiting in the create queue, with the values and image file it will be saved from. */
export interface StagedEntity {
  id: string;
  form: EntityForm;
  /** The name as typed when staged, so the card reads right even if the form is later cleared. */
  name: string;
  /** The staged image file, uploaded only when the queue is confirmed. */
  file: File | null;
}

/**
 * "Add another" as a real queue: entities are staged as cards without saving,
 * then created together from one confirmation. Lives in the page so the queue
 * survives form resets and each save can be reported per card.
 */
export function useEntityDraftQueue() {
  const [staged, setStaged] = useState<StagedEntity[]>([]);
  const stage = useCallback((form: EntityForm, file: File | null) => {
    setStaged((current) => [...current, { id: crypto.randomUUID(), form, name: form.name.trim(), file }]);
  }, []);
  const remove = useCallback((id: string) => setStaged((current) => current.filter((item) => item.id !== id)), []);
  const clear = useCallback(() => setStaged([]), []);
  return { staged, stage, remove, clear };
}
