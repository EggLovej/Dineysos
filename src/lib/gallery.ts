import type { GalleryImage } from "@/types/galleryImage";

export type GalleryGesture = "pending" | "horizontal" | "vertical" | "turned";

// A swipe turns the fan during pointermove. Hold that decision through pointerup.
export function galleryGesture(dx: number, dy: number, phase: GalleryGesture = "pending") {
  const horizontal = Math.abs(dx) > Math.abs(dy);
  if (phase === "pending" && Math.hypot(dx, dy) > 6) {
    phase = horizontal ? "horizontal" : "vertical";
  }
  if (phase === "horizontal" && horizontal && Math.abs(dx) >= 18) {
    return { phase: "turned" as const, step: -Math.sign(dx) };
  }
  return { phase, step: 0 };
}

export function hasGalleryDimensions(image: {
  width?: number | null;
  height?: number | null;
}): boolean {
  return [image.width, image.height].every(
    (value) => typeof value === "number" && Number.isSafeInteger(value) && value > 0
  );
}

// Keep keys continuous across the last/first boundary so cards slide into place.
export function galleryCards(position: number, count: number) {
  if (!count) return [];
  const radius = count >= 5 ? 2 : count >= 3 ? 1 : 0;
  const offsets =
    count === 2 ? [0, 1] : Array.from({ length: 2 * radius + 1 }, (_, i) => i - radius);
  return offsets.map((offset) => ({
    offset,
    key: position + offset,
    index: (((position + offset) % count) + count) % count,
  }));
}

// The next move can expose one new card on either side of the mounted fan.
export function upcomingCards(current: number, count: number) {
  const mounted = galleryCards(current, count).length;
  if (mounted === count) return [];
  const distance = (mounted + 1) / 2;
  return [...new Set([(current + distance) % count, (current - distance + count) % count])];
}

// Sanity can generate the final browser format and size in one CDN request.
function rendition(src: string, width: number, card: boolean) {
  const url = new URL(src);
  url.searchParams.set("w", String(width));
  if (card) url.searchParams.set("h", String(Math.round(width * 1.25)));
  url.searchParams.set("fit", card ? "crop" : "max");
  url.searchParams.set("auto", "format");
  return url.href;
}

// Only advertise widths the CDN actually returns, including for small originals.
export function galleryCardSources({ imageUrl, width, height }: GalleryImage) {
  const limit = Math.max(1, Math.min(width, Math.floor((height * 4) / 5), 1200));
  const widths = [...[160, 240, 320, 420, 560, 640, 840, 960].filter((w) => w < limit), limit];
  return {
    src: rendition(imageUrl, Math.min(640, limit), true),
    srcSet: widths.map((w) => `${rendition(imageUrl, w, true)} ${w}w`).join(", "),
  };
}

export function gallerySlide(image: GalleryImage, locale: "de" | "en") {
  const { imageUrl, width, height } = image;
  // The lightbox turns newlines into line breaks, including empty lines from the CMS.
  const description = image.description?.[locale]?.trim();
  const maxWidth = Math.min(width, 2048);
  const variants = [...[640, 960, 1440].filter((w) => w < maxWidth), maxWidth];
  return {
    src: rendition(imageUrl, maxWidth, false),
    width,
    height,
    alt: description ?? "",
    description,
    srcSet: variants.map((w) => ({
      src: rendition(imageUrl, w, false),
      width: w,
      height: Math.round((w * height) / width),
    })),
  };
}

export const lightboxPadding = 16;

// Match the lightbox's contain fit so the browser chooses the same responsive image.
export function lightboxSources(
  slide: ReturnType<typeof gallerySlide>,
  viewportWidth: number,
  viewportHeight: number
) {
  const availableHeight = viewportHeight - 2 * lightboxPadding;
  const width = Math.min(
    viewportWidth - 2 * lightboxPadding,
    (availableHeight * slide.width) / slide.height
  );
  return {
    src: slide.src,
    srcSet: slide.srcSet.map(({ src, width }) => `${src} ${width}w`).join(", "),
    sizes: `${Math.max(1, Math.round(width))}px`,
  };
}
