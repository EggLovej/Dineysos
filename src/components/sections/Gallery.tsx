import Image from "next/image";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next";
import { useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Lightbox } from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";

import { cardLoader, galleryCards, gallerySlide } from "@/lib/gallery";
import styles from "@/styles/sections/Gallery.module.css";
import type { GalleryImage } from "@/types/galleryImage";

export default function Gallery({ images }: { images: GalleryImage[] }) {
  const { t } = useTranslation("common");
  const { locale } = useRouter();
  const [position, setPosition] = useState(0);
  const [open, setOpen] = useState(false);
  const active = useRef<HTMLButtonElement>(null);
  const pointer = useRef<{ id: number; start: number } | null>(null);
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
    if (!event.isPrimary || event.button !== 0 || count < 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = { id: event.pointerId, start: event.clientX };
    dragged.current = false;
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    const delta = event.clientX - pointer.current.start;
    if (Math.abs(delta) > 6) dragged.current = true;
    if (dragged.current) {
      event.currentTarget.dataset.dragging = "true";
      event.currentTarget.style.setProperty("--drag", Math.max(-120, Math.min(120, delta)) + "px");
    }
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    const delta = event.clientX - pointer.current.start;
    pointer.current = null;
    delete event.currentTarget.dataset.dragging;
    event.currentTarget.style.removeProperty("--drag");
    if (event.type === "pointerup" && Math.abs(delta) >= 36) {
      dragged.current = true;
      move(delta < 0 ? 1 : -1);
    }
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
            onLostPointerCapture={endDrag}
            onPointerCancel={endDrag}
            onPointerMove={drag}
            onPointerUp={endDrag}
          >
            {cards.map(({ offset, key, index }) => {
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
                  <Image
                    fill
                    alt=""
                    className={styles.photo}
                    draggable={false}
                    loader={cardLoader}
                    sizes="(max-width: 640px) 66vw, (max-width: 960px) 44vw, (max-width: 1320px) 32vw, 420px"
                    src={images[index].imageUrl}
                  />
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
