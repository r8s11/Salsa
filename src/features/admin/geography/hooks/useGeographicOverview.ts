import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchGeographicOverview,
  runGeographicCorrection,
  type AdminGeographicOverview,
  type CorrectionPreview,
  type GeographicCorrection,
} from "../api/geographyRepo";

export const GEOGRAPHIC_OVERVIEW_KEY = ["admin", "geography", "overview"] as const;

export function useGeographicOverview() {
  const query = useQuery<AdminGeographicOverview>({
    queryKey: GEOGRAPHIC_OVERVIEW_KEY,
    queryFn: fetchGeographicOverview,
  });
  return {
    overview: query.data ?? null,
    loading: query.isPending,
    error: query.error?.message ?? null,
    refetch: query.refetch,
  };
}

export function useGeographicCorrection() {
  const queryClient = useQueryClient();
  return useMutation<CorrectionPreview, Error, GeographicCorrection>({
    mutationFn: runGeographicCorrection,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GEOGRAPHIC_OVERVIEW_KEY }),
  });
}
