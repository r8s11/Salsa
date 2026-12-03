import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { fetchEntityDirectory } from "../api/entitiesRepo";
import { useEntityDirectory } from "./useEntityDirectory";

vi.mock("../api/entitiesRepo", () => ({ fetchEntityDirectory: vi.fn(async () => []) }));
vi.mock("../../../contexts/useCity", () => ({ useCity: () => ({ city: "new-york-city" }) }));

function wrapper(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("instructor directory criteria", () => {
  it("reads criteria from the URL and drops one while keeping the rest", async () => {
    const { result } = renderHook(() => useEntityDirectory("instructor"), {
      wrapper: wrapper("/instructors?city=boston&lesson=private&level=beginner&style=salsa&date=2027-03-16&time=18:30"),
    });
    expect(result.current.search).toMatchObject({
      city: "boston",
      teaching: { audience: "private", level: "beginner", style: "salsa", date: "2027-03-16", time: "18:30" },
    });

    act(() => result.current.removeCriterion("city"));
    await waitFor(() => expect(result.current.search.city).toBe(""));
    expect(result.current.search.teaching).toMatchObject({ audience: "private", level: "beginner", style: "salsa", date: "2027-03-16", time: "18:30" });
    await waitFor(() => expect(fetchEntityDirectory).toHaveBeenLastCalledWith(expect.objectContaining({ city: "", teaching: expect.objectContaining({ level: "beginner" }) })));

    act(() => result.current.removeCriterion("date"));
    await waitFor(() => expect(result.current.search.teaching?.date).toBeUndefined());
    expect(result.current.search.teaching?.time).toBeUndefined();
  });

  it("ignores a time without a date", () => {
    const { result } = renderHook(() => useEntityDirectory("instructor"), { wrapper: wrapper("/instructors?time=18:30") });
    expect(result.current.search.teaching?.time).toBeUndefined();
    expect(result.current.search.city).toBe("new-york-city");
  });
});
