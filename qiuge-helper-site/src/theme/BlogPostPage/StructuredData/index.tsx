import { useBlogPostStructuredData } from "@docusaurus/plugin-content-blog/client";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import type { ReactNode } from "react";
import { SeoJsonLd } from "@site/src/components/SeoJsonLd";
import { withArticlePublisher } from "@site/src/data/seo";

type StructuredData = Record<string, unknown>;

export default function BlogPostStructuredData(): ReactNode {
  const { siteConfig } = useDocusaurusContext();
  const structuredData = withArticlePublisher(
    useBlogPostStructuredData() as unknown as StructuredData,
    siteConfig.url,
  );

  return <SeoJsonLd data={structuredData} />;
}
