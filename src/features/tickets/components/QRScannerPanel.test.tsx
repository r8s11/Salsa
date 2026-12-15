import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { QRScannerPanel } from "./QRScannerPanel";

describe("QRScannerPanel", () => {
  it("gives instructions and a scanning frame", () => {
    render(<QRScannerPanel />);
    expect(screen.getByRole("region", { name: "QR scanner" })).toHaveAccessibleDescription(/Point the camera/);
    expect(screen.getByText("Camera is off")).toBeInTheDocument();
  });

  it("asks for permission and explains a denial with a retry", () => {
    const onRetry = vi.fn();
    const { rerender } = render(<QRScannerPanel state="requesting-permission" />);
    expect(screen.getByRole("status")).toHaveTextContent(/camera permission/);
    rerender(<QRScannerPanel state="permission-denied" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/camera was not allowed/);
    screen.getByRole("button", { name: "Try again" }).click();
    expect(onRetry).toHaveBeenCalled();
  });

  it("says when no camera exists and keeps the manual fallback", () => {
    render(<QRScannerPanel state="camera-unavailable" manualLookup={<input aria-label="Ticket reference" />} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/no usable camera/);
    expect(screen.getByLabelText("Ticket reference")).toBeInTheDocument();
  });

  it("mounts the parent's camera view while scanning and can switch cameras", () => {
    const onSwitchCamera = vi.fn();
    render(<QRScannerPanel state="scanning" cameraSlot={<p>LIVE VIEW</p>} canSwitchCamera onSwitchCamera={onSwitchCamera} />);
    expect(screen.getByText("LIVE VIEW")).toBeInTheDocument();
    screen.getByRole("button", { name: "Switch camera" }).click();
    expect(onSwitchCamera).toHaveBeenCalled();
  });

  it("hides the switch action when the device does not support it", () => {
    render(<QRScannerPanel state="scanning" />);
    expect(screen.queryByRole("button", { name: "Switch camera" })).not.toBeInTheDocument();
    expect(screen.getByText("Camera view")).toBeInTheDocument();
  });

  it("reports a received code and a recoverable error", () => {
    const onRetry = vi.fn();
    const { rerender } = render(<QRScannerPanel state="scan-received" lastScan="T-9" />);
    expect(screen.getByRole("status")).toHaveTextContent("Code received: T-9");
    rerender(<QRScannerPanel state="error" errorMessage="Camera stopped" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Camera stopped");
    screen.getByRole("button", { name: "Try again" }).click();
    expect(onRetry).toHaveBeenCalled();
  });
});
