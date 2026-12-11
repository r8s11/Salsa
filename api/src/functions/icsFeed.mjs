import { app } from "@azure/functions";
import { createIcsFeed } from "../lib/icsFeedHandler.mjs";
import { createPosthogLogs } from "../lib/posthogLogs.mjs";

export const icsFeed = createIcsFeed({ logs: createPosthogLogs() });

app.http("ics-feed", {
  route: "ics-feed",
  methods: ["GET", "HEAD"],
  authLevel: "anonymous",
  handler: icsFeed,
});
