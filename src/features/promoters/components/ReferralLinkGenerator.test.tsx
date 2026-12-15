import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ReferralLinkGenerator } from "./ReferralLinkGenerator";

const OPTIONS = [{ name: "channel", label: "Where you share it", choices: [{ value: "ig", label: "Instagram" }, { value: "email", label: "Email" }] }];

describe("ReferralLinkGenerator", () => {
  it("captures intent with only the supplied options", () => {
    const onGenerate = vi.fn();
    render(<ReferralLinkGenerator destination="Friday Social" options={OPTIONS} onGenerate={onGenerate} />);
    expect(screen.getByText(/For Friday Social/)).toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("Where you share it"), { target: { value: "ig" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate link" }));
    expect(onGenerate).toHaveBeenCalledWith({ channel: "ig" });
  });

  it("shows no link until the callback returns one", async () => {
    const onGenerate = vi.fn();
    const { rerender } = render(<ReferralLinkGenerator destination="Friday Social" onGenerate={onGenerate} />);
    fireEvent.click(screen.getByRole("button", { name: "Generate link" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Generate link" })).toBeEnabled());
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(onGenerate).toHaveBeenCalledTimes(1);
    rerender(<ReferralLinkGenerator destination="Friday Social" onGenerate={() => Promise.resolve({ url: "https://example.com/r/abc" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Generate link" }));
    expect(await screen.findByRole("link")).toHaveAttribute("href", "https://example.com/r/abc");
  });

  it("displays only the returned confirmed URL, never a guessed one", async () => {
    render(<ReferralLinkGenerator destination="Friday Social" onGenerate={() => Promise.resolve({ url: "https://example.com/r/xyz", label: "Your link" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Generate link" }));
    const link = await screen.findByRole("link");
    expect(link).toHaveTextContent("Your link");
    expect(link).toHaveAttribute("href", "https://example.com/r/xyz");
  });

  it("shows loading while generating", async () => {
    let resolve: (v: { url: string } | void) => void = () => {};
    const pending = new Promise<{ url: string } | void>((r) => (resolve = r));
    render(<ReferralLinkGenerator destination="Friday Social" onGenerate={() => pending} />);
    fireEvent.click(screen.getByRole("button", { name: "Generate link" }));
    expect(screen.getByRole("button", { name: "Generating…" })).toBeDisabled();
    resolve();
    await waitFor(() => expect(screen.getByRole("button", { name: "Generate link" })).toBeEnabled());
  });

  it("shows a parent error", () => {
    render(<ReferralLinkGenerator destination="Friday Social" onGenerate={vi.fn()} error="You reached today's limit" />);
    expect(screen.getByRole("alert")).toHaveTextContent("You reached today's limit");
  });

  it("copies the returned link and confirms it", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<ReferralLinkGenerator destination="Friday Social" onGenerate={() => Promise.resolve({ url: "https://example.com/r/xyz" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Generate link" }));
    fireEvent.click(await screen.findByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith("https://example.com/r/xyz");
    expect(await screen.findByRole("status")).toHaveTextContent("Copied");
  });
});
