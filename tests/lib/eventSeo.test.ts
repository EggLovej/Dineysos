import { describe, expect, it } from "vitest";

import { eventDescription, eventTitle } from "@/lib/eventSeo";
import type { Event } from "@/types/event";

const event = {
  name: "Expovina Classroom",
  startDate: "2025-10-31T17:00:00Z",
  locationDetails: { city: "Zürich", name: "Expovina", street: "", zip: 8001 },
  descriptionParagraphs: { de: ["Kurz!", "Wein ".repeat(60).trim()], en: ["Short!"] },
} as Event;

describe("eventTitle", () => {
  it("adds the date when the name has no year, so repeated events differ", () => {
    expect(eventTitle(event, "de")).toBe(
      "Expovina Classroom, 31.10.2025 – Weinspiel in Zürich | Dineysos"
    );
  });

  it("does not repeat a year that is already in the name", () => {
    const named = { ...event, name: "Terravigna OLYMPICS - Juli 2025" };
    expect(eventTitle(named, "en")).toBe(
      "Terravigna OLYMPICS - Juli 2025 – Wine game in Zürich | Dineysos"
    );
  });
});

describe("eventDescription", () => {
  it("leads with date and venue", () => {
    expect(eventDescription(event, "en")).toBe("31.10.2025, Expovina. Short!");
  });

  it("cuts long text at a word boundary", () => {
    const result = eventDescription(event, "de");
    expect(result.length).toBeLessThanOrEqual(155);
    expect(result).toMatch(/Wein…$/);
  });

  it("copes with missing paragraphs", () => {
    const bare = { ...event, descriptionParagraphs: undefined } as unknown as Event;
    expect(eventDescription(bare, "de")).toBe("31.10.2025, Expovina.");
  });
});
