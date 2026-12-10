import { supabase } from "../../../lib/supabase";
import { InstructorSaveError, type SavedInstructor, type SavedOpportunity } from "../model";

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    if (error.code === "42501" || error.code === "P0002") {
      throw new InstructorSaveError(error.message);
    }
    throw new Error(error.message);
  }
  return data as T;
}

export function saveInstructor(instructorId: string): Promise<void> {
  return call<void>("save_instructor", { p_instructor_id: instructorId });
}

export function unsaveInstructor(instructorId: string): Promise<void> {
  return call<void>("unsave_instructor", { p_instructor_id: instructorId });
}

export function listSavedInstructors(limit = 24, offset = 0): Promise<SavedInstructor[]> {
  return call<SavedInstructor[]>("list_saved_instructors", { p_limit: limit, p_offset: offset });
}

export function fetchSavedOpportunities(
  limit = 24,
  offset = 0
): Promise<SavedOpportunity[]> {
  return call<SavedOpportunity[]>("saved_instructor_opportunities", {
    p_limit: limit,
    p_offset: offset,
  });
}
