import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { PromoterProfileCard } from "./PromoterProfileCard";
describe("PromoterProfileCard", () => {
  it("renders name", () => { render(<PromoterProfileCard name="Pat" />); expect(screen.getByText("Pat")).toBeInTheDocument(); });
  it("renders stats", () => { render(<PromoterProfileCard name="Pat" stats={[{ label: "Clicks", value: 3 }]} />); expect(screen.getByText("Clicks: 3")).toBeInTheDocument(); });
});
