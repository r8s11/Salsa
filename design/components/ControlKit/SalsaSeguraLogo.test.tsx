import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import SalsaSeguraLogo from "./SalsaSeguraLogo";

describe("SalsaSeguraLogo", () => {
  it("renders the mark and the two-tone wordmark by default", () => {
    const { container } = render(<SalsaSeguraLogo />);
    expect(container.querySelector(".ss-logo--md")).not.toBeNull();
    expect(container.querySelector(".ss-logo__wordmark-accent")?.textContent).toBe("Segura");
  });

  it("renders the mark only", () => {
    const { container } = render(<SalsaSeguraLogo variant="mark" />);
    expect(container.querySelector(".ss-logo__wordmark")).toBeNull();
    expect(container.querySelector("img")).not.toBeNull();
  });

  it("keeps the mark decorative unless a label is given", () => {
    const { rerender } = render(<SalsaSeguraLogo />);
    expect(screen.getByRole("presentation")).toBeInTheDocument();

    rerender(<SalsaSeguraLogo ariaLabel="Salsa Segura" />);
    expect(screen.getByRole("img", { name: "Salsa Segura" })).toBeInTheDocument();
  });

  it("applies the size and tone choices", () => {
    const { container } = render(<SalsaSeguraLogo size="lg" tone="white" />);
    expect(container.querySelector(".ss-logo--lg")).not.toBeNull();
    expect(container.querySelector("img")?.getAttribute("src")).toContain("mark-white");
  });
});
