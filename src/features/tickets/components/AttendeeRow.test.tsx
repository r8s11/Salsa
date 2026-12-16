import type { ReactElement } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AttendeeRow } from "./AttendeeRow";

const wrap = (ui: ReactElement) => render(<table><tbody>{ui}</tbody></table>);

describe("AttendeeRow", () => {
  it("shows permitted fields with the shared status badge", () => {
    wrap(
      <AttendeeRow
        name="Ana"
        email="ana@example.com"
        ticketType="VIP"
        registration="confirmed"
        attendance="checked-in"
        timestampLabel="Checked in 9:12 PM"
      />
    );
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("ana@example.com")).toBeInTheDocument();
    expect(screen.getByText("VIP")).toBeInTheDocument();
    expect(screen.getByText("Checked in")).toBeInTheDocument();
    expect(screen.getByText("Checked in 9:12 PM")).toBeInTheDocument();
  });

  it("renders nothing outside its contract", () => {
    wrap(<AttendeeRow name="Ana" registration="confirmed" />);
    expect(screen.queryByText(/payment|card|notes/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole("cell")).toHaveLength(5);
  });

  it("drops the extra columns in a compact layout", () => {
    wrap(
      <AttendeeRow
        name="Ana"
        email="ana@example.com"
        ticketType="VIP"
        timestampLabel="9 PM"
        compact
        registration="confirmed"
      />
    );
    expect(screen.queryByText("ana@example.com")).not.toBeInTheDocument();
    expect(screen.getByText("Registered")).toBeInTheDocument();
  });

  it("offers selection and actions as slots", () => {
    const onSelect = vi.fn();
    const onAction = vi.fn();
    wrap(
      <AttendeeRow
        name="Ana"
        selected={false}
        onSelect={onSelect}
        actions={[{ label: "Check in", onAction }]}
      />
    );
    fireEvent.click(screen.getByLabelText("Select Ana"));
    fireEvent.click(screen.getByRole("button", { name: "Check in" }));
    expect(onSelect).toHaveBeenCalled();
    expect(onAction).toHaveBeenCalled();
    expect(screen.getByRole("row")).toHaveAttribute("aria-selected", "false");
  });

  it("keeps a long name whole", () => {
    const long = "María de los Ángeles Fernández y González del Valle";
    wrap(<AttendeeRow name={long} />);
    expect(screen.getByText(long)).toHaveAttribute("title", long);
  });
});
