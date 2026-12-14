import type { GalleryImage } from "@/types/galleryImage";

type GestureAxis = "pending" | "horizontal" | "vertical";

// Once a gesture leaves the tap tolerance it cannot become a click again.
export function galleryGesture(dx: number, dy: number, axis: GestureAxis = "pending") {
  const horizontal = Math.abs(dx) > Math.abs(dy);
  if (axis === "pending" && Math.hypot(dx, dy) > 6) {
    axis = horizontal ? "horizontal" : "vertical";
  }
  const offset = axis === "horizontal" && horizontal ? dx : 0;
  const step = Math.abs(offset) >= 36 ? -Math.sign(offset) : 0;
  return { axis, offset, step };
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
  const description = image.description?.[locale];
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
