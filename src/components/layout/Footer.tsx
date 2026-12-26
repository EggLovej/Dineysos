import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "next-i18next";

import styles from "@/styles/layout/Footer.module.css";

export default function Footer() {
  const { t } = useTranslation("common");

  return (
    <footer className={styles.footer}>
      <div className={styles.content}>
        <div className={styles.left}>
          <Image
            alt="Dineysos Logo"
            className={styles.logo}
            height={179}
            src="/images/logo/logo.webp"
            width={500}
          />

          <p>© {new Date().getFullYear()} Dineysos Wine & Dine Events</p>
        </div>

        <div className={styles.right}>
          <a
            data-platform="Instagram"
            href="https://www.instagram.com/dineysos/"
            rel="noopener noreferrer"
            target="_blank"
          >
            <Image
              alt="Instagram"
              className={styles.icon}
              height={24}
              src="/images/svg/instagram.svg"
              width={24}
            />
          </a>
          <a
            data-platform="LinkedIn"
            href="https://www.linkedin.com/company/dineysos/posts/?feedView=all"
            rel="noopener noreferrer"
            target="_blank"
          >
            <Image
              alt="LinkedIn"
              className={styles.icon}
              height={24}
              src="/images/svg/linkedin.svg"
              width={24}
            />
          </a>
        </div>

        <nav aria-label={t("legal.navigation")} className={styles.legal}>
          <ul>
            <li>
              <Link href="/events/past">{t("events.past")}</Link>
            </li>
            <li>
              <Link href="/agb">{t("legal.terms.label")}</Link>
            </li>
            <li>
              <Link href="/impressum">{t("legal.imprint.label")}</Link>
            </li>
            <li>
              <Link href="/datenschutz">{t("legal.privacy.label")}</Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
