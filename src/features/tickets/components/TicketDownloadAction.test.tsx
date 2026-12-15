import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketDownloadAction } from "./TicketDownloadAction";

describe("TicketDownloadAction", () => {
  it("calls only the supplied handler", () => {
    const onDownload = vi.fn();
    render(<TicketDownloadAction onDownload={onDownload} />);
    fireEvent.click(screen.getByRole("button", { name: "Download ticket" }));
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it("blocks repeated triggers while loading", () => {
    const onDownload = vi.fn();
    render(<TicketDownloadAction state="loading" onDownload={onDownload} />);
    const button = screen.getByRole("button", { name: "Preparing your ticket…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    fireEvent.click(button);
    expect(onDownload).not.toHaveBeenCalled();
  });

  it("reports success and failure from supplied state", () => {
    const { rerender } = render(<TicketDownloadAction state="success" onDownload={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Your ticket is downloading.");
    rerender(<TicketDownloadAction state="failed" onDownload={vi.fn()} errorMessage="The link expired" />);
    expect(screen.getByRole("alert")).toHaveTextContent("The link expired");
  });

  it("keeps failure wording honest without extra detail", () => {
    render(<TicketDownloadAction state="failed" onDownload={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/did not download/);
  });

  it("uses an authorized href as a link without inventing one", () => {
    const { rerender } = render(<TicketDownloadAction onDownload={vi.fn()} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    rerender(<TicketDownloadAction href="/tickets/T-9.pdf" onDownload={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Download ticket" })).toHaveAttribute("href", "/tickets/T-9.pdf");
  });

  it("can be disabled", () => {
    render(<TicketDownloadAction disabled onDownload={vi.fn()} />);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
