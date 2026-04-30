import { type InputRef, Input } from "antd";
import {
  AppstoreOutlined,
  BarChartOutlined,
  BulbOutlined,
  ClockCircleOutlined,
  DownOutlined,
  EditOutlined,
  FileSearchOutlined,
  LeftOutlined,
  MessageOutlined,
  MoreOutlined,
  PlusOutlined,
  RightOutlined,
  RobotOutlined,
  SearchOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";

import { HighlightText } from "../../components/HighlightText";

type AssistantCard = {
  key: string;
  icon: ReactNode;
};

type SidebarActionKey = "newChat" | "search" | "plugins" | "automations";

type SidebarAction = {
  key: SidebarActionKey;
  icon: ReactNode;
};

type RecentItemKey =
  | "todayProgress"
  | "delayReason"
  | "monthlyData"
  | "weeklyReview"
  | "nextWeekPlan"
  | "priorityAdvice";

const assistantCards: AssistantCard[] = [
  { key: "qa", icon: <MessageOutlined /> },
  { key: "taskAnalysis", icon: <FileSearchOutlined /> },
  { key: "dataInsights", icon: <BarChartOutlined /> },
  { key: "inspiration", icon: <BulbOutlined /> },
];

const sidebarActions: SidebarAction[] = [
  { key: "newChat", icon: <EditOutlined /> },
  { key: "search", icon: <SearchOutlined /> },
  { key: "plugins", icon: <AppstoreOutlined /> },
  { key: "automations", icon: <ClockCircleOutlined /> },
];

const recentItems: RecentItemKey[] = [
  "todayProgress",
  "delayReason",
  "monthlyData",
  "weeklyReview",
  "nextWeekPlan",
  "priorityAdvice",
];

const AI_ASSISTANT_SIDEBAR_WIDTH_STORAGE_KEY = "ai_assistant_sidebar_width";
const AI_ASSISTANT_SIDEBAR_MIN_WIDTH = 138;
const AI_ASSISTANT_SIDEBAR_MAX_WIDTH = 420;
const AI_ASSISTANT_SIDEBAR_DEFAULT_WIDTH = 332;
const AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH = 72;
const AI_ASSISTANT_STAGE_SIDE_INSET = 8;
const AI_ASSISTANT_SIDEBAR_EDGE_HOVER_RANGE = 22;

const clampSidebarWidth = (width: number) =>
  Math.min(
    AI_ASSISTANT_SIDEBAR_MAX_WIDTH,
    Math.max(AI_ASSISTANT_SIDEBAR_MIN_WIDTH, width),
  );

export const AIAssistant = () => {
  const { t } = useTranslation();
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [searchModalKeyword, setSearchModalKeyword] = useState("");
  const [shouldFocusSearch, setShouldFocusSearch] = useState(false);
  const [isSidebarEdgeHovered, setIsSidebarEdgeHovered] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = localStorage.getItem(AI_ASSISTANT_SIDEBAR_WIDTH_STORAGE_KEY);
    const parsedWidth = saved ? Number.parseInt(saved, 10) : NaN;
    return Number.isFinite(parsedWidth)
      ? clampSidebarWidth(parsedWidth)
      : AI_ASSISTANT_SIDEBAR_DEFAULT_WIDTH;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const sidebarSideRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<InputRef | null>(null);
  const resizeStartXRef = useRef(0);
  const resizeStartWidthRef = useRef(sidebarWidth);
  const latestSidebarWidthRef = useRef(sidebarWidth);
  const sidebarResizeRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isSearchModalOpen || !shouldFocusSearch) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      setShouldFocusSearch(false);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isSearchModalOpen, shouldFocusSearch]);

  useEffect(() => {
    latestSidebarWidthRef.current = sidebarWidth;
  }, [sidebarWidth]);

  useEffect(() => {
    localStorage.setItem(
      AI_ASSISTANT_SIDEBAR_WIDTH_STORAGE_KEY,
      sidebarWidth.toString(),
    );
  }, [sidebarWidth]);

  useEffect(() => {
    if (!isResizingSidebar) {
      return;
    }

    const handleMouseMove = (event: MouseEvent) => {
      const delta = event.clientX - resizeStartXRef.current;
      latestSidebarWidthRef.current = clampSidebarWidth(
        resizeStartWidthRef.current + delta,
      );

      if (sidebarResizeRafRef.current !== null) {
        return;
      }

      sidebarResizeRafRef.current = window.requestAnimationFrame(() => {
        setSidebarWidth(latestSidebarWidthRef.current);
        sidebarResizeRafRef.current = null;
      });
    };

    const handleMouseUp = () => {
      if (sidebarResizeRafRef.current !== null) {
        window.cancelAnimationFrame(sidebarResizeRafRef.current);
        sidebarResizeRafRef.current = null;
      }

      setSidebarWidth(latestSidebarWidthRef.current);
      setIsResizingSidebar(false);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      if (sidebarResizeRafRef.current !== null) {
        window.cancelAnimationFrame(sidebarResizeRafRef.current);
        sidebarResizeRafRef.current = null;
      }
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizingSidebar]);

  useEffect(
    () => () => {
      if (sidebarResizeRafRef.current !== null) {
        window.cancelAnimationFrame(sidebarResizeRafRef.current);
      }
    },
    [],
  );

  const filteredRecentItems = useMemo(() => {
    const keyword = searchModalKeyword.trim().toLowerCase();
    if (!keyword) {
      return recentItems;
    }

    return recentItems.filter((item) => {
      const title = t(`aiAssistant.page.recents.${item}.title`).toLowerCase();
      const meta = t(`aiAssistant.page.recents.${item}.meta`).toLowerCase();
      return title.includes(keyword) || meta.includes(keyword);
    });
  }, [searchModalKeyword, t]);

  const openSidebar = () => {
    setIsSidebarExpanded(true);
  };

  const openSearchModal = () => {
    setIsSearchModalOpen(true);
    setShouldFocusSearch(true);
  };

  const handleSidebarAction = (actionKey: SidebarActionKey) => {
    if (actionKey === "search") {
      openSearchModal();
      return;
    }

    if (!isSidebarExpanded) {
      openSidebar();
    }
  };

  const startSidebarResize = (
    event: React.MouseEvent<HTMLDivElement, MouseEvent>,
  ) => {
    if (!isSidebarExpanded) {
      return;
    }

    event.preventDefault();
    resizeStartXRef.current = event.clientX;
    resizeStartWidthRef.current = latestSidebarWidthRef.current;
    setIsResizingSidebar(true);
  };

  const handleStageMouseMove = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!isSidebarExpanded) {
      return;
    }

    const sidebarEdgeX =
      sidebarSideRef.current?.getBoundingClientRect().right ??
      event.currentTarget.getBoundingClientRect().left +
        AI_ASSISTANT_STAGE_SIDE_INSET +
        latestSidebarWidthRef.current;
    const shouldShowEdgeControl =
      Math.abs(event.clientX - sidebarEdgeX) <=
      AI_ASSISTANT_SIDEBAR_EDGE_HOVER_RANGE;

    setIsSidebarEdgeHovered((current) =>
      current === shouldShowEdgeControl ? current : shouldShowEdgeControl,
    );
  };

  const handleStageMouseLeave = () => {
    setIsSidebarEdgeHovered(false);
  };

  const stageStyle = {
    gridTemplateColumns: `${isSidebarExpanded ? sidebarWidth : AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH}px minmax(0, 1fr)`,
    "--ai-assistant-sidebar-width": `${isSidebarExpanded ? sidebarWidth : AI_ASSISTANT_SIDEBAR_COLLAPSED_WIDTH}px`,
  } as CSSProperties;

  return (
    <div
      className={`theme-page theme-page--overview ai-assistant-page${isSidebarExpanded ? " is-expanded" : " is-collapsed"}`}
    >
      <div
        className={`ai-assistant-stage${isResizingSidebar ? " is-resizing" : ""}${isSidebarEdgeHovered ? " is-edge-hovered" : ""}`}
        style={stageStyle}
        onMouseMove={handleStageMouseMove}
        onMouseLeave={handleStageMouseLeave}
      >
        <div className="ai-assistant-stage__side" ref={sidebarSideRef}>
          {isSidebarExpanded ? (
            <aside
              className="ai-assistant-history-panel"
              aria-label={t("aiAssistant.page.sidebar.label")}
            >
              <div className="ai-assistant-history-panel__actions">
                {sidebarActions.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className="ai-assistant-history-panel__action"
                    onClick={() => handleSidebarAction(item.key)}
                  >
                    <span className="ai-assistant-history-panel__action-icon">
                      {item.icon}
                    </span>
                    <span>
                      {t(`aiAssistant.page.sidebar.actions.${item.key}`)}
                    </span>
                  </button>
                ))}
              </div>

              <p className="ai-assistant-history-panel__section-label">
                {t("aiAssistant.page.searchModal.recent")}
              </p>
              <div className="ai-assistant-history-panel__list">
                {recentItems.map((item) => {
                  const isActive = item === "todayProgress";

                  return (
                    <button
                      key={item}
                      type="button"
                      className={`ai-assistant-history-item${isActive ? " is-active" : ""}`}
                    >
                      <span className="ai-assistant-history-item__icon">
                        <MessageOutlined />
                      </span>
                      <span className="ai-assistant-history-item__body">
                        <strong>
                          {t(`aiAssistant.page.recents.${item}.title`)}
                        </strong>
                        <small>
                          {t(`aiAssistant.page.recents.${item}.meta`)}
                        </small>
                      </span>
                      <MoreOutlined className="ai-assistant-history-item__more" />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="ai-assistant-history-panel__settings"
              >
                <SettingOutlined />
                <span>{t("aiAssistant.page.sidebar.settings")}</span>
              </button>
            </aside>
          ) : (
            <div className="ai-assistant-compact-side">
              <aside
                className="ai-assistant-compact-rail"
                aria-label={t("aiAssistant.page.sidebar.label")}
              >
                <button
                  type="button"
                  className="ai-assistant-compact-rail__button ai-assistant-compact-rail__button--expand"
                  onClick={() => openSidebar()}
                  aria-label={t("aiAssistant.page.sidebar.expand")}
                >
                  <RightOutlined />
                </button>

                <div className="ai-assistant-compact-rail__body">
                  {sidebarActions.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className="ai-assistant-compact-rail__button"
                      aria-label={t(
                        `aiAssistant.page.sidebar.actions.${item.key}`,
                      )}
                      onClick={() => handleSidebarAction(item.key)}
                    >
                      {item.icon}
                    </button>
                  ))}
                </div>
              </aside>
            </div>
          )}
        </div>

        {isSidebarExpanded ? (
          <>
            <div
              className={`ai-assistant-sidebar-resizer${isResizingSidebar ? " is-active" : ""}`}
              onMouseDown={startSidebarResize}
              aria-hidden="true"
            />
            <button
              type="button"
              className="ai-assistant-sidebar-edge-toggle"
              aria-label={t("aiAssistant.page.sidebar.collapse")}
              onClick={() => setIsSidebarExpanded(false)}
            >
              <LeftOutlined />
            </button>
          </>
        ) : null}

        <section className="ai-assistant-workspace">
          <div className="ai-assistant-workspace__halo ai-assistant-workspace__halo--top" />
          <div className="ai-assistant-workspace__halo ai-assistant-workspace__halo--bottom" />

          <div className="ai-assistant-overview">
            <section className="ai-assistant-hero">
              <div className="ai-assistant-hero__badge">
                <span className="ai-assistant-hero__badge-core">
                  <RobotOutlined />
                </span>
              </div>

              <div className="ai-assistant-hero__copy">
                <h1>{t("aiAssistant.page.hero.title")}</h1>
                <p>{t("aiAssistant.page.hero.subtitle")}</p>
              </div>
            </section>

            <section
              className="ai-assistant-card-grid"
              aria-label={t("aiAssistant.page.sections.capabilities")}
            >
              {assistantCards.map((card) => (
                <button
                  key={card.key}
                  type="button"
                  className={`ai-assistant-card ai-assistant-card--${card.key}`}
                >
                  <span className="ai-assistant-card__icon">{card.icon}</span>
                  <span className="ai-assistant-card__body">
                    <strong>
                      {t(`aiAssistant.page.cards.${card.key}.title`)}
                    </strong>
                    <span>
                      {t(`aiAssistant.page.cards.${card.key}.description`)}
                    </span>
                  </span>
                  <RightOutlined className="ai-assistant-card__arrow" />
                </button>
              ))}
            </section>
          </div>

          <div className="ai-assistant-bottom">
            <section
              className="ai-assistant-composer"
              aria-label={t("aiAssistant.page.composer.label")}
            >
              <button
                type="button"
                className="ai-assistant-composer__add"
                aria-label={t("aiAssistant.page.composer.add")}
              >
                <PlusOutlined />
              </button>

              <div className="ai-assistant-composer__field">
                <span>{t("aiAssistant.page.composer.placeholder")}</span>
              </div>

              <div className="ai-assistant-composer__actions">
                <button
                  type="button"
                  className="ai-assistant-composer__mode"
                  aria-label={t("aiAssistant.page.composer.mode")}
                >
                  <span>{t("aiAssistant.page.composer.mode")}</span>
                  <DownOutlined />
                </button>

                <button
                  type="button"
                  className="ai-assistant-composer__send"
                  aria-label={t("common.actions.send")}
                >
                  <span>{t("common.actions.send")}</span>
                  <RightOutlined />
                </button>
              </div>
            </section>

            <p className="ai-assistant-disclaimer">
              {t("aiAssistant.page.disclaimer")}
            </p>
          </div>
        </section>
      </div>

      {isSearchModalOpen ? (
        <div
          className="ai-assistant-search-modal__backdrop"
          onClick={() => setIsSearchModalOpen(false)}
        >
          <div
            className="ai-assistant-search-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t("aiAssistant.page.sidebar.searchLabel")}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ai-assistant-search-modal__header">
              <div className="ai-assistant-search-modal__field">
                <Input
                  ref={searchInputRef}
                  value={searchModalKeyword}
                  onChange={(event) =>
                    setSearchModalKeyword(event.target.value)
                  }
                  placeholder={t("aiAssistant.page.searchModal.placeholder")}
                  bordered={false}
                />
              </div>
            </div>

            <div className="ai-assistant-search-modal__shortcut">
              <span>{t("aiAssistant.page.searchModal.commandMenu")}</span>
            </div>

            <p className="ai-assistant-search-modal__label">
              {t("aiAssistant.page.searchModal.recent")}
            </p>

            <div className="ai-assistant-search-modal__list">
              {filteredRecentItems.length > 0 ? (
                filteredRecentItems.map((item, index) => (
                  <button
                    key={`search-${item}`}
                    type="button"
                    className={`ai-assistant-search-modal__item${index === 0 ? " is-active" : ""}`}
                  >
                    <span className="ai-assistant-search-modal__item-icon">
                      <MessageOutlined />
                    </span>
                    <span className="ai-assistant-search-modal__item-body">
                      <strong>
                        <HighlightText
                          text={t(`aiAssistant.page.recents.${item}.title`)}
                          keyword={searchModalKeyword}
                        />
                      </strong>
                    </span>
                    <span className="ai-assistant-search-modal__item-meta">
                      {t("aiAssistant.page.searchModal.source")}
                    </span>
                    <span className="ai-assistant-search-modal__item-shortcut">
                      ⌘{index + 1}
                    </span>
                  </button>
                ))
              ) : (
                <div className="ai-assistant-history-panel__empty">
                  {t("aiAssistant.page.sidebar.empty")}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default AIAssistant;
