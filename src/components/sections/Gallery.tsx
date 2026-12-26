import Image from "next/image";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Lightbox } from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";

import {
  type GalleryGesture,
  galleryCards,
  galleryCardSources,
  galleryCardStyle,
  galleryGesture,
  galleryPosition,
  gallerySlide,
  lightboxPadding,
  lightboxSources,
  upcomingCards,
} from "@/lib/gallery";
import styles from "@/styles/sections/Gallery.module.css";
import type { GalleryImage } from "@/types/galleryImage";

// Match the card width in Gallery.module.css for both preloads and displayed cards.
const cardSizes = [
  "(orientation: landscape) and (max-height: 700px) clamp(96px, 70svh - 126px, min(44vw, 46svh))",
  "(max-width: 640px) min(66vw, 282px)",
  "(max-width: 960px) min(44vw, 336px, 46svh)",
  "min(max(336px, 32vw), 46svh, 420px)",
].join(", ");

const captionStyles = {
  captionsDescriptionContainer: {
    display: "grid",
    placeItems: "center",
    minHeight: "3.5rem",
    padding: "0.75rem 1rem",
  },
  captionsDescription: { lineHeight: 1.4, margin: 0, textAlign: "center" },
} as const;

function preloadPhoto({ src, srcSet, sizes }: { src: string; srcSet: string; sizes: string }) {
  const photo = new window.Image();
  photo.fetchPriority = "low";
  photo.sizes = sizes;
  photo.srcset = srcSet;
  photo.src = src;
}

