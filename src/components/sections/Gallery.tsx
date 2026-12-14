import Image from "next/image";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next";
import { useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Lightbox } from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";

import { galleryCards, galleryCardSources, galleryGesture, gallerySlide } from "@/lib/gallery";
import styles from "@/styles/sections/Gallery.module.css";
import type { GalleryImage } from "@/types/galleryImage";

// Match the card width in Gallery.module.css when automatic lazy image sizing is unavailable.
const cardSizes = [
  "auto",
  "(orientation: landscape) and (max-height: 700px) clamp(96px, 70svh - 126px, min(44vw, 46svh))",
  "(max-width: 640px) min(66vw, 282px)",
  "(max-width: 960px) min(44vw, 336px, 46svh)",
  "min(max(336px, 32vw), 46svh, 420px)",
].join(", ");

export default function Gallery({ images }: { images: GalleryImage[] }) {
  const { t } = useTranslation("common");
  const { locale } = useRouter();
  const [position, setPosition] = useState(0);
  const [open, setOpen] = useState(false);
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
    <section aria-labelledby="gallery-title" className={styles.gallery} id="gallery">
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
            carousel={{ finite: count === 1, preload: 1 }}
            close={() => setOpen(false)}
            controller={{ closeOnBackdropClick: true }}
            index={current}
            open={open}
            plugins={[Captions]}
            slides={slides}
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
