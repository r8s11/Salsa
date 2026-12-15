import { useMemo } from "react";
import QRCode from "qrcode";

export interface TicketQRCodeProps {
  /** Opaque payload from the ticket system. Never attendee data. */
  value: string;
  size?: number;
  /** Readable reference shown under the code where the contract allows it. */
  reference?: string;
  state?: "ready" | "expired" | "unavailable";
  label?: string;
}

const QUIET = 4;

export function TicketQRCode({
  value,
  size = 160,
  reference,
  state = "ready",
  label = "Ticket QR code",
}: TicketQRCodeProps) {
  const matrix = useMemo(() => {
    if (state !== "ready" || !value) return null;
    try {
      return QRCode.create(value, { errorCorrectionLevel: "M" }).modules;
    } catch {
      return null;
    }
  }, [value, state]);

  if (!matrix) {
    return (
      <div>
        <p role="img" aria-label={label}>
          QR code {state === "expired" ? "expired" : "not shown"}
        </p>
        {reference && <p>Reference: {reference}</p>}
      </div>
    );
  }

  const total = matrix.size + QUIET * 2;
  const cells: string[] = [];
  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (matrix.data[row * matrix.size + col]) {
        cells.push(`M${col + QUIET} ${row + QUIET}h1v1h-1z`);
      }
    }
  }
  return (
    <figure>
      <svg
        role="img"
        aria-label={label}
        width={size}
        height={size}
        viewBox={`0 0 ${total} ${total}`}
        shapeRendering="crispEdges"
        style={{ background: "#fff" }}
      >
        <rect width={total} height={total} fill="#fff" />
        <path d={cells.join("")} fill="#000" />
      </svg>
      {reference && <figcaption>Reference: {reference}</figcaption>}
    </figure>
  );
}
export default TicketQRCode;
