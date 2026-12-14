import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Providers } from "../../../app/providers";
import App from "../../../app/App";
import { GUIDES } from "../guides";
import { GUIDE_GROUPS } from "../guideGroups";

vi.mock("../../../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
  supabaseAuthStorageKey: "sb-salsa-test-auth-token",
}));
const scroll = vi.fn();
beforeEach(() => {
  scroll.mockClear();
  Element.prototype.scrollIntoView = scroll;
});
function open(path: string) {
  window.history.replaceState({}, "", path);
  render(
    <Providers>
      <App />
    </Providers>
  );
}
it("offers all audience guides publicly, grouped by what a visitor wants to do", async () => {
  open("/help");
  const roles = within(await screen.findByRole("region", { name: "Guides by topic" }));
  expect(screen.getByRole("main")).toContainElement(
    roles.getByRole("heading", { name: "Guides by topic" })
  );
  const hrefs = roles.getAllByRole("link").map((link) => link.getAttribute("href"));
  expect(new Set(hrefs).size).toBe(hrefs.length);
  expect([...hrefs].sort()).toEqual(GUIDES.map((guide) => `/help/${guide.slug}`).sort());
  for (const group of GUIDE_GROUPS) {
    expect(roles.getByRole("heading", { level: 3, name: group.label })).toBeInTheDocument();
  }
});

it("gives every guide exactly one directory group, so none is filed twice or lost", () => {
  const filed = GUIDE_GROUPS.flatMap((group) => group.slugs);
  expect(new Set(filed).size).toBe(filed.length);
  expect([...filed].sort()).toEqual(GUIDES.map((guide) => guide.slug).sort());
});

it("narrows the directory as a visitor types and restores it on clear", async () => {
  open("/help");
  const roles = within(await screen.findByRole("region", { name: "Guides by topic" }));
  const field = roles.getByLabelText("Find a guide");
  await userEvent.type(field, "shoes");
  const matches = roles.getAllByRole("link").map((link) => link.getAttribute("href"));
  expect(matches).toContain("/help/dance-shoes");
  expect(matches.length).toBeLessThan(GUIDES.length);
  expect(roles.getByRole("status")).toHaveTextContent(
    `${matches.length} of ${GUIDES.length} guides match “shoes”`
  );
  await userEvent.type(field, "zzz");
  expect(roles.queryAllByRole("link")).toEqual([]);
  expect(roles.getByText(/No guide matches/i)).toBeInTheDocument();
  await userEvent.click(roles.getByRole("button", { name: "Clear" }));
  expect(roles.getAllByRole("link")).toHaveLength(GUIDES.length);
  expect(field).toHaveValue("");
});

it("matches a word from inside a guide, not only its title or summary", async () => {
  open("/help");
  const roles = within(await screen.findByRole("region", { name: "Guides by topic" }));
  // "Flyer" appears in the dancers and organizers bodies, never in a summary.
  await userEvent.type(roles.getByLabelText("Find a guide"), "flyer");
  const hrefs = roles.getAllByRole("link").map((link) => link.getAttribute("href"));
  expect(hrefs).toContain("/help/dancers");
  expect(hrefs.length).toBeGreaterThan(0);
});

it("matches a guide by its role, not only its title", async () => {
  open("/help");
  const roles = within(await screen.findByRole("region", { name: "Guides by topic" }));
  await userEvent.type(roles.getByLabelText("Find a guide"), "venue owners");
  const hrefs = roles.getAllByRole("link").map((link) => link.getAttribute("href"));
  expect(hrefs).toContain("/help/venues");
  expect(hrefs).not.toContain("/help/dance-shoes");
});
it("marks the Spanish quickstart content as Spanish", async () => {
  open("/help/primera-noche");
  const heading = await screen.findByRole("heading", { level: 2, name: "Elige tu ciudad" });
  expect(heading.closest("[lang]")).toHaveAttribute("lang", "es");
  expect(screen.getByRole("heading", { level: 1 })).toHaveAttribute("lang", "es");
  expect(screen.getByRole("link", { name: "Your first night" })).toHaveAttribute(
    "href",
    "/help/dancers#your-first-night"
  );
});
it("answers first-night beginner questions without an account", async () => {
  open("/help/dancers#your-first-night");
  await screen.findByRole("heading", { level: 2, name: "Your first night" });
  expect(screen.getByText(/Choose what to wear/i)).toBeInTheDocument();
  expect(screen.getByText(/Come alone or with a partner/i)).toBeInTheDocument();
  expect(screen.getByText(/Ask someone to dance/i)).toBeInTheDocument();
  expect(screen.getByText(/Leave politely/i)).toBeInTheDocument();
});
it("loads a guide, metadata, contents and a deep heading anchor", async () => {
  open("/help/schools#maintain-the-weekly-timetable");
  await screen.findByRole("heading", { level: 2, name: "Maintain the weekly timetable" });
  const title = screen.getByRole("heading", { level: 1, name: "School owners and managers" });
  expect(screen.getByRole("main")).toContainElement(title);
  expect(document.title).toContain("School owners and managers");
  expect(
    within(screen.getByRole("navigation", { name: "On this page" })).getByRole("link", {
      name: "Maintain the weekly timetable",
    })
  ).toHaveAttribute("href", "#maintain-the-weekly-timetable");
  expect(scroll).toHaveBeenCalledTimes(1);
  // Keyboard users continue from the linked section, not the top of the page.
  expect(
    screen.getByRole("heading", { level: 2, name: "Maintain the weekly timetable" })
  ).toHaveFocus();
});
it("leads the help index with tasks that point at guide sections, before the topic guides", async () => {
  open("/help");
  const tasks = await screen.findByRole("heading", { level: 2, name: "Start with a task" });
  const roles = screen.getByRole("heading", { level: 2, name: "Guides by topic" });
  expect(tasks.compareDocumentPosition(roles) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole("link", { name: "browse every guide by topic" })).toHaveAttribute(
    "href",
    `#${roles.id}`
  );
  for (const [name, href] of [
    ["Submit a claim", "/help/listing-access#submit-a-claim"],
    ["post a single event", "/help/dancers#suggest-an-event"],
    ["import several flyers at once", "/help/organizers#import-flyers"],
    ["your first job as a school manager", "/help/schools#your-first-job"],
  ]) {
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  }
});
it.each(["/help/nope", "/help/%2e%2e%2fsecret", "/help/dancers/extra"])(
  "rejects malformed guide route %s",
  async (path) => {
    open(path);
    expect(await screen.findByRole("heading", { name: "Page Not Found" })).toBeInTheDocument();
  }
);

it("offers Help recovery for unknown guide slugs", async () => {
  open("/help/nope");
  expect(await screen.findByRole("link", { name: "All guides" })).toHaveAttribute("href", "/help");
});

it("labels listing permission results by task and role", async () => {
  open("/help/listing-access");
  const matrix = within(
    await screen.findByRole("region", { name: "Understand listing permissions table" })
  );
  expect(
    matrix.getByRole("rowheader", { name: "View the listing workspace and its overview" })
  ).toHaveAttribute("scope", "row");
  expect(matrix.getByRole("columnheader", { name: "Manager" })).toHaveAttribute("scope", "col");
});
