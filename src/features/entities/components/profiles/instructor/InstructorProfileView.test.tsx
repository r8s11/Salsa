import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { InstructorProfileView } from "./InstructorProfile";
import type { EntityDetail } from "../../../model";
import type { PublicInstructorProfile, ProfileVideoItem } from "../../../model/professionalProfile";
import type { PublicTeaching } from "../../../model/teaching";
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
function show(profile?: Partial<PublicInstructorProfile>, options: { preview?: boolean; intake?: PublicTeaching["intake"] } = {}) {
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={["/i/ana-rivera?source=directory"]}>
    <InstructorProfileView detail={detail} preview={options.preview} data={{
      profile: profile ? { specialties: [], listed_by_instructor: true, ...profile } : null,
      teaching: { ...teaching, intake: options.intake ?? "off" },
    }} />
  </MemoryRouter></QueryClientProvider>);
}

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
  expect(screen.getByTitle("Basic turn")).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/abc_1");
  expect(document.querySelectorAll("iframe")).toHaveLength(1);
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

it("copies the canonical URL and makes clipboard failure visible", async () => {
  const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writeText = vi.fn<(url: string) => Promise<void>>().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied"));
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  try {
    show();
    fireEvent.click(screen.getByRole("button", { name: /Share/ }));
    expect(await screen.findByText("Link copied.")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(canonicalUrl("/i/ana-rivera"));
    fireEvent.click(screen.getByRole("button", { name: /Link copied/ }));
    expect(await screen.findByText(/Sharing failed/)).toBeInTheDocument();
  } finally {
    if (clipboard) Object.defineProperty(navigator, "clipboard", clipboard);
    else Reflect.deleteProperty(navigator, "clipboard");
  }
});
