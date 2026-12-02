import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PersonalCreditRequest from "./PersonalCreditRequest";

const mocks = vi.hoisted(() => ({ request: vi.fn(), user: { id: "member" } as { id: string } | null }));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("../api/eventCreditsRepo", () => ({
  CREDIT_ROLES: ["dj", "musician"],
  CREDIT_ROLE_LABELS: { dj: "DJ", musician: "Musician" },
  requestEventCredit: mocks.request,
}));

describe("personal lineup request", () => {
  it("sends the selected role as a personal request and confirms its privacy", async () => {
    mocks.user = { id: "member" };
    mocks.request.mockResolvedValue("requested");
    render(<PersonalCreditRequest eventId="event-1" />);
    fireEvent.change(screen.getByLabelText("Your role on this night"), { target: { value: "musician" } });
    fireEvent.click(screen.getByRole("button", { name: "Request a role" }));
    await waitFor(() => expect(mocks.request).toHaveBeenCalledWith("event-1", "musician", null, null));
    expect(await screen.findByRole("status")).toHaveTextContent("stays private");
  });
  it("does not show the form to signed-out visitors", () => {
    mocks.user = null;
    const { container } = render(<PersonalCreditRequest eventId="event-1" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("distinguishes crossed and post-removal consent responses", async () => {
    mocks.user = { id: "member" };
    mocks.request.mockResolvedValueOnce("invited").mockResolvedValueOnce("removed");

    const { unmount } = render(<PersonalCreditRequest eventId="event-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Request a role" }));
    expect(await screen.findByRole("status")).toHaveTextContent("now on the lineup");
    unmount();

    render(<PersonalCreditRequest eventId="event-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Request a role" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Consent is required");
  });
});
