import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv, searchForWorkspaceRoot } from "vite";

const projectRoot = dirname(fileURLToPath(import.meta.url));
// CI2A.1 candidates without direct browser or DOM dependencies.
const nodeTests = [
  "api/src/lib/icsFeed.test.mjs",
  "api/src/lib/posthogLogs.test.mjs",
  "scripts/plan-model-discovery.test.mjs",
  "scripts/check-acceptance-evidence.test.mjs",
  "scripts/dj-share-preview.test.mjs",
  "scripts/plan-claim.test.mjs",
  "scripts/plan-review.test.mjs",
  "scripts/plan-tui.test.mjs",
  "scripts/plan-unpark.test.mjs",
  "scripts/public-routes/generate-sitemap.test.mjs",
  "scripts/public-routes/generate-embed.test.mjs",
  "scripts/repeat-dancers.test.mjs",
  "scripts/site-meta.test.mjs",
  "sql/host-phase-2/001_create_organizer_event.test.ts",
  "src/features/account/api/accountDeletion.test.ts",
  "src/features/account/api/accountRepo.test.ts",
  "src/features/account/api/profileMedia.test.ts",
  "src/features/account/api/publicMemberProfile.test.ts",
  "src/features/account/model/account.test.ts",
  "src/features/admin/api/analyticsRepo.test.ts",
  "src/features/admin/api/auditLogActivityRepo.test.ts",
  "src/features/admin/api/platformSettingsRepo.test.ts",
  "src/features/admin/api/submissionAuditLogRepo.test.ts",
  "src/features/admin/api/taxonomyRepo.test.ts",
  "src/features/admin/entities/api/entitiesRepo.test.ts",
  "src/features/admin/entities/model.test.ts",
  "src/features/admin/model/analyticsWorker.test.ts",
  "src/features/admin/model/auditActivityQuery.test.ts",
  "src/features/admin/model/auditLog.test.ts",
  "src/features/admin/model/coverage.test.ts",
  "src/features/admin/model/csvImportTemplate.test.ts",
  "src/features/admin/model/founderInvitationQuery.test.ts",
  "src/features/admin/model/listState.test.ts",
  "src/features/admin/model/operationalAnalytics.test.ts",
  "src/features/admin/model/organizerAccess.test.ts",
  "src/features/admin/model/platformSettings.test.ts",
  "src/features/admin/model/submissionsQuery.test.ts",
  "src/features/admin/model/taxonomy.test.ts",
  "src/features/admin/model/usersQuery.test.ts",
  "src/features/calendar/model/calendarEvents.test.ts",
  "src/features/calendar/model/calendarSidebar.test.ts",
  "src/features/calendar/model/eventSpan.test.ts",
  "src/features/entities/api/entitiesRepo.test.ts",
  "src/features/entities/model/dj/socialLinks.test.ts",
  "src/features/entities/model/format.test.ts",
  "src/features/entity-matching/entityReview.test.ts",
  "src/features/entity-matching/entityReviewClient.test.ts",
  "src/features/events/api/eventFlyers.test.ts",
  "src/features/events/components/event-modal/eventModalImage.test.ts",
  "src/features/events/model/eventDateTime.test.ts",
  "src/features/events/model/eventTypeSelection.test.ts",
  "src/features/flyer-extraction/client.test.ts",
  "src/features/flyer-extraction/formatters.test.ts",
  "src/features/flyer-extraction/types.test.ts",
  "src/features/founder/api/founderOnboarding.test.ts",
  "src/features/help/guides.test.ts",
  "src/features/help/selectHelp.test.ts",
  "src/features/help/slug.test.ts",
  "src/features/host/api/attendanceRepo.test.ts",
  "src/features/host/api/organizerAccessRepo.test.ts",
  "src/features/host/model/hostCapabilities.test.ts",
  "src/features/instructor-saves/api/instructorSavesRepo.test.ts",
  "src/features/itineraries/api/itinerariesRepo.test.ts",
  "src/features/itineraries/model/week.test.ts",
  "src/features/listingRequests/api/listingRequestsRepo.test.ts",
  "src/features/listingRequests/model.test.ts",
  "src/features/metros/api/metrosRepo.test.ts",
  "src/features/metros/model/neighborhood.test.ts",
  "src/features/search/api/linerSearchClient.test.ts",
  "src/features/shopify/api/operations.schema.test.ts",
  "src/features/shopify/api/storefront.test.ts",
  "src/features/shopify/pages/catalogFilters.test.ts",
  "src/features/shopify/pages/shopImage.test.ts",
  "src/features/submit-event/api/submissionNotification.test.ts",
  "src/features/submit-event/model/validation.test.ts",
  "src/features/workspaces/claimInbox.test.ts",
  "src/features/workspaces/offeringForm.test.ts",
  "src/features/workspaces/workspaceSections.test.ts",
  "src/lib/authDestination.test.ts",
  "src/lib/founderRequest.test.ts",
  "src/shared/analytics/posthog.test.ts",
  "src/shared/forms/errorMessage.test.ts",
  "src/shared/utils/initials.test.ts",
  "src/shared/utils/timezone.test.ts",
  "src/utils/filterEvents.test.ts",
  "src/utils/series.test.ts",
  "supabase/migrations/public_projections.test.ts",
];

