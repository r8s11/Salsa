import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CityPicksSignup from "./CityPicksSignup";

const rpc = vi.fn();
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }));
vi.mock("../../../contexts/useCity", () => ({ useCity: () => ({ city: "new-york-city" }) }));
vi.mock("../../../features/metros/hooks/useMetros", () => ({ useMetroName: () => () => "New York City" }));

beforeEach(() => rpc.mockReset());

describe("CityPicksSignup", () => {
  it("submits the trimmed email for the chosen city and shows the neutral confirmation", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    render(<CityPicksSignup />);
    // An email input already strips surrounding whitespace; the server normalizes again.
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: " dancer@example.com " } });
    fireEvent.click(screen.getByRole("button", { name: "Get weekly picks" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("city_picks_signup", { p_email: "dancer@example.com", p_city: "new-york-city" }));
    expect(await screen.findByText(/Check your email to confirm/)).toBeTruthy();
    // The answer never says whether the address was already known.
    expect(screen.queryByText(/already/i)).toBeNull();
  });

  it("shows the server's message for a bad address and a generic one for an outage", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "Enter a valid email address" } });
    render(<CityPicksSignup />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "no@x" } });
    fireEvent.click(screen.getByRole("button", { name: "Get weekly picks" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid email address");
    rpc.mockResolvedValueOnce({ data: null, error: { message: "network down" } });
    fireEvent.click(screen.getByRole("button", { name: "Get weekly picks" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Signup is unavailable right now.");
  });

  it("keeps the button disabled for an empty address", () => {
    render(<CityPicksSignup />);
    expect(screen.getByRole("button", { name: "Get weekly picks" })).toBeDisabled();
  });
});
