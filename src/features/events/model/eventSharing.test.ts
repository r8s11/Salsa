import { describe, expect, it } from "vitest";
import {
  buildEventInvite,
  buildEventPromoCaption,
  buildNativeSharePayload,
  buildPublicEventUrl,
  buildShareDestinations,
  buildTaggedCopyUrl,
} from "./eventSharing";

describe("eventSharing", () => {
  it("builds a canonical public event URL from supplied origin", () => {
    expect(buildPublicEventUrl("event-123", "https://www.salsasegura.com")).toBe(
      "https://www.salsasegura.com/events/event-123"
    );
  });

  it("uses the www production host for public event links by default", () => {
    expect(buildPublicEventUrl("event-123")).toBe(
      "https://www.salsasegura.com/events/event-123"
    );
  });

  it("does not hardcode a development hostname", () => {
    const url = buildPublicEventUrl("event-123", "https://preview.example.test");

    expect(url).toBe("https://preview.example.test/events/event-123");
    expect(url).not.toContain("localhost");
  });

  it("builds a truthful caption from complete event data", () => {
    expect(
      buildEventPromoCaption({
        title: "Havana Nights Social",
        dateLabel: "Friday, October 24 at 9:00 PM",
        location: "The Grand Ballroom",
        publicUrl: "https://www.salsasegura.com/events/event-123",
      })
    ).toBe(
      "Join us for Havana Nights Social on Friday, October 24 at 9:00 PM at The Grand Ballroom.\n\nEvent details:\nhttps://www.salsasegura.com/events/event-123"
    );
  });

  it("omits unavailable optional caption details without inventing facts", () => {
    expect(
      buildEventPromoCaption({
        title: "Baile Ñoche",
        dateLabel: "Date unavailable",
        location: null,
        publicUrl: "https://events.example.test/events/event-123",
      })
    ).toBe(
      "Join us for Baile Ñoche.\n\nEvent details:\nhttps://events.example.test/events/event-123"
    );
  });

  it("builds native payload without private organizer contact details", () => {
    expect(
      buildNativeSharePayload({
        title: "Havana Nights Social",
        dateLabel: "Friday, October 24 at 9:00 PM",
        location: "The Grand Ballroom",
        publicUrl: "https://www.salsasegura.com/events/event-123",
      })
    ).toEqual({
      title: "Havana Nights Social",
      text: "Join us for Havana Nights Social on Friday, October 24 at 9:00 PM at The Grand Ballroom.",
      url: "https://www.salsasegura.com/events/event-123?utm_medium=share&utm_source=member&utm_campaign=event&utm_content=event_123",
    });
  });

  it("tags a copied link while keeping the canonical URL and other params intact", () => {
    expect(buildTaggedCopyUrl("https://www.salsasegura.com/events/event-123")).toBe(
      "https://www.salsasegura.com/events/event-123?utm_medium=share&utm_source=member&utm_campaign=event&utm_content=event_123"
    );
    expect(buildTaggedCopyUrl("https://www.salsasegura.com/calendar?week=2026-10-19")).toBe(
      "https://www.salsasegura.com/calendar?week=2026-10-19&utm_medium=share&utm_source=member&utm_campaign=event&utm_content=calendar"
    );
    expect(buildPublicEventUrl("event-123")).toBe("https://www.salsasegura.com/events/event-123");
  });

  it("builds encoded WhatsApp, email, and Facebook destinations", () => {
    const links = buildShareDestinations({
      title: "Baile Ñoche",
      dateLabel: "Friday, October 24 at 9:00 PM",
      location: "The Grand Ballroom",
      publicUrl: "https://www.salsasegura.com/events/event-123",
    });

    expect(links.whatsApp).toContain("https://wa.me/?text=");
    expect(links.whatsApp).toContain("Baile%20%C3%91oche");
    expect(links.email).toContain("mailto:?subject=");
    expect(links.facebook).toBe(
      "https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fwww.salsasegura.com%2Fevents%2Fevent-123"
    );
  });

  it("invites with the local start date, city and tagged link", () => {
    const invite = buildEventInvite({
      title: "Late Bachata",
      start: "2026-10-24 23:30",
      city: "New York City",
      publicUrl: "https://www.salsasegura.com/events/late-bachata",
    });
    // An overnight night keeps the day it starts on, in the event's own zone.
    expect(invite.text).toBe(
      "Come dance with me at Late Bachata, Saturday, October 24 at 11:30 PM in New York City."
    );
    expect(invite.url).toBe(
      "https://www.salsasegura.com/events/late-bachata?utm_medium=share&utm_source=member&utm_campaign=event&utm_content=late_bachata"
    );
    expect(invite.clipboard).toBe(`${invite.text}\n${invite.url}`);
  });

  it("includes a known venue and omits a missing time", () => {
    const invite = buildEventInvite({ title: "Social", start: "2026-10-24", venue: "Grand Ballroom", publicUrl: "https://x.test/events/1" });
    expect(invite.clipboard).toBe(
      "Come dance with me at Social, Saturday, October 24 at Grand Ballroom.\nhttps://x.test/events/1?utm_medium=share&utm_source=member&utm_campaign=event&utm_content=1"
    );
  });

  it("omits facts it does not have", () => {
    expect(
      buildEventInvite({ title: "Social", start: "", city: "", publicUrl: "https://x.test/events/1" }).text
    ).toBe("Come dance with me at Social.");
  });
});
