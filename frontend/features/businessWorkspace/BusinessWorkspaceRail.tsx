import { useEffect } from "react";
import { Empty, Tooltip, message } from "@/components/ui/antCompat";
import { CloseOutlined } from "@/components/ui/antIconsCompat";
import { useWorkspaceStore } from "../../stores/slice/useWorkspaceStore";
import { MoldWorkspaceTask } from "./MoldWorkspaceTask";
import { ProductWorkspaceTask } from "./ProductWorkspaceTask";
import { QuotationWorkspaceTask } from "./QuotationWorkspaceTask";
import { StyleWorkspaceTask } from "./StyleWorkspaceTask";
import type { BusinessWorkspaceTab } from "./types";
import {
  confirmDiscardBusinessWorkspaceChanges,
  useBusinessWorkspaceStore,
} from "./useBusinessWorkspaceStore";

const getTabLabel = (tab: BusinessWorkspaceTab) => {
  if (tab.title) return tab.title;
  if (tab.mode === "create") {
    if (tab.entity === "style") return "新建款式";
    if (tab.entity === "mold") return "新建模具";
    if (tab.entity === "product") return "新建产品";
    return "新建报价";
  }
  if (tab.entity === "style") return "款式";
  if (tab.entity === "mold") return "模具";
  if (tab.entity === "product") return "产品";
  return "报价";
};

const renderTask = (tab: BusinessWorkspaceTab, active: boolean) => {
  if (tab.entity === "style") return <StyleWorkspaceTask tab={tab} active={active} />;
  if (tab.entity === "mold") return <MoldWorkspaceTask tab={tab} active={active} />;
  if (tab.entity === "product") {
    return <ProductWorkspaceTask tab={tab} active={active} />;
  }
  return <QuotationWorkspaceTask tab={tab} active={active} />;
};

export function BusinessWorkspaceRail() {
  const tabs = useBusinessWorkspaceStore((state) => state.tabs);
  const activeTabId = useBusinessWorkspaceStore((state) => state.activeTabId);
  const setActiveTab = useBusinessWorkspaceStore((state) => state.setActiveTab);
  const closeTab = useBusinessWorkspaceStore((state) => state.closeTab);
  const hasDirtyTabs = useBusinessWorkspaceStore((state) => state.hasDirtyTabs);
  const setRightRailCollapsed = useWorkspaceStore(
    (state) => state.setRightRailCollapsed,
  );
  const rightRailWidth = useWorkspaceStore((state) => state.rightRailWidth);
  const setRightRailWidth = useWorkspaceStore((state) => state.setRightRailWidth);

  useEffect(() => {
    if (!tabs.length) return;
    setRightRailCollapsed(false);
    const activeTab = tabs.find((tab) => tab.id === activeTabId) || tabs[0];
    const minimumWidth = activeTab.entity === "quotation" ? 760 : 560;
    if (rightRailWidth < minimumWidth) {
      setRightRailWidth(minimumWidth);
    }
  }, [
    activeTabId,
    rightRailWidth,
    setRightRailCollapsed,
    setRightRailWidth,
    tabs,
  ]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasDirtyTabs()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasDirtyTabs]);

  if (!tabs.length) {
    return (
      <div className="theme-shell-right-rail__empty">
        <span className="theme-shell-right-rail__empty-title">右侧工作区</span>
        <span className="theme-shell-right-rail__empty-text">
          可在这里同时处理款式、模具、产品和报价任务。
        </span>
      </div>
    );
  }

  const handleCloseTab = (tab: BusinessWorkspaceTab) => {
    if (tab.dirty && !confirmDiscardBusinessWorkspaceChanges()) return;
    const closed = closeTab(tab.id, { force: true });
    if (!closed) message.warning("请先处理未保存内容");
  };

  return (
    <div className="business-workspace-rail">
      <div className="business-workspace-tabs" role="tablist">
        {tabs.map((tab) => {
          const active = tab.id === activeTabId;
          return (
            <button
              key={tab.id}
              type="button"
              className={`business-workspace-tab ${active ? "is-active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              aria-selected={active}
            >
              {tab.dirty ? <span className="business-workspace-tab__dirty" /> : null}
              <span className="business-workspace-tab__label">{getTabLabel(tab)}</span>
              <Tooltip title="关闭">
                <span
                  className="business-workspace-tab__close"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleCloseTab(tab);
                  }}
                >
                  <CloseOutlined />
                </span>
              </Tooltip>
            </button>
          );
        })}
      </div>
      <div className="business-workspace-rail__body">
        {tabs.map((tab) => {
          const active = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              className="business-workspace-rail__task"
              style={{ display: active ? "block" : "none" }}
            >
              {renderTask(tab, active)}
            </div>
          );
        })}
        {!activeTabId ? <Empty description="请选择一个工作区标签" /> : null}
      </div>
    </div>
  );
}
