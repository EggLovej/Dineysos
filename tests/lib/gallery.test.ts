import { describe, expect, it } from "vitest";

import { cardLoader, galleryCards, gallerySlide } from "@/lib/gallery";

const photo = {
  _id: "dinner",
  imageUrl: "https://cdn.sanity.io/images/project/production/asset-3000x4000.jpg",
  width: 3000,
  height: 4000,
  description: { de: "Abendessen", en: "Dinner" },
};

describe("gallery", () => {
  it("wraps both ways without remounting the incoming center card", () => {
    const start = galleryCards(0, 15);
    expect(start.map((card) => card.index)).toEqual([13, 14, 0, 1, 2]);
    expect(galleryCards(-1, 15)[2].key).toBe(start[1].key);
    expect(galleryCards(15, 15)[2].index).toBe(0);
  });

  it("keeps short galleries unique and caps the fan at five cards", () => {
    for (const count of [0, 1, 2, 3, 4, 5, 20]) {
      const cards = galleryCards(-11, count);
      expect(cards.length).toBeLessThanOrEqual(5);
      expect(new Set(cards.map(({ index }) => index)).size).toBe(cards.length);
      expect(cards.filter(({ offset }) => !offset)).toHaveLength(count ? 1 : 0);
    }
  });

  it("crops only the card and requests modern formats directly from Sanity", () => {
    const card = new URL(cardLoader({ src: photo.imageUrl, width: 640 }));
    expect(Object.fromEntries(card.searchParams)).toEqual({
      w: "640",
      h: "800",
      fit: "crop",
      auto: "format",
    });
    const slide = gallerySlide(photo, "de");
    expect(slide.description).toBe("Abendessen");
    expect(slide.srcSet.map(({ width }) => width)).toEqual([640, 960, 1440, 2048]);
    expect(slide.srcSet[1].height).toBe(1280);
    expect(slide.src).toContain("fit=max");
    expect(slide.src).not.toContain("&h=");
  });

  it("does not upscale small originals", () => {
    const slide = gallerySlide({ ...photo, width: 480, height: 640 }, "en");
    expect(slide.srcSet).toEqual([{ src: slide.src, width: 480, height: 640 }]);
    expect(slide.description).toBe("Dinner");
  });
});
