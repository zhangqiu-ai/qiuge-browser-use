import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const Icon = ({ children, ...props }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...props}
  >
    {children}
  </svg>
);

export const PlusOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

export const MinusOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 12h14" />
  </Icon>
);

export const BorderOutlined = (props: IconProps) => (
  <Icon {...props}>
    <rect x="5" y="5" width="14" height="14" />
  </Icon>
);

export const BlockOutlined = (props: IconProps) => (
  <Icon {...props}>
    <rect x="8" y="4" width="12" height="12" />
    <rect x="4" y="8" width="12" height="12" />
  </Icon>
);

export const EditOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="m16 3 5 5L8 21H3v-5L16 3Z" />
  </Icon>
);

export const DeleteOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15" />
  </Icon>
);

export const MinusCircleOutlined = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8 12h8" />
  </Icon>
);

export const FilterOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 5h16l-6 7v5l-4 2v-7L4 5Z" />
  </Icon>
);

export const SortAscendingOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 7h9M4 12h6M4 17h3M17 17V5m0 0-3 3m3-3 3 3" />
  </Icon>
);

export const SortDescendingOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4 7h3M4 12h6M4 17h9M17 5v12m0 0-3-3m3 3 3-3" />
  </Icon>
);

export const ClearOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 5l14 14M19 5 5 19" />
  </Icon>
);

export const SearchOutlined = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="m16 16 4 4" />
  </Icon>
);

export const CheckOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="m5 12 4 4L19 6" />
  </Icon>
);

export const ArrowLeftOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M19 12H5m7-7-7 7 7 7" />
  </Icon>
);

export const CloseOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Icon>
);

export const ReloadOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" />
  </Icon>
);

export const CopyOutlined = (props: IconProps) => (
  <Icon {...props}>
    <rect x="9" y="9" width="10" height="10" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </Icon>
);

export const UploadOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 16V4m0 0-4 4m4-4 4 4M4 20h16" />
  </Icon>
);

export const DownloadOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 4v12m0 0 4-4m-4 4-4-4M4 20h16" />
  </Icon>
);

export const EyeOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);

export const HistoryOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5M12 7v6l4 2" />
  </Icon>
);

export const SaveOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M5 3h12l2 2v16H5V3Z" />
    <path d="M8 3v6h8V3M8 21v-7h8v7" />
  </Icon>
);

export const AppstoreOutlined = (props: IconProps) => (
  <Icon {...props}>
    <rect x="4" y="4" width="6" height="6" />
    <rect x="14" y="4" width="6" height="6" />
    <rect x="4" y="14" width="6" height="6" />
    <rect x="14" y="14" width="6" height="6" />
  </Icon>
);

export const BugOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8 2l1.8 3M16 2l-1.8 3M7 9H3M21 9h-4M7 15H3M21 15h-4" />
    <path d="M8 6h8v9a4 4 0 0 1-8 0V6Z" />
    <path d="M12 6v13" />
  </Icon>
);

export const CalendarOutlined = (props: IconProps) => (
  <Icon {...props}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </Icon>
);

export const PauseCircleOutlined = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M10 9v6M14 9v6" />
  </Icon>
);

export const PlayCircleOutlined = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="m10 8 6 4-6 4V8Z" />
  </Icon>
);

export const SettingOutlined = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2 3-.08-.02a1.7 1.7 0 0 0-1.94-.35 1.7 1.7 0 0 0-1 1.55V21h-5v-.1a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.94.35l-.08.02-2-3 .06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3v-4h.05A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2-3 .08.02a1.7 1.7 0 0 0 1.94.35 1.7 1.7 0 0 0 1-1.55V3h5v.1a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.94-.35l.08-.02 2 3-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.55 1H21v4h-.05A1.7 1.7 0 0 0 19.4 15Z" />
  </Icon>
);

export const InfoCircleOutlined = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </Icon>
);

export const ClockCircleOutlined = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
);

export const FieldTimeOutlined = ClockCircleOutlined;

export const TagsOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M20 10 12 2H4v8l8 8 8-8Z" />
    <circle cx="8" cy="6" r="1" />
  </Icon>
);

export const RollbackOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10a6 6 0 0 1 0 12h-2" />
  </Icon>
);

export const StarOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2 7.5 14 3 9.6l6.2-.9L12 3Z" />
  </Icon>
);

export const StarFilled = (props: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2 7.5 14 3 9.6l6.2-.9L12 3Z" />
  </svg>
);

export const FileTextOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
    <path d="M14 2v6h6M8 13h8M8 17h6" />
  </Icon>
);

export const AuditOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M9 11h6M9 15h4" />
    <path d="M6 3h9l3 3v15H6V3Z" />
    <path d="M15 3v4h4" />
    <path d="m8 19 2 2 4-4" />
  </Icon>
);

export const PaperClipOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="m21 8.5-9.8 9.8a5 5 0 0 1-7.1-7.1l10-10a3.5 3.5 0 0 1 5 5l-10 10a2 2 0 1 1-2.8-2.8l9.5-9.5" />
  </Icon>
);

export const ToolOutlined = (props: IconProps) => (
  <Icon {...props}>
    <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.8 2.8-2-2 2.8-2.8Z" />
  </Icon>
);

export const UserOutlined = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </Icon>
);
