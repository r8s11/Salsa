import { supabase } from "../../../lib/supabase";
import type {
  EventTicketType,
  EventTicketTypeInput,
  TicketTypeVisibility,
} from "../model/ticketTypes";

interface TicketTypeRow {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  price_cents: number;
  currency: string;
  quantity_limit: number | null;
  min_per_order: number;
  max_per_order: number;
  sales_start_at: string | null;
  sales_end_at: string | null;
  visibility: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

function projectTicketType(row: TicketTypeRow): EventTicketType {
  return {
    id: row.id,
    eventId: row.event_id,
    name: row.name,
    description: row.description,
    priceCents: row.price_cents,
    currency: row.currency,
    quantityLimit: row.quantity_limit,
    minPerOrder: row.min_per_order,
    maxPerOrder: row.max_per_order,
    salesStartAt: row.sales_start_at,
    salesEndAt: row.sales_end_at,
    visibility: row.visibility as TicketTypeVisibility,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toPayload(input: EventTicketTypeInput): Record<string, unknown> {
  return {
    name: input.name.trim(),
    description: input.description?.trim() || null,
    price_cents: input.priceCents,
    currency: input.currency.trim().toUpperCase(),
    quantity_limit: input.quantityLimit,
    min_per_order: input.minPerOrder,
    max_per_order: input.maxPerOrder,
    sales_start_at: input.salesStartAt,
    sales_end_at: input.salesEndAt,
    visibility: input.visibility,
    is_active: input.isActive,
  };
}

export async function fetchEventTicketTypes(eventId: string): Promise<EventTicketType[]> {
  const { data, error } = await supabase.rpc("organizer_list_ticket_types", {
    p_event_id: eventId,
  });
  if (error) throw new Error(error.message);
  return ((data ?? []) as TicketTypeRow[]).map(projectTicketType);
}

export async function createEventTicketType(
  eventId: string,
  input: EventTicketTypeInput
): Promise<string> {
  const { data, error } = await supabase.rpc("organizer_create_ticket_type", {
    p_event_id: eventId,
    p_payload: toPayload(input),
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function updateEventTicketType(
  ticketTypeId: string,
  input: EventTicketTypeInput
): Promise<string> {
  const { data, error } = await supabase.rpc("organizer_update_ticket_type", {
    p_ticket_type_id: ticketTypeId,
    p_payload: toPayload(input),
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function setEventTicketTypeActive(
  ticketTypeId: string,
  isActive: boolean
): Promise<string> {
  const { data, error } = await supabase.rpc("organizer_set_ticket_type_active", {
    p_ticket_type_id: ticketTypeId,
    p_is_active: isActive,
  });
  if (error) throw new Error(error.message);
  return data as string;
}
