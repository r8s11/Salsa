import { useQuery } from "@tanstack/react-query";
import { fetchInstructorTeaching } from "../api/entitiesRepo";

export const INSTRUCTOR_TEACHING_KEY = "public-instructor-teaching";

export function useInstructorTeaching(slug: string) {
  return useQuery({
    queryKey: [INSTRUCTOR_TEACHING_KEY, slug],
    queryFn: () => fetchInstructorTeaching(slug),
    enabled: Boolean(slug),
  });
}