export default function Gallery({ images }: { images: GalleryImage[] }) {
  const { t } = useTranslation("common");
  const { locale } = useRouter();
  const [position, setPosition] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [swipeOnly, setSwipeOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [nearby, setNearby] = useState(false);
  const section = useRef<HTMLElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const pointer = useRef<{
    id: number;
    x: number;
    y: number;
    origin: number;
    spacing: number;
    phase: GalleryGesture;
  } | null>(null);
  const dragged = useRef(false);
  const slides = useMemo(
    () => images.map((image) => gallerySlide(image, locale === "en" ? "en" : "de")),
    [images, locale]
  );
  const count = images.length;
  const centerPosition = Math.round(position);
  const cards = useMemo(
    () =>
      galleryCards(centerPosition, images.length).map((card) => ({
        ...card,
        photo: galleryCardSources(images[card.index]),
      })),
    [centerPosition, images]
  );
  const current = cards.find((card) => card.offset === 0)?.index ?? 0;

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 960px), (pointer: coarse)");
    const update = () => setSwipeOnly(mobile.matches);
    update();
    mobile.addEventListener("change", update);
    return () => mobile.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (connection?.saveData || !section.current || !window.IntersectionObserver) return;

    const observer = new IntersectionObserver(([entry]) => setNearby(entry.isIntersecting), {
      rootMargin: "1200px 0px",
    });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!nearby || open || dragging || !count) return;

    // Skip photos passed over during rapid swipes. The open lightbox manages its own neighbors.
    const timer = window.setTimeout(() => {
      preloadPhoto(lightboxSources(slides[current], window.innerWidth, window.innerHeight));
      // At narrow widths the two hidden cards are already loaded ahead of the visible three.
      if (count >= 5 && window.matchMedia("(max-width: 960px)").matches) return;
      for (const index of upcomingCards(current, count)) {
        preloadPhoto({ ...galleryCardSources(images[index]), sizes: cardSizes });
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [nearby, open, dragging, count, slides, current, images]);

  function move(by: number) {
    setPosition((value) => Math.round(value) + by);
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || !active.current) return;
    // Measure once, independent of how quickly the browser delivers pointer events.
    const width = active.current.offsetWidth;
    const spacing = Math.min(width * 0.75, Math.max(width * 0.61, window.innerWidth * 0.195));
    pointer.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      origin: centerPosition,
      spacing: Math.max(1, spacing),
      phase: "pending",
    };
    dragged.current = false;
  }

  function handlePointer(event: PointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    // Touch capture transfers from the tapped card to the stable fan during a swipe.
    if (event.type === "lostpointercapture" && event.target !== event.currentTarget) return;
    if (event.type === "pointercancel" || event.type === "lostpointercapture") {
      pointer.current = null;
      dragged.current = true;
      setDragging(false);
      setPosition(Math.round);
      return;
    }

    const dx = event.clientX - start.x;
    const phase = galleryGesture(dx, event.clientY - start.y, start.phase);
    const released = event.type === "pointerup";
    if (phase === "horizontal" && count > 1) {
      if (!released && start.phase === "pending") {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      const next = galleryPosition(start.origin, dx, start.spacing);
      setDragging(!released);
      setPosition(released ? Math.round(next) : next);
    }
    start.phase = phase;
    dragged.current = phase !== "pending";
    if (released) pointer.current = null;
  }

  return (
    <section aria-labelledby="gallery-title" className={styles.gallery} id="gallery" ref={section}>
      <h2 id="gallery-title">{t("gallery.heading")}</h2>
      {!count ? (
        <p>{t("gallery.noImages")}</p>
      ) : (
        <>
          <div
            className={styles.fan}
            data-dragging={dragging || undefined}
            onLostPointerCapture={handlePointer}
            onPointerCancel={handlePointer}
            onPointerDown={startDrag}
            onPointerMove={handlePointer}
            onPointerUp={handlePointer}
          >
            {cards.map(({ offset, key, index, photo }) => {
              const center = offset === 0;
              const label = center
                ? t("gallery.open", { number: index + 1 })
                : t("gallery.show", { number: index + 1 });
              return (
                <button
                  key={key}
                  aria-label={[label, slides[index].alt].filter(Boolean).join(", ")}
                  className={styles.card}
                  data-offset={offset}
                  inert={swipeOnly && !center}
                  ref={center ? active : undefined}
                  style={galleryCardStyle(key - position)}
                  tabIndex={center ? 0 : -1}
                  type="button"
                  onClick={(event) => {
                    if (event.detail && dragged.current) return;
                    if (center) setOpen(true);
                    else if (!swipeOnly) move(offset);
                  }}
                  onKeyDown={(event) => {
                    if (count < 2 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
                    event.preventDefault();
                    move(event.key === "ArrowLeft" ? -1 : 1);
                    requestAnimationFrame(() => active.current?.focus({ preventScroll: true }));
                  }}
                >
                  <picture>
                    <source sizes={cardSizes} srcSet={photo.srcSet} />
                    <Image
                      fill
                      unoptimized
                      alt=""
                      className={styles.photo}
                      draggable={false}
                      loading={nearby ? "eager" : "lazy"}
                      src={photo.src}
                    />
                  </picture>
                  {center && (
                    <Image
                      unoptimized
                      alt=""
                      className={styles.flower}
                      draggable={false}
                      height={100}
                      src="/images/icons/flower_high_res.webp"
                      width={100}
                    />
                  )}
                </button>
              );
            })}
          </div>
          {count > 1 && (
            <div className={styles.controls}>
              {!swipeOnly && (
                <button aria-label={t("gallery.previous")} type="button" onClick={() => move(-1)} />
              )}
              <span aria-atomic="true" aria-live="polite">
                {String(current + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
              </span>
              {!swipeOnly && (
                <button aria-label={t("gallery.next")} type="button" onClick={() => move(1)} />
              )}
            </div>
          )}
          <Lightbox
            captions={{ descriptionTextAlign: "center" }}
            carousel={{ finite: count === 1, padding: lightboxPadding, preload: 1 }}
            close={() => setOpen(false)}
            controller={{ closeOnBackdropClick: true }}
            index={current}
            open={open}
            plugins={[Captions]}
            slides={slides}
            styles={captionStyles}
            labels={{
              Previous: t("gallery.previous"),
              Next: t("gallery.next"),
              Close: t("gallery.close"),
            }}
            on={{
              view: ({ index }) => setPosition(index),
              exited: () => active.current?.focus({ preventScroll: true }),
            }}
          />
        </>
      )}
    </section>
  );
}
