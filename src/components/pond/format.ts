import type { Entry } from "@/content";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const month = (d?: string) => {
  if (!d) return "";
  const [y, m] = d.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
};

// The date label of an entry, such as "Jan 2026 – now". Empty for an entry with no date.
export const when = (e: Entry) =>
  e.when ?? (e.end ? `${month(e.date)} – ${e.end === "present" ? "now" : month(e.end)}` : month(e.date));
