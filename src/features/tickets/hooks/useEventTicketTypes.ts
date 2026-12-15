import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createEventTicketType,
  fetchEventTicketTypes,
  setEventTicketTypeActive,
  updateEventTicketType,
} from "../api/ticketTypesRepo";
import type { EventTicketTypeInput } from "../model/ticketTypes";

export function useEventTicketTypes(eventId: string | undefined) {
  const queryClient = useQueryClient();
  const queryKey = ["event-ticket-types", eventId];
  const query = useQuery({
    queryKey,
    queryFn: () => fetchEventTicketTypes(eventId!),
    enabled: !!eventId,
  });

  const createMutation = useMutation({
    mutationFn: (input: EventTicketTypeInput) => createEventTicketType(eventId!, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ ticketTypeId, input }: { ticketTypeId: string; input: EventTicketTypeInput }) =>
      updateEventTicketType(ticketTypeId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const activeMutation = useMutation({
    mutationFn: ({ ticketTypeId, isActive }: { ticketTypeId: string; isActive: boolean }) =>
      setEventTicketTypeActive(ticketTypeId, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    ticketTypes: query.data ?? [],
    isLoading: query.isPending,
    error: query.error?.message ?? null,
    refetch: query.refetch,
    createTicketType: createMutation.mutateAsync,
    updateTicketType: updateMutation.mutateAsync,
    setTicketTypeActive: activeMutation.mutateAsync,
    isSaving:
      createMutation.isPending || updateMutation.isPending || activeMutation.isPending,
  };
}
