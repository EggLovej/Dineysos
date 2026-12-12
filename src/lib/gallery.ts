import type { GalleryImage } from "@/types/galleryImage";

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

export function cardLoader({ src, width }: { src: string; width: number }) {
  return rendition(src, Math.min(width, 1200), true);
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
