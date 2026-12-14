import { describe, expect, it } from "vitest";

import {
  galleryCards,
  galleryCardSources,
  galleryGesture,
  gallerySlide,
  hasGalleryDimensions,
} from "@/lib/gallery";

const photo = {
  _id: "dinner",
  imageUrl: "https://cdn.sanity.io/images/project/production/asset-3000x4000.jpg",
  width: 3000,
  height: 4000,
  description: { de: "Abendessen", en: "Dinner" },
};

describe("gallery", () => {
  it("tolerates small tap movements and suppresses clicks after dragging back", () => {
    expect(galleryGesture(3, 4).axis).toBe("pending");
    const drag = galleryGesture(10, 1);
    expect(drag).toEqual({ axis: "horizontal", offset: 10, step: 0 });
    expect(galleryGesture(0, 0, drag.axis)).toEqual({ axis: "horizontal", offset: 0, step: 0 });
  });

  it("ignores vertical and diagonal drags even when they cross the swipe threshold", () => {
    for (const [dx, dy] of [
      [2, 420],
      [-40, 370],
      [40, -40],
    ]) {
      const gesture = galleryGesture(dx, dy);
      expect(gesture).toEqual({ axis: "vertical", offset: 0, step: 0 });
      expect(galleryGesture(50, 0, gesture.axis).step).toBe(0);
    }
    expect(galleryGesture(50, 100, "horizontal").step).toBe(0);
  });

  it("advances one photo only for a predominantly horizontal swipe of at least 36px", () => {
    expect(galleryGesture(-35, 0).step).toBe(0);
    expect(galleryGesture(-36, 8).step).toBe(1);
    expect(galleryGesture(250, -12).step).toBe(-1);
  });

  it("rejects incomplete or invalid image dimensions before calculating variants", () => {
    expect(hasGalleryDimensions(photo)).toBe(true);
    for (const value of [null, undefined, 0, -1, NaN, Infinity, 1.5]) {
      expect(hasGalleryDimensions({ ...photo, width: value })).toBe(false);
      expect(hasGalleryDimensions({ ...photo, height: value })).toBe(false);
    }
  });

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
    const card = new URL(galleryCardSources(photo).src);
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

  it("advertises each card width once and respects the crop and resolution limits", () => {
    const candidates = galleryCardSources(photo).srcSet.split(", ");
    const widths = candidates.map((candidate) => {
      const [url, descriptor] = candidate.split(" ");
      const width = Number(new URL(url).searchParams.get("w"));
      expect(descriptor).toBe(`${width}w`);
      return width;
    });
    expect(new Set(widths).size).toBe(widths.length);
    expect(Math.max(...widths)).toBe(1200);
    const small = galleryCardSources({ ...photo, width: 480, height: 150 });
    expect(small.srcSet).toBe(`${small.src} 120w`);
    expect(small.src).toContain("w=120&h=150");
  });

  it("does not upscale small originals", () => {
    const slide = gallerySlide({ ...photo, width: 480, height: 640 }, "en");
    expect(slide.srcSet).toEqual([{ src: slide.src, width: 480, height: 640 }]);
    expect(slide.description).toBe("Dinner");
  });
});
