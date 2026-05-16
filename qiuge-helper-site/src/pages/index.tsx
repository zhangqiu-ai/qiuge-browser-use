import Link from "@docusaurus/Link";
import Translate, { translate } from "@docusaurus/Translate";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import { SeoJsonLd } from "@site/src/components/SeoJsonLd";
import { SiteGlyph } from "@site/src/components/SiteGlyph";
import {
  getCoreFeatures,
  getHeroSignals,
  getQuickLinks,
  getReleaseHighlights,
  getScenarioCards,
  type SiteCustomFields,
} from "@site/src/data/siteContent";
import {
  getLocalizedPath,
  getOrganizationStructuredData,
  getSoftwareApplicationStructuredData,
  getWebsiteStructuredData,
} from "@site/src/data/seo";

export default function Home() {
  const { i18n, siteConfig } = useDocusaurusContext();
  const fields = siteConfig.customFields as SiteCustomFields;
  const features = getCoreFeatures();
  const releaseHighlights = getReleaseHighlights();
  const scenarios = getScenarioCards();
  const quickLinks = getQuickLinks();
  const heroSignals = getHeroSignals();
  const locale = i18n.currentLocale;
  const title = translate({
    id: "home.meta.title",
    message: "制造业生产管理与文件协同桌面工作台",
  });
  const description = translate({
    id: "home.meta.description",
    message:
      "秋割助手是面向制造团队的 Windows 桌面工作台，覆盖生产管理、任务协同、文件工作台、离线授权、弱联网运行与本地优先交付。",
  });
  const pagePath = getLocalizedPath(locale, "/");
  const structuredData = [
    getOrganizationStructuredData(siteConfig.url),
    getWebsiteStructuredData(siteConfig.url, locale),
    getSoftwareApplicationStructuredData({
      siteUrl: siteConfig.url,
      locale,
      pagePath,
      description,
      downloadUrl: fields.windowsDownloadRelayPath,
      featureList: [
        ...heroSignals,
        ...features.map((feature) => feature.title),
      ],
    }),
  ];

  return (
    <Layout title={title} description={description}>
      <SeoJsonLd data={structuredData} />
      <main className="qg-page">
        <section className="qg-hero">
          <div className="qg-container qg-hero__grid">
            <div className="qg-stack-lg">
              <span className="qg-kicker">
                <Translate id="home.hero.kicker">QiuGe Helper</Translate>
              </span>
              <h1 className="qg-hero__title">
                <Translate id="home.hero.title">
                  面向制造团队的桌面业务工作台
                </Translate>
              </h1>
              <p className="qg-lead">
                <Translate id="home.hero.description">
                  用一个本地优先的 Windows
                  桌面壳层承接生产管理、任务协同、模具与项目管理、文件工作台、
                  邀请码授权和多工作台切换，让业务流、文件流和站点流转回到同一张操作台上。
                </Translate>
              </p>
              <div className="qg-actions">
                <a
                  className="button button--primary button--lg"
                  href={fields.windowsDownloadRelayPath}
                  target="_self"
                >
                  <Translate id="home.hero.primaryAction">
                    下载 Windows 版
                  </Translate>
                </a>
                <Link
                  className="button button--secondary button--lg"
                  to="/product"
                >
                  <Translate id="home.hero.secondaryAction">
                    查看产品能力
                  </Translate>
                </Link>
              </div>
              <div className="qg-signal-list">
                {heroSignals.map((signal) => (
                  <span key={signal} className="qg-signal-pill">
                    {signal}
                  </span>
                ))}
              </div>
            </div>
            <div className="qg-hero__visual">
              <div className="qg-visual-card">
                <div className="qg-window-bar">
                  <span />
                  <span />
                  <span />
                </div>
                <img
                  alt={translate({
                    id: "home.hero.visualAlt",
                    message: "QiuGe Helper workbench illustration",
                  })}
                  className="qg-scene-image"
                  src="/img/qiuge-hero-scene.svg"
                />
                <div className="qg-mini-grid">
                  <div className="qg-mini-card">
                    <span className="qg-mini-card__label">
                      <Translate id="home.hero.versionLabel">
                        当前版本
                      </Translate>
                    </span>
                    <strong>{fields.currentVersion}</strong>
                  </div>
                  <div className="qg-mini-card">
                    <span className="qg-mini-card__label">
                      <Translate id="home.hero.releaseLabel">
                        最近更新
                      </Translate>
                    </span>
                    <strong>{fields.latestReleaseDate}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container">
            <div className="qg-section-heading">
              <span className="qg-kicker">
                <Translate id="home.features.kicker">Capability Map</Translate>
              </span>
              <h2>
                <Translate id="home.features.title">
                  把业务管理、任务推进和文件流转拉回一体化桌面体验
                </Translate>
              </h2>
              <p>
                <Translate id="home.features.description">
                  当前产品能力重点覆盖制造团队常见的任务、项目、模具、产品、客户和文件操作场景，
                  不把未实现模块包装成路线图承诺。
                </Translate>
              </p>
            </div>
            <div className="qg-card-grid qg-card-grid--three">
              {features.map((feature) => (
                <article key={feature.title} className="qg-card">
                  <div className="qg-card__icon">
                    <SiteGlyph kind={feature.icon} />
                  </div>
                  <span className="qg-card__eyebrow">{feature.eyebrow}</span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <ul className="qg-list">
                    {feature.bullets.map((bullet) => (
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
            <div className="qg-story">
              <div className="qg-story__copy">
                <span className="qg-kicker">
                  <Translate id="home.story.kicker">Why It Fits</Translate>
                </span>
                <h2>
                  <Translate id="home.story.title">
                    它不是泛办公
                    SaaS，而是一套贴着制造业务运行方式设计的桌面工作台
                  </Translate>
                </h2>
                <p>
                  <Translate id="home.story.description">
                    统一工作模态、邀请码授权、站点传输、文件工作台和多服务器工作台切换，
                    都是围绕桌面端长期运行、本地数据和业务对象强关联这几个现实约束来设计的。
                  </Translate>
                </p>
                <div className="qg-story__stats">
                  <div className="qg-stat-card">
                    <strong>FTP / FTPS / SFTP</strong>
                    <span>
                      <Translate id="home.story.stat.transfer">
                        同一套工具页完成站点连接、浏览与传输
                      </Translate>
                    </span>
                  </div>
                  <div className="qg-stat-card">
                    <strong>Local-first</strong>
                    <span>
                      <Translate id="home.story.stat.localFirst">
                        应用内置数据库与会话恢复，弱联网也能继续工作
                      </Translate>
                    </span>
                  </div>
                  <div className="qg-stat-card">
                    <strong>Workspace Shell</strong>
                    <span>
                      <Translate id="home.story.stat.workbench">
                        工作台、工具页和发现页在一个桌面壳层中协同
                      </Translate>
                    </span>
                  </div>
                </div>
              </div>
              <div className="qg-story__visual">
                <img
                  alt={translate({
                    id: "home.story.visualAlt",
                    message: "QiuGe Helper file workbench illustration",
                  })}
                  className="qg-scene-image"
                  src="/img/qiuge-file-flow.svg"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container">
            <div className="qg-section-heading">
              <span className="qg-kicker">
                <Translate id="home.scenario.kicker">Scenarios</Translate>
              </span>
              <h2>
                <Translate id="home.scenario.title">
                  三类最贴近当前版本的落地场景
                </Translate>
              </h2>
            </div>
            <div className="qg-card-grid qg-card-grid--three">
              {scenarios.map((scenario) => (
                <article
                  key={scenario.title}
                  className="qg-card qg-card--compact"
                >
                  <div className="qg-card__icon">
                    <SiteGlyph kind={scenario.icon} />
                  </div>
                  <h3>{scenario.title}</h3>
                  <p>{scenario.description}</p>
                  <ul className="qg-list">
                    {scenario.bullets.map((bullet) => (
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
                <Translate id="home.updates.kicker">Latest Updates</Translate>
              </span>
              <h2>
                <Translate id="home.updates.title">
                  最近几个版本主要在把工具工作区和桌面稳定性做深
                </Translate>
              </h2>
              <p>
                <Translate id="home.updates.description">
                  首版官网直接根据现有发布记录整理，不额外包装尚未完成的未来路线。
                </Translate>
              </p>
            </div>
            <div className="qg-timeline">
              {releaseHighlights.map((item) => (
                <article key={item.version} className="qg-timeline__item">
                  <div className="qg-timeline__version">v{item.version}</div>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                </article>
              ))}
            </div>
            <div className="qg-actions">
              <Link
                className="button button--secondary button--lg"
                to={fields.releaseNotesPath}
              >
                <Translate id="home.updates.action">查看最新更新说明</Translate>
              </Link>
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container">
            <div className="qg-section-heading">
              <span className="qg-kicker">
                <Translate id="home.docs.kicker">Docs</Translate>
              </span>
              <h2>
                <Translate id="home.docs.title">
                  用文档把安装、授权、工作台和工具页串成完整上手路径
                </Translate>
              </h2>
            </div>
            <div className="qg-card-grid qg-card-grid--three">
              {quickLinks.map((item) => (
                <Link key={item.title} className="qg-link-card" to={item.href}>
                  <div className="qg-card__icon">
                    <SiteGlyph kind="document" />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container">
            <div className="qg-cta">
              <div>
                <span className="qg-kicker">
                  <Translate id="home.cta.kicker">
                    Windows-first Delivery
                  </Translate>
                </span>
                <h2>
                  <Translate id="home.cta.title">
                    直接进入当前版本，先从 Windows 安装包开始
                  </Translate>
                </h2>
                <p>
                  {translate(
                    {
                      id: "home.cta.description",
                      message:
                        "当前主下载产物是 {installerName}。如果你想先看能力结构，可以先浏览产品页与文档，再决定是否部署到真实团队流程中。",
                    },
                    { installerName: fields.windowsInstallerName },
                  )}
                </p>
              </div>
              <div className="qg-actions">
                <a
                  className="button button--primary button--lg"
                  href={fields.windowsDownloadRelayPath}
                  target="_self"
                >
                  <Translate id="home.cta.primaryAction">
                    下载当前版本
                  </Translate>
                </a>
                <Link
                  className="button button--secondary button--lg"
                  to="/docs/intro"
                >
                  <Translate id="home.cta.secondaryAction">
                    查看使用指南
                  </Translate>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}
