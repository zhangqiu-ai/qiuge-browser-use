import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

const sidebars: SidebarsConfig = {
  guideSidebar: [
    "intro",
    {
      type: "category",
      label: "快速开始",
      items: ["getting-started"],
    },
    {
      type: "category",
      label: "核心指南",
      items: [
        "access-and-licenses",
        "workbench-navigation",
        "file-workbench",
        "tasks-and-business-modules",
        "cloud-api",
      ],
    },
  ],
};

export default sidebars;
