import Head from "next/head";
import { useRouter } from "next/router";

type SeoHeadProps = {
  title: { de: string; en: string };
  description: { de: string; en: string };
  imageUrl?: string;
  /** Keep the page out of search engines (error and feedback pages). */
  noindex?: boolean;
};

const SITE_URL = "https://dineysos.com";

// The default locale (de) lives at the root, every other locale under its prefix.
export function localizedUrl(locale: "de" | "en", path: string) {
  const cleanPath = path === "/" ? "" : path;
  return locale === "de" ? `${SITE_URL}${cleanPath || "/"}` : `${SITE_URL}/${locale}${cleanPath}`;
}

// asPath never carries the locale prefix, but it does carry query strings and
// hashes, which must not end up in canonical or alternate URLs.
export function cleanPath(asPath: string) {
  return asPath.split(/[?#]/)[0] || "/";
}

export default function SeoHead({
  title,
  description,
  imageUrl = `${SITE_URL}/images/icons/og-default.png`,
  noindex = false,
}: SeoHeadProps) {
  const { locale, asPath } = useRouter();
  const safeLocale = locale === "de" ? "de" : "en";

  const path = cleanPath(asPath);
  const url = localizedUrl(safeLocale, path);

  const localizedTitle = title[safeLocale];
  const localizedDescription = description[safeLocale];

  return (
    <Head>
      <title>{localizedTitle}</title>
      <meta content={localizedDescription} name="description" />
      <meta content="width=device-width, initial-scale=1" name="viewport" />
      <meta charSet="utf-8" />
      <meta content={safeLocale} httpEquiv="Content-Language" />
      <link href="/favicon.ico" rel="icon" />

      {/* SEO Indexing */}
      <meta content={noindex ? "noindex, follow" : "index, follow"} name="robots" />

      {/* Open Graph */}
      <meta content="website" property="og:type" />
      <meta content={localizedTitle} property="og:title" />
      <meta content={localizedDescription} property="og:description" />
      <meta content={imageUrl} property="og:image" />
      <meta content={url} property="og:url" />
      <meta content="Dineysos" property="og:site_name" />
      <meta content={safeLocale === "de" ? "de_CH" : "en_US"} property="og:locale" />

      {/* Twitter */}
      <meta content="summary_large_image" name="twitter:card" />
      <meta content={localizedTitle} name="twitter:title" />
      <meta content={localizedDescription} name="twitter:description" />
      <meta content={imageUrl} name="twitter:image" />

      {/* Canonical: the URL of this page in the current locale */}
      {!noindex && <link href={url} rel="canonical" />}

      {/* Hreflang: one entry per locale plus x-default pointing at the default locale */}
      {!noindex && <link href={localizedUrl("de", path)} hrefLang="de" rel="alternate" />}
      {!noindex && <link href={localizedUrl("en", path)} hrefLang="en" rel="alternate" />}
      {!noindex && <link href={localizedUrl("de", path)} hrefLang="x-default" rel="alternate" />}
    </Head>
  );
}
