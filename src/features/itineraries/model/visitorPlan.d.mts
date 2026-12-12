export type VisitorPlanEvent = {
  id: string;
  title: string;
  /** ISO instant from public_events.event_date. */
  event_date: string;
  location?: string | null;
  address?: string | null;
  price_type?: "free" | "paid" | null;
  price_amount?: number | null;
};

export type VisitorPlanStop = {
  id: string;
  title: string;
  start: string;
  dayLabel: string;
  timeLabel: string;
  venue: string | null;
  priceNote: string | null;
};

export type VisitorPlanDay = {
  date: string;
  label: string;
  stops: VisitorPlanStop[];
};

export type VisitorPlan = {
  days: VisitorPlanDay[];
  /** Generation date, shown on the page so a stale plan is visible. */
  generatedFor: string;
  /** True when both days are empty. */
  empty: boolean;
};

export function buildVisitorPlan(
  events: VisitorPlanEvent[],
  now: Temporal.ZonedDateTime,
  statusOf?: (event: VisitorPlanEvent) => string | null
): VisitorPlan;
