// Cards receive the display start, not the raw database timestamp.
export function formatEventCardStart(start: string) {
  const date = new Date(start.replace(" ", "T"));
  return {
    weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
    day: date.getDate().toString(),
    month: date.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    time: date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }),
  };
}
