import Translate, { translate } from "@docusaurus/Translate";
import Layout from "@theme/Layout";
import { SiteGlyph } from "@site/src/components/SiteGlyph";
import { getHeroSignals, getScenarioCards } from "@site/src/data/siteContent";

export default function SolutionsPage() {
  const scenarios = getScenarioCards();
  const heroSignals = getHeroSignals();

  return (
    <Layout
      title={translate({ id: "solutions.meta.title", message: "适用场景" })}
      description={translate({
        id: "solutions.meta.description",
        message:
          "查看秋割助手当前更适合哪些制造业务和文件流转场景，以及它为什么适合本地优先和弱联网桌面环境。",
      })}
    >
      <main className="qg-page">
        <section className="qg-page-hero qg-page-hero--split">
          <div className="qg-container qg-page-hero__grid">
            <div className="qg-page-hero__copy qg-stack-lg">
              <span className="qg-kicker">
                <Translate id="solutions.hero.kicker">Solutions</Translate>
              </span>
              <h1 className="qg-page-title">
                <Translate id="solutions.hero.title">
                  更贴近制造业务现实约束的三类使用场景
                </Translate>
              </h1>
              <p className="qg-page-lead">
                <Translate id="solutions.hero.description">
                  当前版本最适合那些既需要任务和业务对象协同，又需要处理本地文件、远端站点、弱网络和桌面长期运行问题的团队。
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
                  如果你在乎这些约束，它会比泛网页系统更贴合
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
                    应用启动欢迎页、会话重试、工作台回滚、本地状态恢复，都是围绕桌面端长时间运行而设计的，而不是一次性打开网页就结束。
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
                    当团队既离不开任务、项目、模具等业务对象，也离不开共享盘、远端站点和格式繁杂的生产文件时，
                    把二者放进同一桌面操作台会更有效率。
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
