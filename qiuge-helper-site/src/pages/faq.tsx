import Translate, { translate } from "@docusaurus/Translate";
import Layout from "@theme/Layout";
import { getFAQItems } from "@site/src/data/siteContent";

export default function FAQPage() {
  const items = getFAQItems();

  return (
    <Layout
      title={translate({ id: "faq.meta.title", message: "常见问题" })}
      description={translate({
        id: "faq.meta.description",
        message:
          "查看秋割助手当前关于平台优先级、离线授权、文件工作台、模块控制和下载入口的常见问题。",
      })}
    >
      <main className="qg-page">
        <section className="qg-page-hero">
          <div className="qg-container qg-stack-lg">
            <span className="qg-kicker">FAQ</span>
            <h1 className="qg-page-title">
              <Translate id="faq.hero.title">
                围绕当前版本最常被问到的几个问题
              </Translate>
            </h1>
            <p className="qg-page-lead">
              <Translate id="faq.hero.description">
                这里优先回答平台、授权、文件工作台、模块范围和下载方式等事实性问题，不把未来路线图写进
                FAQ。
              </Translate>
            </p>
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
