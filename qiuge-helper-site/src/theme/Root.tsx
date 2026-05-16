import React, { useEffect } from "react";
import { useLocation } from "@docusaurus/router";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import type { SiteCustomFields } from "@site/src/data/siteContent";

type RootProps = {
  children: React.ReactNode;
};

type ModelContextToolDefinition = {
  annotations?: {
    readOnlyHint?: boolean;
    untrustedContentHint?: boolean;
  };
  description: string;
  execute: (input: Record<string, unknown>) => Promise<unknown> | unknown;
  inputSchema?: Record<string, unknown>;
  name: string;
  title: string;
};

type ModelContextRegisterOptions = {
  signal?: AbortSignal;
};

type AgentNavigator = Navigator & {
  modelContext?: {
    registerTool: (
      tool: ModelContextToolDefinition,
      options?: ModelContextRegisterOptions,
    ) => void;
  };
};

function patchLocaleDropdownLinks() {
  const localeLinks = document.querySelectorAll<HTMLAnchorElement>(
    ".navbar .dropdown__menu a[lang]",
  );

  for (const link of localeLinks) {
    const href = link.getAttribute("href");
    if (!href) {
      continue;
    }

    link.removeAttribute("target");
    link.removeAttribute("rel");

    if (link.dataset.qgLocalePatched === "true") {
      continue;
    }

    link.dataset.qgLocalePatched = "true";
    link.addEventListener("click", (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      event.preventDefault();
      window.location.assign(href);
    });
  }
}

