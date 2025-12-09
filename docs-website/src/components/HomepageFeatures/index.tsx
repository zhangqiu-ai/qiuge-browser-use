import type { ReactNode } from "react";
import clsx from "clsx";
import Heading from "@theme/Heading";
import styles from "./styles.module.css";
import DocusaurusMountain from "@site/static/img/undraw_docusaurus_mountain.svg";
import DocusaurusTree from "@site/static/img/undraw_docusaurus_tree.svg";
import DocusaurusReact from "@site/static/img/undraw_docusaurus_react.svg";

type FeatureItem = {
  title: string;
  Svg: React.ComponentType<React.ComponentProps<"svg">>;
  description: ReactNode;
};

const FeatureList: FeatureItem[] = [
  {
    title: "统一管理",
    Svg: DocusaurusMountain,
    description: (
      <>
        将所有项目、报价、客户信息集中管理，告别信息散乱的困扰，
        让您的工作更有条理，查找信息更快速。
      </>
    ),
  },
  {
    title: "智能提醒",
    Svg: DocusaurusTree,
    description: (
      <>
        支持循环任务和自定义提醒，及时通知您任务到期和重要更新，
        帮助您不错过任何重要事项，提高工作效率。
      </>
    ),
  },
  {
    title: "数据安全",
    Svg: DocusaurusReact,
    description: (
      <>
        所有数据存储在本地，完全保护您的隐私和数据安全，
        让您安心使用，无需担心数据泄露。
      </>
    ),
  },
];

function Feature({ title, Svg, description }: FeatureItem) {
  return (
    <div className={clsx("col col--4")}>
      <div className="text--center">
        <Svg className={styles.featureSvg} role="img" />
      </div>
      <div className="text--center padding-horiz--md">
        <Heading as="h3">{title}</Heading>
        <p>{description}</p>
      </div>
    </div>
  );
}

export default function HomepageFeatures(): ReactNode {
  return (
    <section className={styles.features}>
      <div className="container">
        <div className="row">
          {FeatureList.map((props, idx) => (
            <Feature key={idx} {...props} />
          ))}
        </div>
      </div>
    </section>
  );
}
