type StructuredDataObject = Record<string, unknown>;

export const siteAlternateName = "秋割助手";
export const siteName = "QiuGe Helper";
export const siteGithubUrl = "https://github.com/zhangqiu-ai/qiuge-helper";
export const siteLogoPath = "/img/qiuge-mark.svg";
export const siteSocialImagePath = "/img/qiuge-social-card.png";

export function toAbsoluteSiteUrl(target: string, siteUrl: string): string {
  try {
    return new URL(target, siteUrl).href;
  } catch {
    return target;
  }
}

export function getLocaleLanguageTag(locale: string): string {
  if (locale === "zh-Hans") {
    return "zh-Hans";
  }

  if (locale === "en") {
    return "en";
  }

  return locale;
}

export function getLocalizedPath(locale: string, path: string): string {
  if (locale !== "en") {
    return path;
  }

  if (path === "/") {
    return "/en/";
  }

  return `/en${path}`;
}

export function getPublisherStructuredData(
  siteUrl: string,
): StructuredDataObject {
  return {
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: siteName,
    alternateName: siteAlternateName,
    url: siteUrl,
    sameAs: [siteGithubUrl],
    logo: {
      "@type": "ImageObject",
      url: toAbsoluteSiteUrl(siteLogoPath, siteUrl),
    },
  };
}

export function getOrganizationStructuredData(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    ...getPublisherStructuredData(siteUrl),
  };
}

export function getWebsiteStructuredData(siteUrl: string, locale: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: siteName,
    alternateName: siteAlternateName,
    url: siteUrl,
    inLanguage: getLocaleLanguageTag(locale),
    publisher: {
      "@id": `${siteUrl}/#organization`,
    },
  };
}

type SoftwareApplicationOptions = {
  description: string;
  downloadUrl?: string;
  featureList: string[];
  locale: string;
  pagePath: string;
  siteUrl: string;
};

export function getSoftwareApplicationStructuredData({
  description,
  downloadUrl,
  featureList,
  locale,
  pagePath,
  siteUrl,
}: SoftwareApplicationOptions) {
  const pageUrl = toAbsoluteSiteUrl(pagePath, siteUrl);

  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${pageUrl}#software`,
    name: siteName,
    alternateName: siteAlternateName,
    url: pageUrl,
    description,
    inLanguage: getLocaleLanguageTag(locale),
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Manufacturing operations desktop workspace",
    operatingSystem: "Windows",
    image: toAbsoluteSiteUrl(siteSocialImagePath, siteUrl),
    featureList,
    publisher: {
      "@id": `${siteUrl}/#organization`,
    },
    ...(downloadUrl
      ? {
          downloadUrl: toAbsoluteSiteUrl(downloadUrl, siteUrl),
        }
      : {}),
  };
}

type CollectionPageOptions = {
  description: string;
  items: string[];
  locale: string;
  pagePath: string;
  siteUrl: string;
  title: string;
};

export function getCollectionPageStructuredData({
  description,
  items,
  locale,
  pagePath,
  siteUrl,
  title,
}: CollectionPageOptions) {
  const pageUrl = toAbsoluteSiteUrl(pagePath, siteUrl);

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${pageUrl}#collection`,
    name: title,
    url: pageUrl,
    description,
    inLanguage: getLocaleLanguageTag(locale),
    isPartOf: {
      "@id": `${siteUrl}/#website`,
    },
    about: {
      "@type": "SoftwareApplication",
      "@id": `${siteUrl}/#software`,
      name: siteName,
      alternateName: siteAlternateName,
    },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item,
      })),
    },
  };
}

type FAQEntry = {
  answer: string;
  question: string;
};

export function getFaqPageStructuredData(
  siteUrl: string,
  locale: string,
  pagePath: string,
  items: FAQEntry[],
) {
  const pageUrl = toAbsoluteSiteUrl(pagePath, siteUrl);

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${pageUrl}#faq`,
    url: pageUrl,
    inLanguage: getLocaleLanguageTag(locale),
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

function hasStructuredDataAuthor(author: unknown): boolean {
  if (Array.isArray(author)) {
    return author.length > 0;
  }

  return Boolean(
    author &&
      typeof author === "object" &&
      Object.keys(author as Record<string, unknown>).length > 0,
  );
}

export function withArticlePublisher(
  data: StructuredDataObject,
  siteUrl: string,
): StructuredDataObject {
  const author = data.author;

  return {
    ...data,
    author: hasStructuredDataAuthor(author)
      ? author
      : {
          "@type": "Organization",
          "@id": `${siteUrl}/#organization`,
          name: siteName,
          alternateName: siteAlternateName,
          url: siteUrl,
        },
    publisher: getPublisherStructuredData(siteUrl),
  };
}
