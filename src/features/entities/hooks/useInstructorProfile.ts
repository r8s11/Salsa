import { useQuery } from "@tanstack/react-query";
import { fetchInstructorProfile } from "../api/entitiesRepo";

const INSTRUCTOR_PROFILE_KEY = "instructor-profile";

export function useInstructorProfile(slug: string, enabled = true) {
  return useQuery({
    queryKey: [INSTRUCTOR_PROFILE_KEY, slug],
    queryFn: () => fetchInstructorProfile(slug),
    enabled: Boolean(slug) && enabled,
  });
}
