import { useDoc } from "@docusaurus/plugin-content-docs/client";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { useBaseUrlUtils } from "@docusaurus/useBaseUrl";
import OriginalDocItemMetadata from "@theme-original/DocItem/Metadata";
import type { ReactNode } from "react";
import { SeoJsonLd } from "@site/src/components/SeoJsonLd";
import {
  getLocaleLanguageTag,
  getPublisherStructuredData,
  toAbsoluteSiteUrl,
} from "@site/src/data/seo";

export default function DocItemMetadata(): ReactNode {
  const { assets, frontMatter, metadata } = useDoc();
  const { i18n, siteConfig } = useDocusaurusContext();
  const { withBaseUrl } = useBaseUrlUtils();
  const pageUrl = `${siteConfig.url}${metadata.permalink}`;
  const image = assets.image ?? frontMatter.image;

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    "@id": `${pageUrl}#article`,
    mainEntityOfPage: pageUrl,
    url: pageUrl,
    headline: metadata.title,
    name: metadata.title,
    description: metadata.description ?? metadata.title,
    inLanguage: getLocaleLanguageTag(i18n.currentLocale),
    author: {
      "@id": `${siteConfig.url}/#organization`,
    },
    publisher: getPublisherStructuredData(siteConfig.url),
    isPartOf: {
      "@id": `${siteConfig.url}/#website`,
    },
    ...(metadata.lastUpdatedAt
      ? {
          dateModified: new Date(metadata.lastUpdatedAt).toISOString(),
        }
      : {}),
    ...(image
      ? {
          image: toAbsoluteSiteUrl(withBaseUrl(image), siteConfig.url),
        }
      : {}),
  };

  return (
    <>
      <OriginalDocItemMetadata />
      <SeoJsonLd data={structuredData} />
    </>
  );
}
