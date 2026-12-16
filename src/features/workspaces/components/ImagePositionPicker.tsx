import { useId, useRef, type KeyboardEvent, type PointerEvent } from "react";

const POSITION = /^(100|[1-9]?[0-9])% (100|[1-9]?[0-9])%$/;

/** "x% y%" as numbers; an empty or unknown value is the centre. */
function parseImagePosition(value: string | null | undefined): [number, number] {
  const match = POSITION.exec(value ?? "");
  return match ? [Number(match[1]), Number(match[2])] : [50, 50];
}

const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)));

type Props = {
  src: string;
  /** CSS object-position, "x% y%"; empty means centred. */
  value: string;
  onChange: (value: string) => void;
  /** The crop the public page uses: a wide cover or a square portrait. */
  shape: "cover" | "portrait";
  label: string;
  /** Accessible name for the framed image; empty (decorative) by default. */
  alt?: string;
};

/**
 * Drag the photo inside the frame the public page will crop it to, or use the arrow keys.
 * Works with touch, pen and mouse: phones are where most owners edit.
 */
export function ImagePositionPicker({ src, value, onChange, shape, label, alt = "" }: Props) {
  const statusId = useId();
  const [x, y] = parseImagePosition(value);
  const frame = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ id: number; startX: number; startY: number; x: number; y: number; spareX: number; spareY: number } | null>(null);

  const set = (nextX: number, nextY: number) => {
    const next = clamp(nextX) === 50 && clamp(nextY) === 50 ? "" : `${clamp(nextX)}% ${clamp(nextY)}%`;
    if (next !== value) onChange(next);
  };

  // How far the cropped photo overhangs the frame, in pixels, on each axis.
  const spare = (): [number, number] => {
    const box = frame.current!.getBoundingClientRect();
    const naturalWidth = image.current?.naturalWidth || box.width;
    const naturalHeight = image.current?.naturalHeight || box.height;
    const scale = Math.max(box.width / naturalWidth, box.height / naturalHeight);
    return [naturalWidth * scale - box.width, naturalHeight * scale - box.height];
  };

  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const [spareX, spareY] = spare();
    drag.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y, spareX, spareY };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    // Dragging the photo right reveals more of its left side, so the position moves left.
    set(
      d.spareX > 1 ? d.x - ((event.clientX - d.startX) / d.spareX) * 100 : d.x,
      d.spareY > 1 ? d.y - ((event.clientY - d.startY) / d.spareY) * 100 : d.y,
    );
  };
  const end = () => { drag.current = null; };

  const nudge = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 1 : 5;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [x + step, y], ArrowRight: [x - step, y], ArrowUp: [x, y + step], ArrowDown: [x, y - step], Home: [50, 50],
    };
    const target = moves[event.key];
    if (!target) return;
    event.preventDefault();
    set(...target);
  };

  return (
    <div className={`ws-position ws-position--${shape}`}>
      <div
        ref={frame}
        className="ws-position__frame"
        tabIndex={0}
        aria-label={`${label} framing. Drag the photo, or use the arrow keys. Home centres it.`}
        aria-describedby={statusId}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={nudge}
      >
        <img ref={image} src={src} alt={alt} draggable={false} style={{ objectPosition: `${x}% ${y}%` }} />
      </div>
      <div className="ws-position__bar">
        <p id={statusId} className="ws-position__status" aria-live="polite">
          {value ? `Showing ${x}% across, ${y}% down` : "Centred"}
        </p>
        <button type="button" className="desk__action" disabled={!value} onClick={() => onChange("")}>Centre</button>
      </div>
    </div>
  );
}