export default function Root({ children }: RootProps) {
  const location = useLocation();
  const { siteConfig } = useDocusaurusContext();
  const fields = siteConfig.customFields as SiteCustomFields;

  useEffect(() => {
    patchLocaleDropdownLinks();

    const observer = new MutationObserver(() => {
      patchLocaleDropdownLinks();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
    };
  }, [location.pathname]);

  useEffect(() => {
    const agentNavigator = navigator as AgentNavigator;

    if (
      typeof window === "undefined" ||
      !("modelContext" in agentNavigator) ||
      typeof agentNavigator.modelContext?.registerTool !== "function"
    ) {
      return;
    }

    const controller = new AbortController();
    const siteTitle = siteConfig.title;
    const resourceIndex = [
      {
        kind: "page",
        path: "/",
        title: "Homepage",
        description: "Product overview and primary navigation.",
        tags: ["home", "product", "overview"],
      },
      {
        kind: "page",
        path: "/product",
        title: "Product",
        description: "Implemented product capabilities.",
        tags: ["product", "features"],
      },
      {
        kind: "page",
        path: "/solutions",
        title: "Solutions",
        description: "Operational fit and scenario pages.",
        tags: ["solutions", "scenarios"],
      },
      {
        kind: "page",
        path: "/download",
        title: "Download",
        description: "Windows installer facts and download entrypoint.",
        tags: ["download", "windows", "installer"],
      },
      {
        kind: "page",
        path: "/faq",
        title: "FAQ",
        description: "Fact-based product questions and answers.",
        tags: ["faq", "support"],
      },
      {
        kind: "doc",
        path: "/docs/cloud-api",
        title: "Cloud API",
        description: "Publicly documented cloud API subset.",
        tags: ["docs", "api", "cloud"],
      },
      {
        kind: "api",
        path: "/.well-known/api-catalog",
        title: "API Catalog",
        description: "Machine-readable API discovery document.",
        tags: ["well-known", "api-catalog", "discovery"],
      },
      {
        kind: "api",
        path: "/.well-known/qiuge-cloud-api.openapi.json",
        title: "OpenAPI",
        description: "OpenAPI JSON for the public cloud API subset.",
        tags: ["openapi", "api", "discovery"],
      },
      {
        kind: "api",
        path: "/.well-known/agent-skills/index.json",
        title: "Agent Skills Index",
        description: "Agent skills discovery index for the site.",
        tags: ["agent", "skills", "discovery"],
      },
    ];

    const toAbsoluteUrl = (path: string) =>
      new URL(path, window.location.origin).href;

    const registerTool = (tool: {
      name: string;
      title: string;
      description: string;
      inputSchema?: Record<string, unknown>;
      execute: (input: Record<string, unknown>) => Promise<unknown> | unknown;
    }) => {
      try {
        agentNavigator.modelContext?.registerTool(
          {
            ...tool,
            annotations: {
              readOnlyHint: true,
              untrustedContentHint: false,
            },
          },
          { signal: controller.signal },
        );
      } catch (error) {
        if (
          !(error instanceof DOMException) ||
          error.name !== "InvalidStateError"
        ) {
          throw error;
        }
      }
    };

    registerTool({
      name: "qiuge_get_site_context",
      title: "Get Site Context",
      description:
        "Return the current QiuGe Helper site page context and discovery links.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: async () => ({
        site: {
          title: siteTitle,
          locale: document.documentElement.lang || "zh-Hans",
          url: window.location.href,
          path: window.location.pathname,
          pageTitle: document.title,
        },
        product: {
          currentVersion: fields.currentVersion,
          latestReleaseDate: fields.latestReleaseDate,
          windowsInstallerName: fields.windowsInstallerName,
          windowsDownloadRelayUrl: toAbsoluteUrl(
            fields.windowsDownloadRelayPath,
          ),
          windowsDownloadUrl: fields.windowsDownloadUrl,
        },
        discovery: {
          apiCatalog: toAbsoluteUrl("/.well-known/api-catalog"),
          openApi: toAbsoluteUrl("/.well-known/qiuge-cloud-api.openapi.json"),
          cloudApiDocs: toAbsoluteUrl("/docs/cloud-api"),
          agentSkills: toAbsoluteUrl("/.well-known/agent-skills/index.json"),
        },
        policy: {
          robots: toAbsoluteUrl("/robots.txt"),
          aiTrainingAllowed: false,
          publicSearchAllowed: true,
          publicAgentInputAllowed: true,
        },
      }),
    });

    registerTool({
      name: "qiuge_find_resource",
      title: "Find Resource",
      description:
        "Search public pages, docs, and machine-readable discovery files on the QiuGe Helper site.",
      inputSchema: {
        type: "object",
        properties: {
          kind: {
            type: "string",
            enum: ["any", "page", "doc", "api"],
          },
          query: {
            type: "string",
          },
        },
        additionalProperties: false,
      },
      execute: async (input) => {
        const kind = String(input.kind || "any");
        const query = String(input.query || "")
          .trim()
          .toLowerCase();
        const matches = resourceIndex.filter((resource) => {
          if (kind !== "any" && resource.kind !== kind) {
            return false;
          }
          if (!query) {
            return true;
          }
          return [
            resource.title,
            resource.description,
            resource.path,
            resource.tags.join(" "),
          ]
            .join(" ")
            .toLowerCase()
            .includes(query);
        });

        return {
          query,
          kind,
          results: matches.map((resource) => ({
            ...resource,
            url: toAbsoluteUrl(resource.path),
          })),
        };
      },
    });

    registerTool({
      name: "qiuge_get_download_info",
      title: "Get Download Info",
      description:
        "Return the public Windows download metadata for QiuGe Helper without triggering a download.",
      inputSchema: {
        type: "object",
        properties: {
          platform: {
            type: "string",
            enum: ["windows"],
          },
        },
        additionalProperties: false,
      },
      execute: async () => ({
        platform: "windows",
        currentVersion: fields.currentVersion,
        latestReleaseDate: fields.latestReleaseDate,
        installerName: fields.windowsInstallerName,
        downloadPageUrl: toAbsoluteUrl("/download"),
        relayUrl: toAbsoluteUrl(fields.windowsDownloadRelayPath),
        directUrl: fields.windowsDownloadUrl,
        releaseNotesUrl: toAbsoluteUrl(fields.releaseNotesPath),
      }),
    });

    return () => {
      controller.abort();
    };
  }, [
    fields.currentVersion,
    fields.latestReleaseDate,
    fields.releaseNotesPath,
    fields.windowsDownloadRelayPath,
    fields.windowsDownloadUrl,
    fields.windowsInstallerName,
    siteConfig.title,
  ]);

  return <>{children}</>;
}
