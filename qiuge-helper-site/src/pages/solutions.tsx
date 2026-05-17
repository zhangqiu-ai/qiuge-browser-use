import Translate, { translate } from "@docusaurus/Translate";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import { SeoJsonLd } from "@site/src/components/SeoJsonLd";
import { SiteGlyph } from "@site/src/components/SiteGlyph";
import { getHeroSignals, getScenarioCards } from "@site/src/data/siteContent";
import {
  getCollectionPageStructuredData,
  getLocalizedPath,
} from "@site/src/data/seo";

export default function SolutionsPage() {
  const { i18n, siteConfig } = useDocusaurusContext();
  const scenarios = getScenarioCards();
  const heroSignals = getHeroSignals();
  const title = translate({
    id: "solutions.meta.title",
    message: "制造团队与文件协同适用场景",
  });
  const description = translate({
    id: "solutions.meta.description",
    message:
      "查看秋割助手更适合哪些制造团队、文件流转和弱联网桌面场景，以及它在 Windows 环境里的落地方式。",
  });
  const locale = i18n.currentLocale;
  const structuredData = getCollectionPageStructuredData({
    siteUrl: siteConfig.url,
    locale,
    pagePath: getLocalizedPath(locale, "/solutions"),
    title,
    description,
    items: scenarios.map((scenario) => scenario.title),
  });

  return (
    <Layout title={title} description={description}>
      <SeoJsonLd data={structuredData} />
      <main className="qg-page">
        <section className="qg-page-hero qg-page-hero--split">
          <div className="qg-container qg-page-hero__grid">
            <div className="qg-page-hero__copy qg-stack-lg">
              <span className="qg-kicker">
                <Translate id="solutions.hero.kicker">Solutions</Translate>
              </span>
              <h1 className="qg-page-title">
                <Translate id="solutions.hero.title">
                  当前版本最贴近的三类使用场景
                </Translate>
              </h1>
              <p className="qg-page-lead">
                <Translate id="solutions.hero.description">
                  这套产品更适合那些既要处理任务和业务对象，又离不开本地文件、远端站点、弱网络和桌面长期运行的团队。
                </Translate>
              </p>
            </div>
            <div className="qg-page-hero__visual">
              <div className="qg-visual-card qg-visual-card--compact">
                <img
                  alt={translate({
                    id: "solutions.hero.visualAlt",
                    message: "Solution fit illustration",
                  })}
                  className="qg-scene-image"
                  src="/img/qiuge-file-flow.svg"
                />
                <div className="qg-signal-list qg-signal-list--stacked">
                  {heroSignals.map((signal) => (
                    <span key={signal} className="qg-signal-pill">
                      {signal}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container">
            <div className="qg-card-grid qg-card-grid--three">
              {scenarios.map((item) => (
                <article key={item.title} className="qg-card">
                  <div className="qg-card__icon">
                    <SiteGlyph kind={item.icon} />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  <ul className="qg-list">
                    {item.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="qg-section qg-section--muted">
          <div className="qg-container">
            <div className="qg-section-heading">
              <span className="qg-kicker">
                <Translate id="solutions.fit.kicker">Operational Fit</Translate>
              </span>
              <h2>
                <Translate id="solutions.fit.title">
                  这些约束越重，它越容易贴合你的日常流程
                </Translate>
              </h2>
            </div>
            <div className="qg-card-grid qg-card-grid--two">
              <article className="qg-card qg-card--compact">
                <div className="qg-card__icon">
                  <SiteGlyph kind="timeline" />
                </div>
                <h3>
                  <Translate id="solutions.fit.desktop.title">
                    长时运行的桌面流程
                  </Translate>
                </h3>
                <p>
                  <Translate id="solutions.fit.desktop.description">
                    欢迎页、会话重试、工作台回滚和本地状态恢复，都是按桌面端长时间运行来设计的。
                  </Translate>
                </p>
              </article>
              <article className="qg-card qg-card--compact">
                <div className="qg-card__icon">
                  <SiteGlyph kind="sync" />
                </div>
                <h3>
                  <Translate id="solutions.fit.file.title">
                    文件和业务对象并重
                  </Translate>
                </h3>
                <p>
                  <Translate id="solutions.fit.file.description">
                    团队既要处理任务、项目、模具，又要处理共享盘、远端站点和复杂生产文件时，把两条流放进同一桌面操作台会更顺手。
                  </Translate>
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}
