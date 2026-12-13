import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { InstructorProfileView } from "./InstructorProfile";
import type { EntityDetail } from "../../../model";
import type { PublicInstructorProfile, ProfileVideoItem } from "../../../model/professionalProfile";
import type { PublicTeaching } from "../../../model/teaching";
import type { InstructorTrustLabels } from "../../../model/trustLabels";
import { canonicalUrl } from "../../../../../utils/seo";

vi.mock("../../../../../contexts/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("../../../../metros/hooks/useMetros", () => ({ useMetros: () => ({ metros: [] }) }));
vi.mock("../../../../workspaces/hooks/useDanceStyleOptions", () => ({ useDanceStyleOptions: () => ({ data: [] }) }));
vi.mock("../../../../../lib/supabase", () => ({ supabase: { rpc: async () => ({ data: false, error: null }) } }));

const detail: EntityDetail = {
  entity: { kind: "instructor", id: "i1", name: "Ana Rivera", slug: "ana-rivera", city: null, description: null, image_url: null },
  upcoming: [], past: [], related: [],
};
const teaching: PublicTeaching = { offers: [], hours: [], time_zone: null, intake: "off" };
function show(profile?: Partial<PublicInstructorProfile>, options: { preview?: boolean; intake?: PublicTeaching["intake"]; trust?: InstructorTrustLabels } = {}) {
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={["/i/ana-rivera?source=directory"]}>
    <InstructorProfileView detail={detail} preview={options.preview} data={{
      profile: profile ? { specialties: [], listed_by_instructor: true, ...profile } : null,
      teaching: { ...teaching, intake: options.intake ?? "off" },
      trust: options.trust,
    }} />
  </MemoryRouter></QueryClientProvider>);
}

it("labels profile control, school appointment and stated training apart", () => {
  show(undefined, { trust: {
    slug: "ana-rivera",
    control: { state: "owned", label: "Profile managed by its owner", explanation: "Control of the page, not a qualification." },
    affiliation: { state: "confirmed", label: "Current school appointment", explanation: "Both sides confirmed a current appointment." },
    credential: { state: "stated", label: "Training stated by the instructor", explanation: "Salsa Segura has not verified it." },
  } });
  expect(screen.getByText("Profile managed by its owner")).toBeInTheDocument();
  expect(screen.getByText("Current school appointment")).toBeInTheDocument();
  expect(screen.getByText("Training stated by the instructor")).toBeInTheDocument();
  expect(screen.queryByText("Verified")).toBeNull();
});

it("keeps an unclaimed profile sparse and offers claim rather than booking", async () => {
  show();
  expect(await screen.findByText("Is this you?")).toBeInTheDocument();
  for (const name of ["Background", "Photos", "Videos", "About Ana", "Lessons", "Styles & levels"]) {
    expect(screen.queryByRole("heading", { name })).not.toBeInTheDocument();
  }
  expect(screen.queryByRole("button", { name: "Book Instructor" })).toBeNull();
});

it("shows independent experience and alt text; only allows provider IDs in embeds", () => {
  show({
    introduction: "Patient on2 teacher.", years_dancing: 20, years_teaching: 0,
    training: [{ title: "Mambo intensive", source: null, year_from: null, year_to: null }],
    gallery: [{ url: "/fixture.jpg", alt: "Partner work" }],
    videos: [
      { provider: "youtube", video_id: "abc_1", title: "Basic turn" },
      { provider: "unlisted", video_id: "abc", title: "Unlisted" } as unknown as ProfileVideoItem,
      { provider: "youtube", video_id: "../bad", title: "Bad ID" },
    ],
  });
  expect(screen.getByText("Patient on2 teacher.")).toBeInTheDocument();
  expect(screen.getByText("20 dancing")).toBeInTheDocument();
  expect(screen.getByText("0 teaching")).toBeInTheDocument();
  expect(screen.getByText(/Listed by the instructor/)).toBeInTheDocument();
  const photo = screen.getByRole("img", { name: "Partner work" });
  fireEvent.error(photo);
  expect(photo).not.toBeVisible();
  expect(screen.queryByText("Unlisted")).not.toBeInTheDocument();
  expect(screen.queryByText("Bad ID")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Show player: Basic turn" }));
  expect(screen.getByTitle("Basic turn")).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/abc_1");
  expect(document.querySelectorAll("iframe")).toHaveLength(1);
});

it.each([
  ["youtube", "abc_1", "YouTube", "https://www.youtube.com/watch?v=abc_1"],
  ["vimeo", "12345", "Vimeo", "https://vimeo.com/12345"],
] as const)("offers a direct %s link even when the frame reports no error", (provider, video_id, name, href) => {
  show({ videos: [{ provider, video_id, title: "Partner turn" }] });
  const watch = screen.getByRole("link", { name: `Watch on ${name}: Partner turn` });
  expect(watch).toHaveAttribute("href", href);
  expect(screen.queryByTitle("Partner turn")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Show player: Partner turn" }));
  const frame = screen.getByTitle("Partner turn");
  expect(frame).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  fireEvent.load(frame); // A blocked frame can still report load.
  expect(watch).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Hide player: Partner turn" }));
  expect(frame).not.toBeInTheDocument();
  expect(watch).toBeVisible();
});

it("keeps video playback and outbound links out of draft preview", () => {
  show({ videos: [{ provider: "vimeo", video_id: "12345", title: "Partner turn" }] }, { preview: true });
  expect(screen.getByText("Partner turn")).toBeVisible();
  expect(screen.queryByTitle("Partner turn")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Watch on Vimeo/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Show player/ })).not.toBeInTheDocument();
});

it("closes a booking with Escape and restores focus without sending", () => {
  const view = show(undefined, { intake: "open" });
  const trigger = screen.getByRole("button", { name: "Book Instructor" });
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  const heading = screen.getByRole("heading", { name: "Ask Ana Rivera about lessons" });
  expect(heading).toHaveFocus();
  fireEvent.keyDown(heading, { key: "Escape" });
  expect(heading).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  view.unmount();
});

it("copies the tagged profile URL and makes clipboard failure visible", async () => {
  const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writeText = vi.fn<(url: string) => Promise<void>>().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied"));
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  try {
    show();
    fireEvent.click(screen.getByRole("button", { name: /Share/ }));
    expect(await screen.findByText("Link copied.")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(
      `${canonicalUrl("/i/ana-rivera")}?utm_medium=share&utm_source=profile&utm_campaign=profile&utm_content=ana_rivera`
    );
    fireEvent.click(screen.getByRole("button", { name: /Link copied/ }));
    expect(await screen.findByText(/Sharing failed/)).toBeInTheDocument();
  } finally {
    if (clipboard) Object.defineProperty(navigator, "clipboard", clipboard);
    else Reflect.deleteProperty(navigator, "clipboard");
  }
});
