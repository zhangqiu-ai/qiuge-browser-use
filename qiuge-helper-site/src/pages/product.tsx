import Translate, { translate } from "@docusaurus/Translate";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import { SeoJsonLd } from "@site/src/components/SeoJsonLd";
import { SiteGlyph } from "@site/src/components/SiteGlyph";
import { getCoreFeatures } from "@site/src/data/siteContent";
import {
  getLocalizedPath,
  getSoftwareApplicationStructuredData,
} from "@site/src/data/seo";

export default function ProductPage() {
  const { i18n, siteConfig } = useDocusaurusContext();
  const features = getCoreFeatures();
  const featurePreview = features.slice(0, 3);
  const title = translate({
    id: "product.meta.title",
    message: "产品能力与生产管理模块",
  });
  const description = translate({
    id: "product.meta.description",
    message:
      "查看秋割助手当前版本在生产管理、任务协同、业务模块、文件工作台、离线授权和 Windows 桌面稳定性上的已实现能力。",
  });
  const locale = i18n.currentLocale;
  const structuredData = getSoftwareApplicationStructuredData({
    siteUrl: siteConfig.url,
    locale,
    pagePath: getLocalizedPath(locale, "/product"),
    description,
    featureList: features.map((feature) => feature.title),
  });

  return (
    <Layout title={title} description={description}>
      <SeoJsonLd data={structuredData} />
      <main className="qg-page">
        <section className="qg-page-hero qg-page-hero--split">
          <div className="qg-container qg-page-hero__grid">
            <div className="qg-page-hero__copy qg-stack-lg">
              <span className="qg-kicker">
                <Translate id="product.hero.kicker">Product</Translate>
              </span>
              <h1 className="qg-page-title">
                <Translate id="product.hero.title">
                  当前版本的产品能力，以真实已实现范围为准
                </Translate>
              </h1>
              <p className="qg-page-lead">
                <Translate id="product.hero.description">
                  秋割助手当前并不追求“大而全”的泛办公叙事，而是先把制造业务团队最常用的生产管理、
                  工作台切换、任务协同、对象管理、文件流转和授权边界打磨到可持续使用的桌面体验。
                </Translate>
              </p>
            </div>
            <div className="qg-page-hero__visual">
              <div className="qg-visual-card qg-visual-card--compact">
                <div className="qg-window-bar">
                  <span />
                  <span />
                  <span />
                </div>
                <img
                  alt={translate({
                    id: "product.hero.visualAlt",
                    message: "Product capability overview illustration",
                  })}
                  className="qg-scene-image"
                  src="/img/qiuge-hero-scene.svg"
                />
                <div className="qg-mini-grid">
                  {featurePreview.map((feature) => (
                    <div key={feature.title} className="qg-mini-card">
                      <span className="qg-mini-card__label">
                        {feature.eyebrow}
                      </span>
                      <strong>{feature.title}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container">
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
          <div className="qg-container qg-story qg-story--reverse">
            <div className="qg-story__copy">
              <span className="qg-kicker">
                <Translate id="product.tasks.kicker">
                  Task + Object Flow
                </Translate>
              </span>
              <h2>
                <Translate id="product.tasks.title">
                  任务与业务对象不是分开的两套界面，而是同一工作流中的两种入口
                </Translate>
              </h2>
              <p>
                <Translate id="product.tasks.description">
                  常规任务、循环任务、模具、项目、产品、客户等对象都在统一桌面壳层内组织，
                  详情查看和编辑优先收敛到同一工作模态，减少“列表页 + 详情弹窗 +
                  编辑抽屉”的重复切换。
                </Translate>
              </p>
              <ul className="qg-list qg-list--dense">
                <li>
                  <Translate id="product.tasks.point.readonly">
                    双击进入只读详情，顶部按钮原地切换编辑
                  </Translate>
                </li>
                <li>
                  <Translate id="product.tasks.point.related">
                    关联产品、模具等对象在同一模态内切换查看
                  </Translate>
                </li>
                <li>
                  <Translate id="product.tasks.point.permissions">
                    模块可见性、路由和接口权限都服从后端授权结果
                  </Translate>
                </li>
              </ul>
            </div>
            <div className="qg-story__visual">
              <img
                alt={translate({
                  id: "product.tasks.visualAlt",
                  message: "Task and module flow illustration",
                })}
                className="qg-scene-image"
                src="/img/qiuge-hero-scene.svg"
              />
            </div>
          </div>
        </section>

        <section className="qg-section">
          <div className="qg-container qg-story">
            <div className="qg-story__copy">
              <span className="qg-kicker">
                <Translate id="product.tools.kicker">Tool Workspace</Translate>
              </span>
              <h2>
                <Translate id="product.tools.title">
                  文件助手与局域网助手正在成为桌面端的第二操作台
                </Translate>
              </h2>
              <p>
                <Translate id="product.tools.description">
                  工具工作区从“预览入口”扩展到了更完整的文件工作台：本地文件、收藏、远端目录、
                  传输队列、同步浏览和应用内编辑在一个空间中完成。
                </Translate>
              </p>
              <div className="qg-mini-grid">
                <div className="qg-mini-card">
                  <span className="qg-mini-card__label">Preview</span>
                  <strong>PDF / Excel / Word / JSON / Media</strong>
                </div>
                <div className="qg-mini-card">
                  <span className="qg-mini-card__label">Transport</span>
                  <strong>FTP / FTPS / SFTP</strong>
                </div>
                <div className="qg-mini-card">
                  <span className="qg-mini-card__label">Local-first</span>
                  <strong>
                    <Translate id="product.tools.localFirst">
                      远端写回前保留本地工作副本
                    </Translate>
                  </strong>
                </div>
              </div>
            </div>
            <div className="qg-story__visual">
              <img
                alt={translate({
                  id: "product.tools.visualAlt",
                  message: "File workbench illustration",
                })}
                className="qg-scene-image"
                src="/img/qiuge-file-flow.svg"
              />
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}
