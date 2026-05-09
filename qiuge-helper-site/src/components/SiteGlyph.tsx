import type { ReactNode } from "react";

export type GlyphKind =
  | "access"
  | "command"
  | "desktop"
  | "document"
  | "file"
  | "modules"
  | "sync"
  | "task"
  | "team"
  | "timeline";

type SiteGlyphProps = {
  kind: GlyphKind;
};

const glyphMap: Record<GlyphKind, ReactNode> = {
  access: (
    <path
      d="M12 3l6 3v4c0 4.5-2.6 7.8-6 9-3.4-1.2-6-4.5-6-9V6l6-3zm0 4.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6zm0 6.8c-1.8 0-3.3.9-4.1 2.2h8.2c-.8-1.3-2.3-2.2-4.1-2.2z"
      fill="currentColor"
    />
  ),
  command: (
    <>
      <rect
        x="3"
        y="5"
        width="18"
        height="14"
        rx="3"
        fill="currentColor"
        opacity="0.18"
      />
      <path
        d="M7.5 9.5L10 12l-2.5 2.5M12.5 14.5h4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </>
  ),
  desktop: (
    <>
      <rect
        x="3"
        y="4"
        width="18"
        height="12"
        rx="2.5"
        fill="currentColor"
        opacity="0.16"
      />
      <rect
        x="6.5"
        y="7"
        width="11"
        height="1.6"
        rx="0.8"
        fill="currentColor"
      />
      <rect
        x="6.5"
        y="10.2"
        width="7.5"
        height="1.6"
        rx="0.8"
        fill="currentColor"
        opacity="0.74"
      />
      <path
        d="M10 18.5h4m-5.5 2h7"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </>
  ),
  document: (
    <>
      <path
        d="M8 3.5h6l4 4V20a1.5 1.5 0 01-1.5 1.5h-8A2.5 2.5 0 016 19V5.5A2 2 0 018 3.5z"
        fill="currentColor"
        opacity="0.16"
      />
      <path
        d="M14 3.5V8h4"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      <path
        d="M9 12h6M9 15h6M9 18h4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </>
  ),
  file: (
    <>
      <path
        d="M4 8.5A2.5 2.5 0 016.5 6H10l2 2h5.5A2.5 2.5 0 0120 10.5v6A2.5 2.5 0 0117.5 19h-11A2.5 2.5 0 014 16.5v-8z"
        fill="currentColor"
        opacity="0.18"
      />
      <path
        d="M8 13h8M8 16h5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </>
  ),
  modules: (
    <>
      <rect
        x="4"
        y="4"
        width="6.5"
        height="6.5"
        rx="1.8"
        fill="currentColor"
        opacity="0.18"
      />
      <rect
        x="13.5"
        y="4"
        width="6.5"
        height="6.5"
        rx="1.8"
        fill="currentColor"
        opacity="0.34"
      />
      <rect
        x="4"
        y="13.5"
        width="6.5"
        height="6.5"
        rx="1.8"
        fill="currentColor"
        opacity="0.34"
      />
      <rect
        x="13.5"
        y="13.5"
        width="6.5"
        height="6.5"
        rx="1.8"
        fill="currentColor"
        opacity="0.18"
      />
    </>
  ),
  sync: (
    <>
      <path
        d="M8.5 7.5A5.5 5.5 0 0118 10h2l-3.2 3L13.5 10h2A3.8 3.8 0 009 9.2"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      <path
        d="M15.5 16.5A5.5 5.5 0 016 14H4l3.2-3L10.5 14h-2a3.8 3.8 0 006.5.8"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </>
  ),
  task: (
    <>
      <rect
        x="4"
        y="5"
        width="16"
        height="14"
        rx="3"
        fill="currentColor"
        opacity="0.16"
      />
      <path
        d="M8 9h8M8 13h4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
      <path
        d="M15.5 14.5l1.7 1.8 3.3-4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </>
  ),
  team: (
    <>
      <circle cx="8" cy="10" r="2.5" fill="currentColor" opacity="0.36" />
      <circle cx="15.5" cy="8.5" r="2.2" fill="currentColor" opacity="0.22" />
      <path
        d="M4.5 18c.8-2.2 2.6-3.5 5-3.5S13.7 15.8 14.5 18M13.2 17c.5-1.5 1.7-2.5 3.3-2.8"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </>
  ),
  timeline: (
    <>
      <path
        d="M7 6.5h10M7 12h10M7 17.5h10"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
      <circle cx="5" cy="6.5" r="1.4" fill="currentColor" />
      <circle cx="5" cy="12" r="1.4" fill="currentColor" opacity="0.74" />
      <circle cx="5" cy="17.5" r="1.4" fill="currentColor" opacity="0.5" />
    </>
  ),
};

export function SiteGlyph({ kind }: SiteGlyphProps) {
  return (
    <svg
      aria-hidden="true"
      className="qg-glyph"
      fill="none"
      viewBox="0 0 24 24"
    >
      {glyphMap[kind]}
    </svg>
  );
}
