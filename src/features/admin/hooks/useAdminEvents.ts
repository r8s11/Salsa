import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchAllEvents,
  setEventStatus,
  updateEvent,
  setEventFeatured,
  deleteEvent,
  createEventAsAdmin,
  duplicateEvent,
  AdminEventPayload,
} from "../../events/api/eventsRepo";
import type { DatabaseEvent } from "../../events/model/types";
import { useAuth } from "../../../contexts/useAuth";

export function useAdminEvents() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ["events", "all"],
    queryFn: fetchAllEvents,
  });

  const changeStatusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      reason,
    }: {
      id: string;
      status: DatabaseEvent["status"];
      reason?: string;
    }) =>
      // Only Cancel carries a reason forward; every other transition clears
      // it so a later republish doesn't keep a stale cancellation_reason.
      setEventStatus(id, status, {
        cancellation_reason: status === "cancelled" ? (reason ?? null) : null,
      }),
    // Returned so the mutation stays pending until the list reflects the new
    // status; callers that move focus after a decision rely on that.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });

  /** Kept across retries so a resubmit after a lost response cannot create a second event. */
  const createRequestId = useRef<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string | null; payload: AdminEventPayload }) => {
      if (id === null) {
        createRequestId.current ??= crypto.randomUUID();
        await createEventAsAdmin(
          payload,
          { id: user!.id, email: user!.email ?? null },
          true,
          createRequestId.current
        );
        createRequestId.current = null;
      } else await updateEvent(id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteEvent(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: ({
      source,
      input,
      onTaxonomyFailure,
    }: {
      source: DatabaseEvent;
      input: { date: string; time: string; publish: boolean };
      onTaxonomyFailure?: (message: string) => void;
    }) =>
      duplicateEvent(
        source,
        input,
        { id: user!.id, email: user!.email ?? null },
        onTaxonomyFailure
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  // The homepage reads the same ["events", …] cache family, so one
  // invalidation refreshes the admin list and the public spotlight.
  const featureMutation = useMutation({
    mutationFn: ({ id, featured }: { id: string; featured: boolean }) =>
      setEventFeatured(id, featured),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });

  return {
    actorId: user?.id ?? null,
    events: query.data,
    isLoading: query.isPending,
    error: query.error ? query.error.message : null,
    refetch: query.refetch,

    changeStatus: changeStatusMutation.mutate,
    changeStatusAsync: changeStatusMutation.mutateAsync,
    // Gated on isPending: true only while THIS mutation call is in flight.
    changingStatusId: changeStatusMutation.isPending
      ? (changeStatusMutation.variables?.id ?? null)
      : null,
    // Gated on isError instead: mutation.variables persists after the
    // mutation settles (until the next mutate() call), so this stays
    // truthy for the failing card even after isPending flips back to
    // false — unlike changingStatusId, which must NOT still point at the
    // failed card once it's no longer "in flight".
    changeStatusErrorId: changeStatusMutation.isError
      ? (changeStatusMutation.variables?.id ?? null)
      : null,
    changeStatusError: changeStatusMutation.error ? changeStatusMutation.error.message : null,

    save: saveMutation.mutate,
    saveAsync: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
    saveError: saveMutation.error ? saveMutation.error.message : null,

    remove: removeMutation.mutate,
    removingId: removeMutation.isPending ? (removeMutation.variables ?? null) : null,
    removeErrorId: removeMutation.isError ? (removeMutation.variables ?? null) : null,
    removeError: removeMutation.error ? removeMutation.error.message : null,

    duplicate: duplicateMutation.mutate,
    isDuplicating: duplicateMutation.isPending,
    duplicateError: duplicateMutation.error ? duplicateMutation.error.message : null,

    setFeatured: featureMutation.mutate,
    featuringId: featureMutation.isPending ? (featureMutation.variables?.id ?? null) : null,
    featureErrorId: featureMutation.isError ? (featureMutation.variables?.id ?? null) : null,
    featureError: featureMutation.error ? featureMutation.error.message : null,
  };
}
