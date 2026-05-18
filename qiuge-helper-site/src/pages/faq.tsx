import Translate, { translate } from "@docusaurus/Translate";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import { SeoJsonLd } from "@site/src/components/SeoJsonLd";
import { getFAQItems } from "@site/src/data/siteContent";
import { SiteGlyph } from "@site/src/components/SiteGlyph";
import { getFaqPageStructuredData, getLocalizedPath } from "@site/src/data/seo";

export default function FAQPage() {
  const { i18n, siteConfig } = useDocusaurusContext();
  const items = getFAQItems();
  const previewItems = items.slice(0, 4);
  const previewGlyphs = ["desktop", "access", "file", "modules"] as const;
  const title = translate({
    id: "faq.meta.title",
    message: "常见问题",
  });
  const description = translate({
    id: "faq.meta.description",
    message:
      "查看秋割助手当前关于 Windows 客户端、授权方式、文件工作台、模块控制和下载入口的常见问题。",
  });
  const locale = i18n.currentLocale;
  const structuredData = getFaqPageStructuredData(
    siteConfig.url,
    locale,
    getLocalizedPath(locale, "/faq"),
    items,
  );

  return (
    <Layout title={title} description={description}>
      <SeoJsonLd data={structuredData} />
      <main className="qg-page">
        <section className="qg-page-hero qg-page-hero--split">
          <div className="qg-container qg-page-hero__grid">
            <div className="qg-page-hero__copy qg-stack-lg">
              <span className="qg-kicker">FAQ</span>
              <h1 className="qg-page-title">
                <Translate id="faq.hero.title">
                  当前版本最常被问到的问题
                </Translate>
              </h1>
              <p className="qg-page-lead">
                <Translate id="faq.hero.description">
                  这里直接回答平台、授权、文件工作台、模块范围和下载方式，不把路线图塞进 FAQ。
                </Translate>
              </p>
            </div>
            <div className="qg-page-hero__visual">
              <div className="qg-visual-card qg-visual-card--compact qg-topic-panel">
                {previewItems.map((item, index) => (
                  <div key={item.question} className="qg-topic-panel__item">
                    <div className="qg-card__icon">
                      <SiteGlyph kind={previewGlyphs[index] ?? "timeline"} />
                    </div>
                    <strong>{item.question}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container">
            <div className="qg-faq-list">
              {items.map((item) => (
                <article key={item.question} className="qg-faq-item">
                  <h2>{item.question}</h2>
                  <p>{item.answer}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}
