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
  galleryCards,
  galleryCardSources,
  galleryGesture,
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
  const [open, setOpen] = useState(false);
  const [nearby, setNearby] = useState(false);
  const section = useRef<HTMLElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const pointer = useRef<{
    id: number;
    x: number;
    y: number;
    axis: ReturnType<typeof galleryGesture>["axis"];
  } | null>(null);
  const dragged = useRef(false);
  const slides = useMemo(
    () => images.map((image) => gallerySlide(image, locale === "en" ? "en" : "de")),
    [images, locale]
  );
  const count = images.length;
  const cards = galleryCards(position, count);
  const current = cards.find((card) => card.offset === 0)?.index ?? 0;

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
    if (!nearby || open || !count) return;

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
  }, [nearby, open, count, slides, current, images]);

  function move(by: number) {
    setPosition((value) => value + by);
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: "pending" };
    dragged.current = false;
  }

  function handlePointer(event: PointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    const { axis, offset, step } = galleryGesture(
      event.clientX - start.x,
      event.clientY - start.y,
      start.axis
    );
    start.axis = axis;
    dragged.current = axis !== "pending";

    if (event.type === "pointermove") {
      if (axis !== "horizontal" || count < 2) return;
      event.currentTarget.dataset.dragging = "true";
      event.currentTarget.style.setProperty("--drag", Math.max(-120, Math.min(120, offset)) + "px");
      return;
    }

    pointer.current = null;
    delete event.currentTarget.dataset.dragging;
    event.currentTarget.style.removeProperty("--drag");
    if (event.type !== "pointerup") dragged.current = true;
    else if (step && count > 1) move(step);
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
            onLostPointerCapture={handlePointer}
            onPointerCancel={handlePointer}
            onPointerMove={handlePointer}
            onPointerUp={handlePointer}
          >
            {cards.map(({ offset, key, index }) => {
              const center = offset === 0;
              const photo = galleryCardSources(images[index]);
              const label = center
                ? t("gallery.open", { number: index + 1 })
                : t("gallery.show", { number: index + 1 });
              return (
                <button
                  key={key}
                  aria-label={[label, slides[index].alt].filter(Boolean).join(", ")}
                  className={styles.card}
                  data-offset={offset}
                  ref={center ? active : undefined}
                  tabIndex={center ? 0 : -1}
                  type="button"
                  onPointerDown={startDrag}
                  onClick={(event) => {
                    if (event.detail && dragged.current) return;
                    if (center) setOpen(true);
                    else move(offset);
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
              <button aria-label={t("gallery.previous")} type="button" onClick={() => move(-1)} />
              <span aria-atomic="true" aria-live="polite">
                {String(current + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
              </span>
              <button aria-label={t("gallery.next")} type="button" onClick={() => move(1)} />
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
            styles={{
              captionsDescriptionContainer: {
                display: "grid",
                placeItems: "center",
                minHeight: "3.5rem",
                padding: "0.75rem 1rem",
              },
              captionsDescription: { lineHeight: 1.4, margin: 0, textAlign: "center" },
            }}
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
