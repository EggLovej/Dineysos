import { describe, expect, it } from "vitest";

import {
  galleryCards,
  galleryCardSources,
  galleryCardStyle,
  galleryGesture,
  galleryPosition,
  gallerySlide,
  hasGalleryDimensions,
  lightboxSources,
  upcomingCards,
} from "@/lib/gallery";

const photo = {
  _id: "dinner",
  imageUrl: "https://cdn.sanity.io/images/project/production/asset-3000x4000.jpg",
  width: 3000,
  height: 4000,
  description: { de: "Abendessen", en: "Dinner" },
};

describe("gallery", () => {
  it("removes blank caption edges and preserves intentional line breaks", () => {
    const image = { ...photo, description: { de: "\n  Zürich\nMai 2026  \n", en: " \n" } };
    expect(gallerySlide(image, "de").description).toBe("Zürich\nMai 2026");
    expect(gallerySlide(image, "en").description).toBe("");
  });

  it("preloads only the new cards reached by one move in either direction", () => {
    for (let count = 0; count <= 15; count++) {
      for (let current = 0; current < Math.max(1, count); current++) {
        const mounted = galleryCards(current, count).map(({ index }) => index);
        const neighbors = [-1, 1].flatMap((step) =>
          galleryCards(current + step, count).map(({ index }) => index)
        );
        const expected = new Set(neighbors.filter((index) => !mounted.includes(index)));
        const upcoming = upcomingCards(current, count);
        expect(new Set(upcoming)).toEqual(expected);
        expect(upcoming).toHaveLength(expected.size);
      }
    }
  });

  it("reuses the uncropped lightbox candidates at the viewport's fitted width", () => {
    const slide = gallerySlide(photo, "en");
    const portrait = lightboxSources(slide, 390, 844);
    expect(portrait.sizes).toBe("358px");
    expect(lightboxSources(slide, 1440, 900).sizes).toBe("651px");
    expect(portrait.src).toBe(slide.src);
    expect(portrait.srcSet.split(", ")).toEqual(
      slide.srcSet.map(({ src, width }) => `${src} ${width}w`)
    );
  });

  it("distinguishes taps from horizontal drags and locks vertical scrolling", () => {
    expect(galleryGesture(3, 4, "pending")).toBe("pending");
    expect(galleryGesture(10, 1, "pending")).toBe("horizontal");
    expect(galleryGesture(0, 0, "horizontal")).toBe("horizontal");
    expect(galleryGesture(2, 420, "pending")).toBe("vertical");
    expect(galleryGesture(-40, 370, "pending")).toBe("vertical");
    expect(galleryGesture(40, -40, "pending")).toBe("vertical");
    expect(galleryGesture(50, 0, "vertical")).toBe("vertical");
  });

  it("follows fractional, multi-card and reversed swipes without a one-card limit", () => {
    const origin = 12;
    const spacing = 160;
    expect(galleryPosition(origin, -18, spacing)).toBeCloseTo(12.1125);
    expect(galleryPosition(origin, -40, spacing)).toBe(12.25);
    expect(galleryPosition(origin, -80, spacing)).toBe(12.5);
    expect(galleryPosition(origin, -320, spacing)).toBe(14);
    expect(galleryPosition(origin, 400, spacing)).toBe(9.5);
    expect(galleryPosition(origin, 0, spacing)).toBe(origin);
  });

  it("keeps the incoming card continuous across the last/first boundary", () => {
    for (const direction of [-1, 1]) {
      const origin = direction === 1 ? 12 : 0;
      const incoming = galleryCards(origin, 13).find((card) => card.offset === direction)!;
      const position = galleryPosition(origin, -direction * 120, 160);
      const selected = galleryCards(Math.round(position), 13).find((card) => card.offset === 0)!;
      expect(selected.key).toBe(incoming.key);
      expect(selected.index).toBe(direction === 1 ? 0 : 12);
      expect(galleryCardStyle(selected.key - position)).toEqual(galleryCardStyle(direction * 0.25));
    }
  });

  it("rotates and scales individual cards and reveals the next outer card progressively", () => {
    expect(galleryCardStyle(0).transform).toContain("rotate(0deg) scale(1)");
    expect(galleryCardStyle(-0.5).transform).toContain("rotate(-3deg) scale(0.97)");
    expect(galleryCardStyle(0.5).transform).toContain("rotate(3deg) scale(0.97)");
    expect(galleryCardStyle(1)["--exposure"]).toBe(1);
    expect(galleryCardStyle(-1.5)["--exposure"]).toBe(0.5);
    expect(galleryCardStyle(2)["--exposure"]).toBe(0);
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
