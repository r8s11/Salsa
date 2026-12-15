import type { ComponentProps } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminEventEditor from "./AdminEventEditor";
import { buildEmptyAdminForm, type AdminEventForm } from "../../model/adminEventForm";
import type { DatabaseEvent } from "../../../events/model/types";
import type * as EventFlyersModule from "../../../events/api/eventFlyers";

const { uploadEventFlyer, removeEventFlyer } = vi.hoisted(() => ({
  uploadEventFlyer: vi.fn(),
  removeEventFlyer: vi.fn(),
}));

vi.mock("../../../metros/hooks/useMetros", () => import("../../../../test/mockMetros"));
vi.mock("../../hooks/useAdminTaxonomy", () => ({ useActiveTaxonomyTerms: () => ({ terms: [] }) }));
vi.mock("./EventOrganizerPanel", () => ({ default: () => null }));
vi.mock("../../entities/api/entitiesRepo", () => ({
  fetchAdminEntityDirectory: vi.fn().mockResolvedValue([]),
  fetchAdminEntityDetail: vi.fn().mockResolvedValue(null),
  saveAdminEntity: vi.fn(),
}));
vi.mock("../../api/venuesRepo", () => ({
  fetchVenueDetail: vi.fn(),
  searchVenues: vi.fn().mockResolvedValue([]),
  createVenue: vi.fn(),
}));
vi.mock("../../../entity-matching/entityReviewClient", () => ({
  searchEntityMatches: vi.fn().mockResolvedValue([]),
  reconcileEntities: vi.fn(),
}));
vi.mock("../../../events/api/eventFlyers", async (importOriginal) => ({
  ...(await importOriginal<typeof EventFlyersModule>()),
  uploadEventFlyer,
  removeEventFlyer,
}));

const SAVED_A = "https://example.com/saved-a.jpg";
const SAVED_B = "https://example.com/saved-b.jpg";
const NEW_URL = "https://example.com/new.jpg";

const savedForm = (urls: string[]): AdminEventForm => ({
  ...buildEmptyAdminForm("boston"),
  title: "Weekly social",
  event_type: "social",
  event_date: "2026-12-12",
  image_url: urls[0] ?? "",
  image_urls: urls,
});

function editor(props: Partial<ComponentProps<typeof AdminEventEditor>> = {}) {
  const onSubmit = vi.fn().mockResolvedValue({ id: "event-1", status: "draft" });
  render(
    <MemoryRouter>
      <AdminEventEditor
        initial={buildEmptyAdminForm("boston")}
        initialTaxonomyTerms={[]}
        heading="Edit event"
        isSaving={false}
        error={null}
        eventId="event-1"
        flyerOwnerId="admin-test"
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        {...props}
      />
    </MemoryRouter>
  );
  return { onSubmit };
}

const photo = () => new File(["photo"], "night.jpg", { type: "image/jpeg" });
const tiles = () => within(screen.getByRole("list", { name: "Flyer order" })).getAllByRole("listitem");

describe("Admin flyer upload recovery", () => {
  beforeEach(() => {
    localStorage.clear();
    uploadEventFlyer.mockReset();
    removeEventFlyer.mockReset().mockResolvedValue(undefined);
  });

  it("keeps typed details through a failed upload and attaches the retried flyer once", async () => {
    const user = userEvent.setup();
    uploadEventFlyer
      .mockRejectedValueOnce(new Error("Network dropped"))
      .mockResolvedValueOnce({ path: "p", url: NEW_URL });
    const { onSubmit } = editor({ initial: savedForm([]) });
    await user.clear(screen.getByLabelText("Event Title *"));
    await user.type(screen.getByLabelText("Event Title *"), "Typed before upload");

    await user.upload(screen.getByLabelText("Event flyers"), photo());
    expect(await screen.findByText("Network dropped")).toBeVisible();
    expect(screen.getByText("night.jpg")).toBeVisible();
    expect(screen.getByLabelText("Event Title *")).toHaveValue("Typed before upload");

    await user.click(screen.getByRole("button", { name: "Retry flyer 1" }));
    expect(await screen.findByRole("img", { name: "Flyer 1" })).toHaveAttribute("src", NEW_URL);
    expect(tiles()).toHaveLength(1);
    expect(uploadEventFlyer).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      title: "Typed before upload",
      image_url: NEW_URL,
      image_urls: [NEW_URL],
    });
  });

  it("leaves the saved flyer in place when its replacement fails to upload", async () => {
    const user = userEvent.setup();
    uploadEventFlyer.mockRejectedValue(new Error("Storage unavailable"));
    const { onSubmit } = editor({ initial: savedForm([SAVED_A]) });

    await user.upload(screen.getByLabelText("Event flyers"), photo());
    expect(await screen.findByText("Storage unavailable")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Remove flyer 2" }));

    expect(screen.getByRole("img", { name: "Flyer 1" })).toHaveAttribute("src", SAVED_A);
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ image_url: SAVED_A, image_urls: [SAVED_A] });
    expect(removeEventFlyer).not.toHaveBeenCalled();
  });

  it("previews and saves the reordered primary flyer without deleting either image", async () => {
    const user = userEvent.setup();
    const { onSubmit } = editor({ initial: savedForm([SAVED_A, SAVED_B]) });

    await user.click(screen.getByRole("button", { name: "Move flyer 2 earlier" }));
    await user.click(screen.getByRole("button", { name: "Preview event" }));
    expect(
      within(screen.getByRole("dialog", { name: "Event preview" }))
        .getAllByRole("img")
        .map((image) => image.getAttribute("src"))
    ).toEqual([SAVED_B, SAVED_A]);
    await user.click(screen.getByRole("button", { name: "Back to editing" }));

    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      image_url: SAVED_B,
      image_urls: [SAVED_B, SAVED_A],
    });
    expect(removeEventFlyer).not.toHaveBeenCalled();
  });

  it("keeps a removed flyer's image when another event in the series still shows it", async () => {
    const user = userEvent.setup();
    const sibling = { id: "event-2", image_url: SAVED_A, image_urls: [SAVED_A] } as DatabaseEvent;
    const { onSubmit } = editor({ initial: savedForm([SAVED_A, SAVED_B]), seriesEvents: [sibling] });

    await user.click(screen.getByRole("button", { name: "Remove flyer 1" }));
    await user.click(screen.getByRole("button", { name: "Remove flyer 1" }));
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());

    await waitFor(() => expect(removeEventFlyer).toHaveBeenCalledWith(SAVED_B));
    expect(removeEventFlyer).not.toHaveBeenCalledWith(SAVED_A);
  });
});
