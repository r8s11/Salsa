import type { ScheduleXEvent } from "../features/events/model/types";

export const socialEvent: ScheduleXEvent = {
  id: "story-social",
  title: "Seaport Salsa Social",
  start: "2027-07-10 20:00",
  end: "2027-07-11 00:00",
  calendarId: "social",
  location: "Seaport Dance Hall, Boston",
  description: "A beginner salsa lesson followed by social dancing with live percussion.",
};

export const linkedConcert: ScheduleXEvent = {
  ...socialEvent,
  id: "story-concert",
  title: "Salsa Under the Stars",
  calendarId: "concert",
  eventTypes: ["concert", "social"],
  description: "A live salsa band followed by a late-night social.",
  // Keep the preview inside the approval badge's rolling discovery window.
  createdAt: new Date().toISOString(),
  sourceType: "moderator",
  publicEntities: {
    venue: {
      kind: "venue",
      id: "story-venue",
      name: "Seaport Dance Hall",
      slug: "seaport-dance-hall",
      city: "boston",
      description: null,
      image_url: null,
    },
    organizer: {
      kind: "organizer",
      id: "story-organizer",
      name: "Harbor Dance Collective",
      slug: "harbor-dance-collective",
      city: "boston",
      description: null,
      image_url: null,
    },
    school: null,
    instructors: [],
    djs: [],
    schools: [],
    series: null,
    city: null,
    styles: [],
  },
};

export const workshopWithoutDetails: ScheduleXEvent = {
  id: "story-workshop",
  title: "Bachata Footwork Workshop",
  start: "2027-07-11 14:00",
  end: "2027-07-11 16:00",
  calendarId: "workshop",
};
