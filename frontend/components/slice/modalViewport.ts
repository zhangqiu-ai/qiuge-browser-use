import type { CSSProperties } from "react";
import type { DrawerProps, ModalProps } from "@/components/ui/antCompat";

const MODAL_VIEWPORT_GAP = 24;
const MODAL_MAX_HEIGHT = `calc(100vh - ${MODAL_VIEWPORT_GAP * 2}px)`;

export const constrainedWorkspaceModalStyles: ModalProps["styles"] = {
  header: {
    padding: 0,
    marginBottom: 0,
    borderBottom: "none",
    background: "var(--surface-1)",
    flex: "0 0 auto",
  },
  content: {
    padding: 0,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    background: "var(--surface-1)",
    maxHeight: MODAL_MAX_HEIGHT,
  },
  body: {
    padding: 0,
    display: "flex",
    flexDirection: "column",
    flex: "1 1 auto",
    minHeight: 0,
    overflow: "hidden",
  },
  footer: {
    flex: "0 0 auto",
    marginTop: 0,
  },
};

export const constrainedWorkspaceModalRootStyle: CSSProperties = {
  top: MODAL_VIEWPORT_GAP,
  paddingBottom: 0,
};

export const constrainedWorkspaceScrollAreaStyle: CSSProperties = {
  height: "100%",
  flex: 1,
  minHeight: 0,
  overflowY: "auto",
  overscrollBehavior: "contain",
};

export const formOverlayTitleTextStyle: CSSProperties = {
  fontSize: 22,
  lineHeight: 1.2,
  fontWeight: 700,
  color: "var(--text-primary)",
};

export const overlayActionButtonStyle: CSSProperties = {
  height: 40,
  minWidth: 96,
  borderRadius: 999,
};

export const constrainedFormDrawerStyles: DrawerProps["styles"] = {
  header: {
    padding: "20px 24px",
    borderBottom: "1px solid var(--border-default)",
    background: "var(--surface-1)",
  },
  body: {
    padding: "20px 24px 24px",
    overflowY: "auto",
    overscrollBehavior: "contain",
    background: "var(--surface-1)",
  },
  footer: {
    padding: "16px 24px",
    borderTop: "1px solid var(--border-default)",
    background: "var(--surface-1)",
  },
};
