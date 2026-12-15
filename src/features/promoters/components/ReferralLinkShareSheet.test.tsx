import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ReferralLinkShareSheet } from "./ReferralLinkShareSheet";

const URL_WITH_QUERY = "https://salsasegura.com/r/abc?utm_source=promoter&ref=ana";

describe("ReferralLinkShareSheet", () => {
  it("shows the destination title, the exact URL and optional text", () => {
    render(<ReferralLinkShareSheet title="Friday Social" url={URL_WITH_QUERY} shareText="Come dance with me" />);
    expect(screen.getByRole("heading", { name: "Share Friday Social" })).toBeInTheDocument();
    expect(screen.getByText(URL_WITH_QUERY)).toBeInTheDocument();
    expect(screen.getByText("Come dance with me")).toBeInTheDocument();
  });

  it("passes the supplied URL unaltered to copy and share targets", async () => {
    const onCopy = vi.fn().mockResolvedValue(true);
    const onShare = vi.fn().mockResolvedValue(true);
    render(<ReferralLinkShareSheet title="Friday Social" url={URL_WITH_QUERY} shareText="Join me" onCopy={onCopy} targets={[{ id: "ig", label: "Instagram", onShare }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    fireEvent.click(screen.getByRole("button", { name: "Share on Instagram" }));
    expect(onCopy).toHaveBeenCalledWith(URL_WITH_QUERY);
    expect(onShare).toHaveBeenCalledWith(URL_WITH_QUERY, "Join me");
    expect(await screen.findByRole("status")).toHaveTextContent("Shared on Instagram");
  });

  it("reports copy and share success and failure honestly", async () => {
    const onCopy = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(<ReferralLinkShareSheet title="Friday Social" url={URL_WITH_QUERY} onCopy={onCopy} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Could not copy the link.");
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Link copied");
  });

  it("offers only the share targets the parent supplies", () => {
    render(<ReferralLinkShareSheet title="Friday Social" url={URL_WITH_QUERY} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText("Share on")).not.toBeInTheDocument();
  });
});
