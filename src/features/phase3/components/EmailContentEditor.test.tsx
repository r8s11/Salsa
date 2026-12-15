import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EmailContentEditor } from "./EmailContentEditor";

describe("EmailContentEditor", () => {
  it("renders supplied subject, preview text and body and lists supplied tokens", () => {
    render(
      <EmailContentEditor
        subject="Event this Friday"
        body="Join us for salsa."
        previewText="Join us for salsa."
        tokens={["first name"]}
      />,
    );
    expect(screen.getByLabelText(/Subject/)).toBeDefined();
    expect(screen.getByLabelText(/Preview text/)).toBeDefined();
    expect(screen.getByLabelText(/Body/)).toBeDefined();
    expect(screen.getByText(/Tokens supplied: first name/)).toBeDefined();
    expect(screen.getAllByText((_, el) => el?.textContent?.includes("Character counts:") ?? false).length).toBeGreaterThan(0);
  });

  it("reports over-limit values", () => {
    render(
      <EmailContentEditor
        subject={"x".repeat(101)}
        body="b"
        previewText="p"
        subjectLimit={100}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain("Some values exceed");
  });

  it("shows loading and error states", () => {
    const { rerender } = render(<EmailContentEditor loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<EmailContentEditor error="editor unavailable" />);
    expect(screen.getByRole("alert").textContent).toContain("editor unavailable");
  });
});
