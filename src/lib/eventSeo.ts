import type { Event } from "@/types/event";

type Locale = "de" | "en";

const MAX_DESCRIPTION_LENGTH = 155;

function eventDate(event: Event) {
  return new Date(event.startDate).toLocaleDateString("de-CH", { timeZone: "Europe/Zurich" });
}

// Several events share a name ("Expovina Classroom"), so the date is added unless the
// name already carries a year.
export function eventTitle(event: Event, locale: Locale) {
  const name = /\b20\d{2}\b/.test(event.name) ? event.name : `${event.name}, ${eventDate(event)}`;
  const kind = locale === "de" ? "Weinspiel in" : "Wine game in";
  return `${name} – ${kind} ${event.locationDetails.city} | Dineysos`;
}

// The first paragraph alone is often just a teaser ("8 Weine in 4 Runden!"), which is
// too thin and identical across events. Lead with date and venue, then the full text.
export function eventDescription(event: Event, locale: Locale) {
  const text = (event.descriptionParagraphs?.[locale] ?? []).filter(Boolean).join(" ");
  const full = `${eventDate(event)}, ${event.locationDetails.name}. ${text}`.trim();
  if (full.length <= MAX_DESCRIPTION_LENGTH) return full;

  const cut = full.slice(0, MAX_DESCRIPTION_LENGTH - 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}
