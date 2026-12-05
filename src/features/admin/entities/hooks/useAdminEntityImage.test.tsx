import { act, fireEvent, render } from "@testing-library/react";
import { useEffect, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import AdminEntityImageField from "../components/AdminEntityImageField";
import { useAdminEntityImage } from "./useAdminEntityImage";

const upload = vi.hoisted(() => vi.fn());
vi.mock("../api/entitiesRepo", () => ({ uploadAdminEntityImage: upload }));

function Harness({ saveRef, clearRef }: { saveRef: { current: (() => Promise<void>) | null }; clearRef: { current: (() => void) | null } }) {
  const image = useAdminEntityImage();
  const [result, setResult] = useState("");
  useEffect(() => {
    saveRef.current = async () => {
      try { setResult(await image.resolve("existing")); }
      catch (error) { setResult(error instanceof Error ? error.message : "failed"); }
  };
    clearRef.current = image.clear;
  }, [image, saveRef, clearRef]);
  return <>
    <AdminEntityImageField label="Image" imageUrl="existing" file={image.file} disabled={false} onFile={image.choose} onClear={image.clear} onRemoveImage={() => {}} />
    <output aria-label="Save result">{result}</output>
  </>;
}

describe("useAdminEntityImage", () => {
  it("reuses the uploaded object when the same staged file is saved again", async () => {
    upload.mockResolvedValue("stored-image");
    const save = { current: null as (() => Promise<void>) | null };
    const clear = { current: null as (() => void) | null };
    const { getByLabelText } = render(<Harness saveRef={save} clearRef={clear} />);
    const file = new File(["fixture"], "image.png", { type: "image/png" });
    await act(async () => { fireEvent.change(getByLabelText("Image"), { target: { files: [file] } }); });
    await act(async () => { await save.current?.(); });
    expect(upload).toHaveBeenCalledTimes(1);
    await act(async () => { await save.current?.(); });
    expect(upload).toHaveBeenCalledTimes(1);
    expect(getByLabelText("Save result")).toHaveTextContent("stored-image");
  });

  it("keeps the saved image when a new local selection is cleared", async () => {
    const save = { current: null as (() => Promise<void>) | null };
    const clear = { current: null as (() => void) | null };
    const { getByLabelText, getByRole } = render(<Harness saveRef={save} clearRef={clear} />);
    await act(async () => {
      fireEvent.change(getByLabelText("Image"), { target: { files: [new File(["fixture"], "image.png", { type: "image/png" })] } });
    });
    await act(async () => { await save.current?.(); });
    fireEvent.click(getByRole("button", { name: "Clear selection" }));
    await act(async () => { await save.current?.(); });
    expect(upload).toHaveBeenCalledTimes(1);
    expect(getByLabelText("Save result")).toHaveTextContent("existing");
  });
});