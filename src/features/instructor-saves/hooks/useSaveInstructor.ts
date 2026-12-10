import { useMutation, useQueryClient } from "@tanstack/react-query";
import { saveInstructor, unsaveInstructor } from "../api/instructorSavesRepo";

export function useSaveInstructor() {
  const qc = useQueryClient();

  const save = useMutation({
    mutationFn: saveInstructor,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["saved-instructors"] });
    },
  });

  const unsave = useMutation({
    mutationFn: unsaveInstructor,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["saved-instructors"] });
    },
  });

  return { save, unsave };
}
