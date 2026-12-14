import type { Metadata } from "next";

export const SITE_NAME = "Supasight";
export const DEFAULT_SITE_TITLE = "Supasight — Visual workspace";
export const SITE_DESCRIPTION =
  "A visual workspace for collecting inspiration, organizing ideas, and shaping creative projects.";

export function createPageMetadata(
  title: string,
  description: string,
  noIndex = false,
): Metadata {
  const fullTitle =
    title === DEFAULT_SITE_TITLE ? title : `${title} | ${SITE_NAME}`;

  return {
    title,
    description,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      locale: "en_US",
    },
    twitter: {
      card: "summary",
      title: fullTitle,
      description,
    },
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: false,
          },
        }
      : {}),
  };
}
