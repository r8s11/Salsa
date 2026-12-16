import { Search, X } from "lucide-react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { LiquidMetalBorder } from "./liquid-metal-border";

export interface EventManagerSearchProps {
  setSearchFocused: Dispatch<SetStateAction<boolean>>;
  searchFocused: boolean;
  searchInput: RefObject<HTMLInputElement | null>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export function EventManagerSearch({
  setSearchFocused,
  searchFocused,
  searchInput,
  searchQuery,
  onSearchChange,
}: EventManagerSearchProps) {
  return (
    <div
      className="calendar-search"
      onFocus={() => setSearchFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setSearchFocused(false);
      }}
    >
      <LiquidMetalBorder active={searchFocused} />
      <button
        type="button"
        className="calendar-search__focus"
        aria-label="Focus event search"
        onClick={() => searchInput.current?.focus()}
      >
        <Search size={18} aria-hidden />
      </button>
      <input
        ref={searchInput}
        type="search"
        aria-label="Search events"
        placeholder="Search events or venues"
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      {searchQuery && (
        <button
          type="button"
          className="calendar-search__clear"
          aria-label="Clear search"
          onClick={() => {
            onSearchChange("");
            searchInput.current?.focus();
          }}
        >
          <X size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}
