export type TicketTypeVisibility = "public" | "hidden";

export interface EventTicketType {
  id: string;
  eventId: string;
  name: string;
  description: string | null;
  priceCents: number;
  currency: string;
  quantityLimit: number | null;
  minPerOrder: number;
  maxPerOrder: number;
  salesStartAt: string | null;
  salesEndAt: string | null;
  visibility: TicketTypeVisibility;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EventTicketTypeInput {
  name: string;
  description: string | null;
  priceCents: number;
  currency: string;
  quantityLimit: number | null;
  minPerOrder: number;
  maxPerOrder: number;
  salesStartAt: string | null;
  salesEndAt: string | null;
  visibility: TicketTypeVisibility;
  isActive: boolean;
}

export const EMPTY_EVENT_TICKET_TYPE: EventTicketTypeInput = {
  name: "",
  description: null,
  priceCents: 0,
  currency: "USD",
  quantityLimit: null,
  minPerOrder: 1,
  maxPerOrder: 10,
  salesStartAt: null,
  salesEndAt: null,
  visibility: "public",
  isActive: true,
};

export function formatTicketPrice(priceCents: number, currency: string): string {
  if (priceCents === 0) return "Free";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(priceCents / 100);
  } catch {
    return `${currency} ${(priceCents / 100).toFixed(2)}`;
  }
}
