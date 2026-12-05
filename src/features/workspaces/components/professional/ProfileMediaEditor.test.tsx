import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProfileMediaEditor from "./ProfileMediaEditor";
import type { InstructorMediaManage, ManagedInstructorProfile } from "../../model";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../../lib/supabase", () => ({ supabase: { rpc, functions: { invoke: vi.fn() } } }));
vi.mock("../../api/instructorMedia", () => ({ uploadInstructorPhoto: vi.fn() }));

const profile: ManagedInstructorProfile = {
  introduction: null, biography: null, philosophy: null, years_dancing: null, years_teaching: null,
  levels: [], primary_metro_slug: null, style_ids: [], language_codes: [], service_areas: [], entries: [],
};
const empty: InstructorMediaManage = { photo_url: null, cover_url: null, gallery: [], videos: [], links: {} };
const photo = (id: string, alt: string) => ({ id, url: `http://x/instructor-photos/i/p/${id}.jpg`, alt });
const calls = (fn: string) => rpc.mock.calls.filter(([name]) => name === fn).map(([, args]) => args);

function renderEditor(media: InstructorMediaManage) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ProfileMediaEditor instructorId="i1" media={media} profile={profile} onDirtyChange={() => {}} />
    </QueryClientProvider>
  );
}

beforeEach(() => rpc.mockReset());

describe("ProfileMediaEditor", () => {
  it("refuses a photo without alt text and sends nothing", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    renderEditor({ ...empty, gallery: [photo("a", "Old")] });
    const gallery = within(screen.getByRole("form", { name: "Gallery" }));
    await userEvent.clear(gallery.getByLabelText("Alt text for photo 1"));
    await userEvent.click(gallery.getByRole("button", { name: "Save gallery" }));
    expect(gallery.getByLabelText("Alt text for photo 1")).toHaveAccessibleDescription("Describe this photo for readers who cannot see it.");
    expect(calls("instructor_gallery_save")).toHaveLength(0);
  });

  it("reorders the gallery and persists the new order", async () => {
    rpc.mockImplementation((fn: string, args: Record<string, unknown>) =>
      Promise.resolve(fn === "instructor_gallery_save" ? { data: args.p_photos, error: null } : { data: null, error: null })
    );
    renderEditor({ ...empty, gallery: [photo("a", "One"), photo("b", "Two")] });
    const gallery = within(screen.getByRole("form", { name: "Gallery" }));
    await userEvent.click(gallery.getByRole("button", { name: /Move up\s*photo 2/ }));
    await userEvent.click(gallery.getByRole("button", { name: "Save gallery" }));
    await waitFor(() => expect(gallery.getByRole("status")).toHaveTextContent("Saved."));
    expect(calls("instructor_gallery_save")[0]).toEqual({ p_instructor_id: "i1", p_photos: [{ url: photo("b", "Two").url, alt: "Two" }, { url: photo("a", "One").url, alt: "One" }] });
  });

  it("rejects a video host outside the allowlist even if the client check is bypassed", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Use a YouTube or Vimeo video link.", code: "22023" } });
    renderEditor(empty);
    const videos = within(screen.getByRole("form", { name: "Videos" }));
    await userEvent.click(videos.getByRole("button", { name: "Add video" }));
    await userEvent.type(videos.getByLabelText("Video 1 link"), "https://vimeo.com/1");
    await userEvent.click(videos.getByRole("button", { name: "Save videos" }));
    expect(await videos.findByRole("alert")).toHaveTextContent("Use a YouTube or Vimeo video link.");
    expect(calls("instructor_videos_save")[0]).toEqual({ p_instructor_id: "i1", p_videos: [{ provider: "vimeo", video_id: "1", title: null }] });
  });

  it("parses youtube links client-side", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    renderEditor(empty);
    const videos = within(screen.getByRole("form", { name: "Videos" }));
    await userEvent.click(videos.getByRole("button", { name: "Add video" }));
    await userEvent.type(videos.getByLabelText("Video 1 link"), "https://youtu.be/abc_1");
    await userEvent.click(videos.getByRole("button", { name: "Save videos" }));
    await waitFor(() => expect(calls("instructor_videos_save")).toHaveLength(1));
    expect(calls("instructor_videos_save")[0].p_videos[0]).toEqual({ provider: "youtube", video_id: "abc_1", title: null });
  });
});