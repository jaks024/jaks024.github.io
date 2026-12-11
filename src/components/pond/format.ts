import type { Entry } from "@/content";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const month = (d: string) => {
  const [y, m] = d.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
};

// The date label of an entry, such as "Jan 2026 – now".
export const when = (e: Entry) =>
  e.when ?? (e.end ? `${month(e.date)} – ${e.end === "present" ? "now" : month(e.end)}` : month(e.date));

export const host = (href: string) => new URL(href).host;
