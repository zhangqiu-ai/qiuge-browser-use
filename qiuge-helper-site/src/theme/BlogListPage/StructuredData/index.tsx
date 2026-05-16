import { useBlogListPageStructuredData } from "@docusaurus/plugin-content-blog/client";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import type { Props } from "@theme/BlogListPage/StructuredData";
import type { ReactNode } from "react";
import { SeoJsonLd } from "@site/src/components/SeoJsonLd";
import {
  getPublisherStructuredData,
  withArticlePublisher,
} from "@site/src/data/seo";

export default function BlogListPageStructuredData(props: Props): ReactNode {
  const { siteConfig } = useDocusaurusContext();
  const structuredData = useBlogListPageStructuredData(props) as Record<
    string,
    unknown
  >;
  const blogPosts = Array.isArray(structuredData.blogPost)
    ? structuredData.blogPost.map((post) =>
        withArticlePublisher(post as Record<string, unknown>, siteConfig.url),
      )
    : structuredData.blogPost;

  return (
    <SeoJsonLd
      data={{
        ...structuredData,
        blogPost: blogPosts,
        publisher: getPublisherStructuredData(siteConfig.url),
      }}
    />
  );
}