// Optional same-origin dev proxy to a LAN Supabase (e.g. parrot). Browsers
// block localhost pages calling LAN IPs (ERR_ADDRESS_UNREACHABLE), so when
// SUPABASE_PROXY_TARGET is set, point VITE_SUPABASE_URL at the dev server
// origin and let Vite forward /auth /rest /storage /realtime server-side.
const supabaseProxyTarget = loadEnv("development", projectRoot, "").SUPABASE_PROXY_TARGET;
const supabaseProxy = supabaseProxyTarget
  ? {
      "/auth/v1": { target: supabaseProxyTarget, changeOrigin: true },
      "/rest/v1": { target: supabaseProxyTarget, changeOrigin: true },
      "/storage/v1": { target: supabaseProxyTarget, changeOrigin: true },
      "/realtime/v1": { target: supabaseProxyTarget, changeOrigin: true, ws: true },
    }
  : undefined;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(projectRoot, "src") } },
  // Worktrees may symlink node_modules to the primary checkout. Vite's test
  // asset loader needs access to that real path for self-hosted font URLs.
  server: {
    fs: {
      allow: [
        searchForWorkspaceRoot(projectRoot),
        realpathSync(resolve(projectRoot, "node_modules")),
      ],
    },
    proxy: supabaseProxy,
  },
  preview: { proxy: supabaseProxy },
  assetsInclude: ["**/*.md"],
  build: {
    rollupOptions: {
      output: {
        /**
         * Keep the Supabase SDK out of the entry chunk. It is the largest
         * dependency in the app (~838 KB of source across auth, postgrest,
         * storage, realtime and phoenix) and it changes only when the SDK is
         * upgraded, so bundling it with app code means every deploy
         * invalidates it in visitors' caches.
         *
         * This splits it, it does not defer it: the landing page's event list
         * needs Supabase, so the chunk is still fetched on load — in parallel
         * with the entry rather than inside it. Actually deferring it needs an
         * async client accessor across all 39 importers; see the note in
         * src/lib/supabase.ts.
         */
        manualChunks(id: string): string | undefined {
          if (id.includes("node_modules/@supabase/")) return "supabase";
          return undefined;
        },
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    projects: [
      { test: { name: "node", environment: "node", include: nodeTests } },
      { test: { name: "dom", exclude: nodeTests, setupFiles: ["./src/test/setup.ts"] } },
    ],
    // DOM-heavy integration files approach the 5s test budget when workers
    // compete for CPU/memory. Keep files serial; do not relax test timeouts.
    fileParallelism: false,
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      // Hidden assistant/tooling test suites use their own runners and are not
      // part of the Salsa application test suite.
      ".hermes/**",
      ".openhands/**",
      ".pi/**",
      // Agent-tooling directories: not app code, and their tests use Node's
      // built-in node:test runner, which vitest can't bundle.
      ".claude/**",
      ".agents/**",
      "data/skills/**",
      // Design-system handoff sync target: regenerated by the design tool,
      // never imported by src/, never built. Its bundled *.test.tsx files
      // reference paths relative to their original project layout, so
      // collecting them here fails import resolution.
      ".design-sync/**",
      // Local git worktrees: each is an independent checkout with its own
      // src/ tree. Vitest would collect their test files alongside the
      // main checkout and run them against THIS tree's node_modules,
      // producing misleading failures.
      ".worktrees/**",
      // Supabase Edge Functions: Deno runtime code and tests (import from
      // https:// specifiers, e.g. deno.land/std, and reference the global
      // `Deno` object). Not Node/Vite-bundleable — run these with
      // `deno test`, not vitest. Matched at any depth so nested worktrees
      // under .worktrees/ are covered too.
      "**/supabase/functions/**",
    ],
  },
});
