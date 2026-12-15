import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import EventDescription from "./EventDescription";

describe("EventDescription", () => {
  it("renders blank-line paragraphs and keeps single line breaks", () => {
    const { container } = render(
      <EventDescription text={"First paragraph\nsecond line\n\nSecond paragraph"} />
    );
    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0]).toHaveTextContent("First paragraph");
    expect(paragraphs[0].querySelector("br")).not.toBeNull();
    expect(paragraphs[1]).toHaveTextContent("Second paragraph");
  });

  it("turns http and https addresses into safe external links and keeps punctuation outside", () => {
    const { container } = render(
      <EventDescription text={"Tickets at https://example.com/tickets. Details: http://example.org/info"} />
    );
    const link = screen.getByRole("link", { name: "https://example.com/tickets" });
    expect(link).toHaveAttribute("href", "https://example.com/tickets");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(container.querySelector("p")?.textContent).toBe(
      "Tickets at https://example.com/tickets. Details: http://example.org/info"
    );
    expect(screen.getByRole("link", { name: "http://example.org/info" })).toHaveAttribute(
      "href",
      "http://example.org/info"
    );
  });

  it("never renders organizer HTML or embedded markup", () => {
    const { container } = render(
      <EventDescription
        text={'<script>alert("x")</script> <iframe src=x></iframe> javascript:alert(1)'}
      />
    );
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("iframe")).toBeNull();
    expect(container).toHaveTextContent('<script>alert("x")</script>');
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
