import { act, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminEntityImageField from "./AdminEntityImageField";

function Controlled({ imageUrl = "", disabled = false, onRemove = vi.fn() }: { imageUrl?: string; disabled?: boolean; onRemove?: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  return (
    <AdminEntityImageField
      label="Logo"
      imageUrl={imageUrl}
      file={file}
      disabled={disabled}
      onFile={setFile}
      onClear={() => setFile(null)}
      onRemoveImage={onRemove}
    />
  );
}

function dropFile(target: HTMLElement, file: File) {
  fireEvent.drop(target, { dataTransfer: { files: [file], types: ["Files"] } });
}

describe("AdminEntityImageField", () => {
  let created: string[];
  let revoked: string[];
  let counter: number;

  beforeEach(() => {
    created = [];
    revoked = [];
    counter = 0;
    URL.createObjectURL = vi.fn(() => {
      const url = `blob:preview-${++counter}`;
      created.push(url);
      return url;
    });
    URL.revokeObjectURL = vi.fn((url: string) => { revoked.push(url); });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stages a dropped image and previews it instead of the saved one", async () => {
    const { container, getByText } = render(<Controlled imageUrl="https://example.com/saved.png" />);
    const file = new File(["fixture"], "logo.png", { type: "image/png" });
    await act(async () => { dropFile(container.querySelector<HTMLElement>(".admin-entity-image-field__surface")!, file); });
    expect(created).toEqual(["blob:preview-1"]);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("blob:preview-1");
    expect(getByText(/logo\.png/)).toBeInTheDocument();
  });

  it("rejects a file that fails validation and keeps the previous staging", async () => {
    const { container, getByRole } = render(<Controlled />);
    const surface = container.querySelector<HTMLElement>(".admin-entity-image-field__surface")!;
    await act(async () => { dropFile(surface, new File(["fixture"], "good.png", { type: "image/png" })); });
    await act(async () => { dropFile(surface, new File(["fixture"], "notes.pdf", { type: "application/pdf" })); });
    expect(getByRole("alert")).toHaveTextContent("Choose a JPEG, PNG, or WebP image.");
    expect(created).toEqual(["blob:preview-1"]);
    expect(revoked).toEqual([]);
  });

  it("revokes the previous preview when a new image replaces it, and the last one on unmount", async () => {
    const { container, unmount } = render(<Controlled />);
    const surface = container.querySelector<HTMLElement>(".admin-entity-image-field__surface")!;
    await act(async () => { dropFile(surface, new File(["a"], "a.png", { type: "image/png" })); });
    await act(async () => { dropFile(surface, new File(["b"], "b.png", { type: "image/png" })); });
    expect(revoked).toEqual(["blob:preview-1"]);
    unmount();
    expect(revoked).toEqual(["blob:preview-1", "blob:preview-2"]);
  });

  it("stages an image pasted from the clipboard", async () => {
    const { container, getByText } = render(<Controlled />);
    const pasted = new File(["clip"], "screenshot.png", { type: "image/png" });
    await act(async () => {
      fireEvent.paste(container.querySelector<HTMLElement>(".admin-entity-image-field__surface")!, { clipboardData: { files: [pasted] } });
    });
    expect(created).toEqual(["blob:preview-1"]);
    expect(getByText(/screenshot\.png/)).toBeInTheDocument();
  });

  it("ignores a drop while disabled", async () => {
    const { container } = render(<Controlled disabled />);
    await act(async () => { dropFile(container.querySelector<HTMLElement>(".admin-entity-image-field__surface")!, new File(["a"], "a.png", { type: "image/png" })); });
    expect(created).toEqual([]);
  });

  it("clears a staged selection and focuses the picker again", async () => {
    const { container, getByRole, queryByRole } = render(<Controlled />);
    await act(async () => { dropFile(container.querySelector<HTMLElement>(".admin-entity-image-field__surface")!, new File(["a"], "a.png", { type: "image/png" })); });
    fireEvent.click(getByRole("button", { name: "Clear selection" }));
    expect(document.activeElement).toBe(getByRole("button", { name: "Choose logo" }));
    expect(queryByRole("button", { name: "Clear selection" })).toBeNull();
    expect(getByRole("status")).toHaveTextContent("Selection cleared.");
  });
});
