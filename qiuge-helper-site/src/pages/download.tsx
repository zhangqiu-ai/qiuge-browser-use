import Translate, { translate } from "@docusaurus/Translate";
import Link from "@docusaurus/Link";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import { SeoJsonLd } from "@site/src/components/SeoJsonLd";
import { SiteGlyph } from "@site/src/components/SiteGlyph";
import {
  getReleaseHighlights,
  type SiteCustomFields,
} from "@site/src/data/siteContent";
import {
  getLocalizedPath,
  getSoftwareApplicationStructuredData,
} from "@site/src/data/seo";
import { useState } from "react";

export default function DownloadPage() {
  const { i18n, siteConfig } = useDocusaurusContext();
  const fields = siteConfig.customFields as SiteCustomFields;
  const releases = getReleaseHighlights();
  const [isCopied, setIsCopied] = useState(false);
  const downloadUrl = fields.windowsDownloadRelayPath;
  const title = translate({
    id: "download.meta.title",
    message: "Windows 客户端下载",
  });
  const description = translate({
    id: "download.meta.description",
    message:
      "下载秋割助手当前 Windows 客户端安装包，查看版本号、系统交付方式、安装产物名称以及近期用户可见更新。",
  });
  const locale = i18n.currentLocale;
  const structuredData = getSoftwareApplicationStructuredData({
    siteUrl: siteConfig.url,
    locale,
    pagePath: getLocalizedPath(locale, "/download"),
    description,
    downloadUrl,
    featureList: [
      "Windows 客户端安装包",
      "版本与发布日期同步主仓库发布事实",
      "安装包中转页保留复制链接与手动打开兜底",
    ],
  });
  const copyPromptLabel = translate({
    id: "download.fallback.prompt",
    message: "复制下载链接",
  });

  const copyDirectDownloadUrl = async () => {
    try {
      await navigator.clipboard.writeText(fields.windowsDownloadUrl);
      setIsCopied(true);
    } catch {
      window.prompt(copyPromptLabel, fields.windowsDownloadUrl);
    }
  };

  return (
    <Layout title={title} description={description}>
      <SeoJsonLd data={structuredData} />
      <main className="qg-page">
        <section className="qg-page-hero qg-page-hero--split">
          <div className="qg-container qg-page-hero__grid">
            <div className="qg-page-hero__copy qg-stack-lg">
              <span className="qg-kicker">
                <Translate id="download.hero.kicker">Download</Translate>
              </span>
              <h1 className="qg-page-title">
                <Translate id="download.hero.title">
                  当前主交付产物是 Windows 安装包
                </Translate>
              </h1>
              <p className="qg-page-lead">
                <Translate id="download.hero.description">
                  官网首版把 Windows
                  下载放在首要位置。版本号与安装包命名直接跟随主仓库发布事实，不单独维护第二套版本体系。
                </Translate>
              </p>
            </div>
            <div className="qg-page-hero__visual">
              <div className="qg-visual-card qg-visual-card--compact qg-artifact-card">
                <div className="qg-artifact-card__icon">
                  <SiteGlyph kind="document" />
                </div>
                <div className="qg-artifact-card__copy">
                  <span className="qg-kicker">
                    <Translate id="download.card.kicker">
                      Windows-first
                    </Translate>
                  </span>
                  <h2>{fields.windowsInstallerName}</h2>
                </div>
                <div className="qg-mini-grid">
                  <div className="qg-mini-card">
                    <span className="qg-mini-card__label">
                      <Translate id="download.card.versionLabel">
                        版本
                      </Translate>
                    </span>
                    <strong>{fields.currentVersion}</strong>
                  </div>
                  <div className="qg-mini-card">
                    <span className="qg-mini-card__label">
                      <Translate id="download.card.updatedLabel">
                        发布日期
                      </Translate>
                    </span>
                    <strong>{fields.latestReleaseDate}</strong>
                  </div>
                  <div className="qg-mini-card">
                    <span className="qg-mini-card__label">
                      <Translate id="download.card.artifactLabel">
                        产物命名
                      </Translate>
                    </span>
                    <strong>Setup-&lt;version&gt;.exe</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container">
            <div className="qg-download-card">
              <div className="qg-stack-md">
                <span className="qg-kicker">
                  <Translate id="download.card.kicker">Windows-first</Translate>
                </span>
                <h2>{fields.windowsInstallerName}</h2>
                <p>
                  {translate(
                    {
                      id: "download.card.description",
                      message:
                        "当前版本：{version}。最近一次用户可见更新记录日期：{releaseDate}。",
                    },
                    {
                      releaseDate: fields.latestReleaseDate,
                      version: fields.currentVersion,
                    },
                  )}
                </p>
                <div className="qg-actions">
                  <a
                    className="button button--primary button--lg"
                    href={downloadUrl}
                    target="_self"
                  >
                    <Translate id="download.card.primaryAction">
                      下载 Windows 安装包
                    </Translate>
                  </a>
                  <Link
                    className="button button--secondary button--lg"
                    to={fields.releaseNotesPath}
                  >
                    <Translate id="download.card.secondaryAction">
                      查看最新更新
                    </Translate>
                  </Link>
                </div>
                <div className="qg-download-fallback">
                  <strong>
                    <Translate id="download.fallback.title">
                      如果下载没有开始
                    </Translate>
                  </strong>
                  <p>
                    <Translate id="download.fallback.description">
                      浏览器可能拦截了安装包下载。请复制原始链接到地址栏打开，或手动打开直链。
                    </Translate>
                  </p>
                  <code>{fields.windowsDownloadUrl}</code>
                  <div className="qg-actions">
                    <button
                      className="button button--secondary"
                      onClick={copyDirectDownloadUrl}
                      type="button"
                    >
                      {isCopied ? (
                        <Translate id="download.fallback.copied">
                          已复制
                        </Translate>
                      ) : (
                        <Translate id="download.fallback.copy">
                          复制下载链接
                        </Translate>
                      )}
                    </button>
                    <a
                      className="button button--secondary"
                      href={fields.windowsDownloadUrl}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <Translate id="download.fallback.open">
                        打开原始直链
                      </Translate>
                    </a>
                  </div>
                </div>
              </div>
              <div className="qg-mini-grid">
                <div className="qg-mini-card">
                  <span className="qg-mini-card__label">
                    <Translate id="download.card.versionLabel">版本</Translate>
                  </span>
                  <strong>{fields.currentVersion}</strong>
                </div>
                <div className="qg-mini-card">
                  <span className="qg-mini-card__label">
                    <Translate id="download.card.updatedLabel">
                      发布日期
                    </Translate>
                  </span>
                  <strong>{fields.latestReleaseDate}</strong>
                </div>
                <div className="qg-mini-card">
                  <span className="qg-mini-card__label">
                    <Translate id="download.card.artifactLabel">
                      产物命名
                    </Translate>
                  </span>
                  <strong>QiuGe-Helper-Setup-&lt;version&gt;.exe</strong>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="qg-section qg-section--muted">
          <div className="qg-container">
            <div className="qg-section-heading">
              <span className="qg-kicker">
                <Translate id="download.notes.kicker">What You Get</Translate>
              </span>
              <h2>
                <Translate id="download.notes.title">
                  当前安装包面向哪些运行方式
                </Translate>
              </h2>
            </div>
            <div className="qg-card-grid qg-card-grid--three">
              <article className="qg-card qg-card--compact">
                <h3>
                  <Translate id="download.notes.desktop.title">
                    桌面壳层优先
                  </Translate>
                </h3>
                <p>
                  <Translate id="download.notes.desktop.description">
                    安装包服务的是 Electron
                    桌面应用，不是一个简化版网页壳。工作台切换、会话恢复和文件工作台能力都依赖桌面环境。
                  </Translate>
                </p>
              </article>
              <article className="qg-card qg-card--compact">
                <h3>
                  <Translate id="download.notes.data.title">
                    本地数据与授权
                  </Translate>
                </h3>
                <p>
                  <Translate id="download.notes.data.description">
                    内置数据库、邀请码授权快照和部分工具上下文会保存在本地，适合需要弱联网或离线授权的团队部署方式。
                  </Translate>
                </p>
              </article>
              <article className="qg-card qg-card--compact">
                <h3>
                  <Translate id="download.notes.updates.title">
                    按版本持续增强
                  </Translate>
                </h3>
                <p>
                  <Translate id="download.notes.updates.description">
                    近期版本重点在工具工作区、文件预览与桌面稳定性。官网更新页直接对应用户可见的版本变化。
                  </Translate>
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container">
            <div className="qg-section-heading">
              <span className="qg-kicker">
                <Translate id="download.timeline.kicker">
                  Recent Releases
                </Translate>
              </span>
              <h2>
                <Translate id="download.timeline.title">
                  最近几个版本在强化什么
                </Translate>
              </h2>
            </div>
            <div className="qg-timeline">
              {releases.map((item) => (
                <article key={item.version} className="qg-timeline__item">
                  <div className="qg-timeline__version">v{item.version}</div>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}
