import { supabase } from "../../../lib/supabase";
import type { SavedInstructor } from "../model";
import { InstructorSaveError } from "../model";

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
