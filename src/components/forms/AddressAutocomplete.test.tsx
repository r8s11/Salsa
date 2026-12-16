import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import AddressAutocomplete from "./AddressAutocomplete";

const catalog = [
  { slug: "boston", name: "Boston", stateRegion: "MA", countryCode: "US" },
  { slug: "salem-nh", name: "Salem", stateRegion: "NH", countryCode: "US" },
  { slug: "salem-ma", name: "Salem", stateRegion: "MA", countryCode: "US" },
];

/** A controlled host, as a real form would be: it echoes the typed value back. */
function Harness({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <>
      <AddressAutocomplete
        label="Address city"
        catalog={catalog}
        value={value}
        onChange={setValue}
        onSelect={(suggestion) => {
          setPicked(`${suggestion.value.city}, ${suggestion.value.region}`);
          setValue(suggestion.label);
        }}
        hint="Start typing a city."
      />
      <output data-testid="picked">{picked ?? ""}</output>
    </>
  );
}

function setup(initial = "") {
  const view = render(<Harness initial={initial} />);
  const input = screen.getByRole("combobox", { name: "Address city" });
  const picked = () => screen.getByTestId("picked").textContent;
  return { ...view, input, picked };
}

describe("AddressAutocomplete", () => {
  it("wires the combobox attributes to its listbox", () => {
    const { input } = setup();
    expect(input).toHaveAttribute("aria-autocomplete", "list");
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).toHaveAttribute("aria-controls");
    expect(input).toHaveAccessibleDescription("Start typing a city.");
  });

  it("opens a listbox of distinguishable options while typing", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "Salem" } });
    expect(input).toHaveAttribute("aria-expanded", "true");
    const options = screen.getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["Salem, MA", "Salem, NH"]);
  });

  it("moves the active option with arrows and selects it with Enter", () => {
    const { input, picked } = setup();
    fireEvent.change(input, { target: { value: "Salem" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const activeId = input.getAttribute("aria-activedescendant");
    expect(activeId).toBeTruthy();
    expect(document.getElementById(activeId as string)?.textContent).toBe("Salem, NH");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(picked()).toBe("Salem, NH");
    expect(input).toHaveAttribute("aria-expanded", "false");
  });

  it("selects with a click and returns focus to the input", () => {
    const { input, picked } = setup();
    fireEvent.change(input, { target: { value: "Boston" } });
    fireEvent.click(screen.getByRole("option", { name: "Boston, MA" }));
    expect(picked()).toBe("Boston, MA");
    expect(document.activeElement).toBe(input);
  });

  it("closes on Escape without selecting", () => {
    const { input, picked } = setup();
    fireEvent.change(input, { target: { value: "Salem" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(picked()).toBe("");
  });

  it("lets the visitor keep a correction instead of forcing a suggestion", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "Salem, Mass" } });
    expect(input).toHaveValue("Salem, Mass");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("preserves the caller's input id and merges error and hint descriptions", () => {
    render(
      <>
        <p id="address-error">Choose a listed place or keep typing.</p>
        <AddressAutocomplete
          label="Address"
          catalog={catalog}
          value=""
          onChange={() => {}}
          onSelect={() => {}}
          hint="Start typing a city."
          inputProps={{
            id: "event-address",
            "aria-invalid": "true",
            "aria-describedby": "address-error",
          }}
        />
      </>
    );

    const input = screen.getByRole("combobox", { name: "Address" });
    expect(input).toHaveAttribute("id", "event-address");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(
      "Choose a listed place or keep typing. Start typing a city."
    );
  });
});
