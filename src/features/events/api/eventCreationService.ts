import { supabase } from "../../../lib/supabase";
import { UncertainWriteError, isUncertainFailure } from "./uncertainWrite";

type RpcError = { message: string; code?: string };

type RpcResponse = {
  data: unknown;
  error: RpcError | null;
  status?: number;
};

export type EventCreationRequest =
  | {
      channel: "admin-composer";
      payload: object;
      publish: boolean | null;
      requestId?: string;
    }
  | {
      channel: "admin-desk";
      payload: object;
      submitter: { id: string; email: string | null };
      publish?: boolean;
      requestId?: string;
    }
  | {
      channel: "organizer";
      organizerId: string;
      payload: object;
      publish: boolean;
      requestId?: string;
      mapError?: (error: RpcError) => Error;
    }
  | {
      channel: "member";
      payload: Record<string, unknown>;
      requestId: string;
    };

function errorFor(response: RpcResponse, mapError?: (error: RpcError) => Error): Error {
  const error = response.error!;
  if (isUncertainFailure(response.status ?? 0, error)) return new UncertainWriteError();
  return mapError ? mapError(error) : new Error(error.message);
}

/**
 * Single client-side creation pathway for every event writer.
 *
 * It deliberately does not merge the moderation channels into one SQL writer:
 * each channel calls its existing authorized RPC (admin composer, admin desk
 * with request-id retries, organizer draft/publish, signed-in member publish).
 * Validation, authorization, audit and moderation stay server-owned.
 */
export async function createEventRecord(request: EventCreationRequest): Promise<string> {
  if (request.channel === "admin-composer") {
    const requestId = request.requestId ?? crypto.randomUUID();
    const { data, error, status } = await supabase.rpc("save_event_with_entities", {
      p_request_id: requestId,
      p_event_id: null,
      p_payload: request.payload,
      p_publish: request.publish,
    });
    if (error) throw errorFor({ data, error, status });
    if (!data) throw new UncertainWriteError();
    return data as string;
  }

  if (request.channel === "admin-desk") {
    const requestId = request.requestId ?? crypto.randomUUID();
    const { data, error, status } = await supabase.rpc("save_event_with_entities", {
      p_request_id: requestId,
      p_event_id: null,
      p_payload: {
        ...request.payload,
        submitter_id: request.submitter.id,
        submitter_email: request.submitter.email,
      },
      p_publish: request.publish ?? true,
    });
    if (error) throw errorFor({ data, error, status });
    if (!data) throw new UncertainWriteError();
    return data as string;
  }

  if (request.channel === "organizer") {
    const requestId = request.requestId ?? crypto.randomUUID();
    const { data, error, status } = await supabase.rpc("organizer_create_event", {
      p_request_id: requestId,
      p_organizer_id: request.organizerId,
      p_payload: request.payload,
      p_publish: request.publish,
    });
    if (error) throw errorFor({ data, error, status }, request.mapError);
    if (!data) throw new UncertainWriteError();
    return data as string;
  }

  const { data, error } = await supabase.rpc("member_publish_event", {
    p_request_id: request.requestId,
    p_payload: request.payload,
  });
  if (error) throw new Error(error.message);
  return data as string;
}
