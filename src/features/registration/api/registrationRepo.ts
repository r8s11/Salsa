import { supabase } from "../../../lib/supabase";
import { fetchApprovedEventById } from "../../events/api/eventsRepo";
import type { DatabaseEvent } from "../../events/model/types";

export type RegistrationQuestion = {
  id: string;
  label: string;
  help_text: string | null;
  question_type: "short_text" | "long_text" | "boolean";
  required: boolean;
};

export type RegistrationForm = {
  event_id: string;
  title: string;
  slug: string | null;
  event_date: string;
  event_time: string | null;
  location: string | null;
  city: string;
  price_type: string | null;
  sold_out: boolean;
  ticket_types: TicketTypeAvailability[];
  questions: RegistrationQuestion[];
};

export type RegistrationInput = {
  name: string;
  email: string;
  answers: Record<string, string>;
  ticketTypeId?: string | null;
};

export type RegistrationResult =
  | { status: "confirmed"; registration_id: string }
  | { status: "duplicate" }
  | { status: "sold_out" };

export type TicketTypeAvailability = {
  id: string; name: string; quantity_limit: number | null;
  taken: number; available: number | null; sold_out: boolean;
};

export class RegistrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RegistrationError";
  }
}

/** The readable reason behind a database error, without the raw provider text. */
function failure(error: { code?: string; message?: string }): RegistrationError {
  const known: Record<string, string> = {
    "42501": "This registration change is unavailable.",
    "23505": "You are already registered for this event.",
  };
  const message = (error.message ?? "").trim();
  // Validation messages are written for the attendee; keep them.
  if (error.code === "22023" && message) return new RegistrationError(message);
  return new RegistrationError(known[error.code ?? ""] ?? "We couldn’t save your registration. Please try again.");
}

export async function getRegistrationForm(eventId: string): Promise<{ event: DatabaseEvent; form: RegistrationForm } | null> {
  const [event, { data, error }] = await Promise.all([
    fetchApprovedEventById(eventId),
    supabase.rpc("event_registration_form", { p_event_id: eventId }),
  ]);
  if (error) throw failure(error);
  if (!event || !data) return null;
  return { event, form: data as RegistrationForm };
}

export async function registerForEvent(eventId: string, input: RegistrationInput): Promise<RegistrationResult> {
  const { data, error } = await supabase.rpc("event_registration_register", {
    p_event_id: eventId,
    p_name: input.name,
    p_email: input.email,
    p_answers: input.answers,
    p_ticket_type_id: input.ticketTypeId ?? null,
  });
  if (error) throw failure(error);
  return data as RegistrationResult;
}

export async function cancelRegistration(registrationId: string, token: string | null): Promise<boolean> {
  const { data, error } = await supabase.rpc("event_registration_cancel", {
    p_registration_id: registrationId,
    p_token: token,
  });
  if (error) throw failure(error);
  return data === true;
}

export async function setRegistrationOpen(eventId: string, open: boolean): Promise<void> {
  const { error } = await supabase.rpc("event_registration_settings", { p_event_id: eventId, p_open: open });
  if (error) throw failure(error);
}
