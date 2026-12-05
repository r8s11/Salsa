import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { InstructorInquiryForm } from "./InstructorInquiryForm";
import { supabase } from "../../../lib/supabase";

vi.mock("../../../lib/supabase", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
const auth = vi.hoisted(() => ({ user: null as null | { id: string } }));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: auth.user, loading: false }) }));
vi.mock("../../workspaces/hooks/useDanceStyleOptions", () => ({
  useDanceStyleOptions: () => ({ data: [{ id: "style-salsa", name: "Salsa", slug: "salsa" }, { id: "style-bachata", name: "Bachata", slug: "bachata" }] }),
}));

const invoke = vi.mocked(supabase.functions.invoke);

function show(criteria?: Parameters<typeof InstructorInquiryForm>[0]["criteria"]) {
  return render(
    <MemoryRouter>
      <InstructorInquiryForm slug="inquiry-fixture" instructorName="Inquiry Fixture" criteria={criteria} />
    </MemoryRouter>,
  );
}

async function fillRequired() {
  await userEvent.type(screen.getByLabelText("Your name"), "Dana Dancer");
  if (!auth.user) await userEvent.type(screen.getByLabelText("Email"), "dana@example.com");
  await userEvent.selectOptions(screen.getByLabelText("Type of lesson"), "private_lesson");
  await userEvent.type(screen.getByLabelText("Participants"), "2");
  await userEvent.selectOptions(screen.getByLabelText("Format"), "in_person");
  await userEvent.type(screen.getByLabelText("Location"), "Cambridge");
}

const failure = (status: number, headers: Record<string, string> = {}) => ({
  data: null,
  error: Object.assign(new Error("failed"), { context: new Response(JSON.stringify({ status: "x" }), { status, headers }) }),
});

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
});

describe("InstructorInquiryForm", () => {
  it("ties each error to its field and moves focus to the summary", async () => {
    show();
    await userEvent.click(screen.getByRole("button", { name: "Send inquiry" }));
    const name = screen.getByLabelText("Your name");
    expect(name).toHaveAttribute("aria-invalid", "true");
    const describedBy = name.getAttribute("aria-describedby")!;
    expect(document.getElementById(describedBy)).toHaveTextContent("Enter your name");
    expect(screen.getByLabelText("Type of lesson")).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(document.querySelector(".form-error-summary")).toHaveFocus());
    expect(invoke).not.toHaveBeenCalled();
  });

  it("asks a guest for email and tells a member replies arrive in the account", () => {
    const guest = show();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    guest.unmount();
    auth.user = { id: "member-1" };
    show();
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(screen.getByText("Replies arrive in your account.")).toBeInTheDocument();
  });

  it("shows the time zone when scheduling is requested", async () => {
    show();
    await userEvent.click(screen.getByRole("button", { name: "Add preferred date or time" }));
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(screen.getByLabelText("Time zone")).toHaveValue(zone);
    expect(screen.getByText(`The time above is read in this zone: ${zone}.`)).toBeInTheDocument();
  });

  it("copies only the searched style and level and leaves everything else empty", () => {
    show({ style: "salsa", level: "beginner" });
    expect(screen.getByLabelText(/Dance style/)).toHaveValue("style-salsa");
    expect(screen.getByLabelText(/Your level/)).toHaveValue("beginner");
    expect(screen.getByLabelText("Type of lesson")).toHaveValue("");
    expect(screen.getByLabelText("Format")).toHaveValue("");
    expect(screen.queryByLabelText("Preferred date")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Participants")).toHaveValue(null);
  });

  it("opens scheduling with the searched date and time already filled", () => {
    show({ date: "2027-01-12", time: "19:30" });
    expect(screen.getByLabelText("Preferred date")).toHaveValue("2027-01-12");
    expect(screen.getByLabelText("Preferred time")).toHaveValue("19:30");
  });

  it("keeps every answer and says so when the instructor paused while the form was open", async () => {
    invoke.mockResolvedValue(failure(409) as never);
    show();
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Send inquiry" }));
    expect(await screen.findByText("This instructor is not taking new inquiries right now.")).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toHaveValue("Dana Dancer");
    expect(screen.getByLabelText("Location")).toHaveValue("Cambridge");
    expect(screen.getByRole("link", { name: "Find another instructor" })).toHaveAttribute("href", "/instructors");
  });

  it("shows how long to wait after too many attempts", async () => {
    invoke.mockResolvedValue(failure(429, { "Retry-After": "120" }) as never);
    show();
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Send inquiry" }));
    expect(await screen.findByText(/try again in 2 minutes/)).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toHaveValue("Dana Dancer");
  });

  it("sends once when Send is pressed twice, then announces the receipt", async () => {
    let resolve!: (value: unknown) => void;
    invoke.mockReturnValue(new Promise((done) => { resolve = done; }) as never);
    show();
    await fillRequired();
    const form = screen.getByRole("button", { name: "Send inquiry" }).closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(invoke).toHaveBeenCalledTimes(1);
    resolve({ data: { status: "received" }, error: null });
    const heading = await screen.findByRole("heading", { name: "Inquiry received, not reserved" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(invoke.mock.calls[0][1]?.body).toMatchObject({ instructor_slug: "inquiry-fixture", email: "dana@example.com", participants: 2, website: "" });
  });

  it("hides the spam trap from people and keyboards", () => {
    show();
    const trap = document.querySelector<HTMLInputElement>('input[name="website"]')!;
    expect(trap).toHaveAttribute("tabindex", "-1");
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
