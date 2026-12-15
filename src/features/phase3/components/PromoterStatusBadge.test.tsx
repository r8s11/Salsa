import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { PromoterStatusBadge } from "./PromoterStatusBadge";
describe("PromoterStatusBadge", () => {
  it("renders status", () => { render(<PromoterStatusBadge status="active" />); expect(screen.getByText("active")).toBeInTheDocument(); });
  it("fallback", () => { render(<PromoterStatusBadge status="" />); expect(screen.getByText("unknown")).toBeInTheDocument(); });
});
