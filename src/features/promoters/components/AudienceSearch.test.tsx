import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useState } from "react";
import { AudienceSearch } from "./AudienceSearch";

describe("AudienceSearch", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function Controlled({ onChange = vi.fn(), ...rest }: { onChange?: (v: string) => void; loading?: boolean; matchCount?: number; suggestions?: string[] }) {
    const [value, setValue] = useState("");
    return (
      <AudienceSearch
        {...rest}
        value={value}
        onChange={(v) => {
          setValue(v);
          onChange(v);
        }}
      />
    );
  }

  it("is a controlled input that reports after the debounce", () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText("Search contacts");
    fireEvent.change(input, { target: { value: "an" } });
    expect(input).toHaveValue("an");
    expect(onChange).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(300));
    expect(onChange).toHaveBeenCalledWith("an");
  });

  it("clears immediately and cancels a pending search", () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Search contacts"), { target: { value: "ana" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onChange).toHaveBeenCalledWith("");
    expect(screen.getByLabelText("Search contacts")).toHaveValue("");
    act(() => vi.advanceTimersByTime(500));
    expect(onChange).not.toHaveBeenCalledWith("ana");
  });

  it("clears with Escape from the keyboard", () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText("Search contacts");
    fireEvent.change(input, { target: { value: "x" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("shows a loading indicator and only the supplied match count", () => {
    const { rerender } = render(<AudienceSearch value="" onChange={vi.fn()} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Searching…");
    expect(screen.queryByText(/matches/)).not.toBeInTheDocument();
    rerender(<AudienceSearch value="a" onChange={vi.fn()} matchCount={1} />);
    expect(screen.getByRole("status")).toHaveTextContent("1 match");
    rerender(<AudienceSearch value="a" onChange={vi.fn()} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("gives no-result feedback only for a real empty search", () => {
    const { rerender } = render(<AudienceSearch value="" onChange={vi.fn()} matchCount={0} />);
    expect(screen.queryByText(/No contacts match/)).not.toBeInTheDocument();
    rerender(<AudienceSearch value="zzz" onChange={vi.fn()} matchCount={0} />);
    expect(screen.getByText("No contacts match “zzz”.")).toBeInTheDocument();
    expect(screen.getByLabelText("Search contacts")).toHaveAccessibleDescription("No contacts match “zzz”.");
  });

  it("offers suggestions only when supplied and calls the parent on pick", () => {
    const onSuggestionSelect = vi.fn();
    const { rerender } = render(<AudienceSearch value="" onChange={vi.fn()} />);
    expect(screen.queryByRole("list", { name: "Suggestions" })).not.toBeInTheDocument();
    rerender(<AudienceSearch value="" onChange={vi.fn()} suggestions={["vip", "nyc"]} onSuggestionSelect={onSuggestionSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "nyc" }));
    expect(onSuggestionSelect).toHaveBeenCalledWith("nyc");
  });
});
