import { useRef, useState } from "react";
import { uploadAdminEntityImage } from "../api/entitiesRepo";

export function useAdminEntityImage() {
  const [file, setFile] = useState<File | null>(null);
  const uploaded = useRef<{ file: File; url: string } | null>(null);

  function choose(next: File | null) {
    uploaded.current = null;
    setFile(next);
  }

  async function resolve(currentUrl: string): Promise<string> {
    if (!file) return currentUrl;
    if (uploaded.current?.file === file) return uploaded.current.url;
    const url = await uploadAdminEntityImage(file);
    // Reuse the object if the record write fails and the operator retries.
    uploaded.current = { file, url };
    return url;
  }

  return { file, choose, clear: () => choose(null), resolve };
}
