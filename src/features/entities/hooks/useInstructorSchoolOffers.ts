import { useQuery } from "@tanstack/react-query";
import { fetchInstructorSchoolOffers } from "../api/entitiesRepo";

const INSTRUCTOR_SCHOOL_OFFERS_KEY = "instructor-school-offers";

/** Classes and private lessons a school owns and has assigned to this instructor. */
export function useInstructorSchoolOffers(slug: string) {
  return useQuery({
    queryKey: [INSTRUCTOR_SCHOOL_OFFERS_KEY, slug],
    queryFn: () => fetchInstructorSchoolOffers(slug),
    enabled: Boolean(slug),
  });
}
