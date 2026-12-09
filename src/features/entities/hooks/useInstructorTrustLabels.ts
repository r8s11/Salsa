import { useQuery } from "@tanstack/react-query";
import { fetchInstructorTrustLabels } from "../api/entitiesRepo";

const INSTRUCTOR_TRUST_KEY = "instructor-trust-labels";

/** Labels for one profile or a page of directory cards; nothing is read without a slug. */
export function useInstructorTrustLabels(slugs: string[]) {
  const wanted = [...new Set(slugs.filter(Boolean))].sort();
  return useQuery({
    queryKey: [INSTRUCTOR_TRUST_KEY, wanted],
    queryFn: () => fetchInstructorTrustLabels(wanted),
    enabled: wanted.length > 0,
  });
}
