import { lazy } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import HomePage from "./HomePage";
import { useMetros } from "../features/metros/hooks/useMetros";
import { resolveMetroSlug } from "../features/metros/model/metro";

const EventDetailPage = lazy(() => import("./EventDetailPage"));

const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * `/events/:id` preserves legacy UUIDs and metro homes, and accepts event
 * slugs. Registered metro names and aliases retain routing priority.
 */
export default function EventsParamRoute() {
  const { id = "" } = useParams();
  return EVENT_ID.test(id) ? <EventDetailPage /> : <MetroHome segment={id} />;
}

function MetroHome({ segment }: { segment: string }) {
  const { metros, loading, error } = useMetros();
  const [searchParams] = useSearchParams();
  const slug = loading || error ? null : resolveMetroSlug(segment, metros);

  if (loading) return <div className="page-loading" role="status">Loading events…</div>;
  if (!slug) return <EventDetailPage />;
  // Aliases (/events/nyc, /events/New-York) collapse onto one canonical URL.
  if (slug !== segment) {
    return <Navigate to={{ pathname: `/events/${slug}`, search: searchParams.toString() }} replace />;
  }
  return <HomePage metro={slug} />;
}
