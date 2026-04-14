import { useMemo, useState, type ReactNode } from "react";
import {
  AppstoreOutlined,
  CalculatorOutlined,
  ExportOutlined,
  LinkOutlined,
  RocketOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { Button, Input, message } from "antd";
import { useTranslation } from "react-i18next";
import { sysIpc } from "../../ipc/sysIpc";

type DiscoveryCard =
  | {
      key: string;
      type: "internal";
      icon: ReactNode;
      titleKey: string;
      descriptionKey: string;
      actionKey: string;
      targetId: string;
    }
  | {
      key: string;
      type: "external";
      icon: ReactNode;
      titleKey: string;
      descriptionKey: string;
      actionKey: string;
      href: string;
    }
  | {
      key: string;
      type: "coming-soon";
      icon: ReactNode;
      titleKey: string;
      descriptionKey: string;
      actionKey: string;
    };

const formatCalculatorValue = (value: number): string => {
  if (!Number.isFinite(value)) return "0";
  return Number.isInteger(value)
    ? `${value}`
    : `${value.toFixed(4)}`.replace(/0+$/, "").replace(/\.$/, "");
};

export const Discover = () => {
  const { t } = useTranslation();
  const [leftOperand, setLeftOperand] = useState("0");
  const [rightOperand, setRightOperand] = useState("0");
  const [result, setResult] = useState("0");

  const cards = useMemo<DiscoveryCard[]>(
    () => [
      {
        key: "calculator",
        type: "internal",
        icon: <CalculatorOutlined />,
        titleKey: "discover.cards.calculator.title",
        descriptionKey: "discover.cards.calculator.description",
        actionKey: "discover.cards.calculator.action",
        targetId: "discover-calculator",
      },
      {
        key: "downloads",
        type: "external",
        icon: <RocketOutlined />,
        titleKey: "discover.cards.downloads.title",
        descriptionKey: "discover.cards.downloads.description",
        actionKey: "discover.cards.downloads.action",
        href: "http://47.116.21.233:9000/qiuge-helper/",
      },
      {
        key: "toolbox",
        type: "coming-soon",
        icon: <ToolOutlined />,
        titleKey: "discover.cards.toolbox.title",
        descriptionKey: "discover.cards.toolbox.description",
        actionKey: "discover.cards.toolbox.action",
      },
    ],
    [],
  );

  const handleScrollTo = (targetId: string) => {
    document.getElementById(targetId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleOpenExternal = async (href: string) => {
    try {
      await sysIpc.openExternalLink(href);
    } catch (error) {
      console.error("Failed to open discovery link:", error);
      message.error(t("discover.openLinkFailed"));
    }
  };

  const handleCalculate = (
    operator: "add" | "subtract" | "multiply" | "divide",
  ) => {
    const left = Number(leftOperand);
    const right = Number(rightOperand);

    if (Number.isNaN(left) || Number.isNaN(right)) {
      message.warning(t("discover.calculator.invalidNumber"));
      return;
    }

    if (operator === "divide" && right === 0) {
      message.warning(t("discover.calculator.divideByZero"));
      return;
    }

    const value =
      operator === "add"
        ? left + right
        : operator === "subtract"
          ? left - right
          : operator === "multiply"
            ? left * right
            : left / right;

    setResult(formatCalculatorValue(value));
  };

  return (
    <div className="space-y-6 pb-8">
      <section className="theme-discover-hero rounded-[30px] px-7 py-7 md:px-8 md:py-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="theme-discover-pill">
              <AppstoreOutlined />
              <span>{t("discover.hero.eyebrow")}</span>
            </div>
            <div className="space-y-2">
              <h2 className="m-0 text-[30px] font-semibold tracking-[-0.03em] text-[var(--text-primary)] md:text-[38px]">
                {t("discover.hero.title")}
              </h2>
              <p className="m-0 max-w-2xl text-[15px] leading-7 text-[var(--text-secondary)]">
                {t("discover.hero.description")}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {cards.map((card) => (
              <div
                key={card.key}
                className="theme-discover-stat rounded-[24px] px-4 py-4"
              >
                <div className="theme-discover-stat__icon">{card.icon}</div>
                <div className="mt-3 text-[14px] font-medium text-[var(--text-primary)]">
                  {t(card.titleKey)}
                </div>
                <div className="mt-1 text-[12px] leading-6 text-[var(--text-muted)]">
                  {card.type === "coming-soon"
                    ? t("discover.cardStatus.comingSoon")
                    : card.type === "external"
                      ? t("discover.cardStatus.external")
                      : t("discover.cardStatus.builtIn")}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_360px]">
        <div className="theme-discover-panel rounded-[28px] p-5 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="m-0 text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                {t("discover.grid.title")}
              </h3>
              <p className="m-0 mt-2 text-[14px] leading-6 text-[var(--text-secondary)]">
                {t("discover.grid.description")}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => {
              const isComingSoon = card.type === "coming-soon";
              const actionProps =
                card.type === "internal"
                  ? { onClick: () => handleScrollTo(card.targetId) }
                  : card.type === "external"
                    ? { onClick: () => void handleOpenExternal(card.href) }
                    : { disabled: true };

              return (
                <article
                  key={card.key}
                  className="theme-discovery-card rounded-[24px] p-5"
                >
                  <div className="theme-discovery-card__icon">{card.icon}</div>
                  <h4 className="mt-4 mb-0 text-[18px] font-semibold text-[var(--text-primary)]">
                    {t(card.titleKey)}
                  </h4>
                  <p className="mt-2 mb-0 min-h-[72px] text-[13px] leading-6 text-[var(--text-secondary)]">
                    {t(card.descriptionKey)}
                  </p>
                  <Button
                    type={isComingSoon ? "default" : "primary"}
                    className={`mt-5 !h-10 !rounded-full !px-4 ${isComingSoon ? "" : "theme-discovery-card__action"}`}
                    icon={
                      card.type === "external" ? (
                        <ExportOutlined />
                      ) : (
                        <LinkOutlined />
                      )
                    }
                    {...actionProps}
                  >
                    {t(card.actionKey)}
                  </Button>
                </article>
              );
            })}
          </div>
        </div>

        <aside
          id="discover-calculator"
          className="theme-discover-panel rounded-[28px] p-5 md:p-6"
        >
          <div className="flex items-center gap-3">
            <div className="theme-discovery-card__icon">
              <CalculatorOutlined />
            </div>
            <div>
              <h3 className="m-0 text-[18px] font-semibold text-[var(--text-primary)]">
                {t("discover.calculator.title")}
              </h3>
              <p className="m-0 mt-1 text-[13px] leading-6 text-[var(--text-secondary)]">
                {t("discover.calculator.description")}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <label className="block">
              <div className="mb-2 text-[12px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {t("discover.calculator.leftOperand")}
              </div>
              <Input
                value={leftOperand}
                onChange={(event) => setLeftOperand(event.target.value)}
                className="!h-11 !rounded-2xl"
              />
            </label>

            <label className="block">
              <div className="mb-2 text-[12px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
                {t("discover.calculator.rightOperand")}
              </div>
              <Input
                value={rightOperand}
                onChange={(event) => setRightOperand(event.target.value)}
                className="!h-11 !rounded-2xl"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <Button
                className="!h-11 !rounded-2xl"
                onClick={() => handleCalculate("add")}
              >
                {t("discover.calculator.actions.add")}
              </Button>
              <Button
                className="!h-11 !rounded-2xl"
                onClick={() => handleCalculate("subtract")}
              >
                {t("discover.calculator.actions.subtract")}
              </Button>
              <Button
                className="!h-11 !rounded-2xl"
                onClick={() => handleCalculate("multiply")}
              >
                {t("discover.calculator.actions.multiply")}
              </Button>
              <Button
                className="!h-11 !rounded-2xl"
                onClick={() => handleCalculate("divide")}
              >
                {t("discover.calculator.actions.divide")}
              </Button>
            </div>

            <div className="theme-discover-result rounded-[24px] px-4 py-4">
              <div className="text-[12px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {t("discover.calculator.result")}
              </div>
              <div className="mt-3 text-[28px] font-semibold tracking-[-0.04em] text-[var(--text-primary)]">
                {result}
              </div>
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
};
