import { useEffect, useMemo, useState } from "react";
import {
  CopyOutlined,
  ExportOutlined,
  FileImageOutlined,
  PictureOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { message } from "antd";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";

import config from "../../../config";
import {
  UiButton,
  UiCard,
  UiChip,
  UiInput,
  UiModal,
} from "../../components/ui";
import { HighlightText } from "../../components/HighlightText";
import { sysIpc } from "../../ipc/sysIpc";
import {
  IMAGE_PROMPT_SOURCE,
  imagePromptCases,
  imagePromptTemplates,
  type ImagePromptCase,
  type ImagePromptTemplate,
} from "./promptData/imagePrompts";

type PromptMode = "cases" | "templates";

const CASE_PAGE_SIZE = 48;

const normalizeSearchValue = (value: string) => value.trim().toLowerCase();

const includesQuery = (value: string | undefined, query: string) =>
  !query || (value || "").toLowerCase().includes(query);

const copyText = async (value: string) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
};

const openExternal = async (href: string, errorMessage: string) => {
  try {
    await sysIpc.openExternalLink(href);
  } catch (error) {
    console.error("Failed to open image prompt link:", error);
    message.error(errorMessage);
  }
};

const PromptCaseImage = ({
  item,
  onPreview,
}: {
  item: ImagePromptCase;
  onPreview: (item: ImagePromptCase) => void;
}) => {
  const { t } = useTranslation();
  const [hasImageError, setHasImageError] = useState(false);

  if (!item.imageUrl || hasImageError) {
    return (
      <div className="discover-prompt-card__image discover-prompt-card__image--empty">
        <FileImageOutlined />
        <span>{t("discover.imagePrompts.imageUnavailable")}</span>
      </div>
    );
  }

  return (
    <img
      src={item.imageUrl}
      alt={item.title}
      loading="lazy"
      role="button"
      tabIndex={0}
      aria-label={t("discover.imagePrompts.previewImage")}
      className="discover-prompt-card__image discover-prompt-card__image--clickable"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onPreview(item);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        onPreview(item);
      }}
      onError={() => setHasImageError(true)}
    />
  );
};

export const DiscoverImagePrompts = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { caseId } = useParams<{ caseId?: string }>();
  const [mode, setMode] = useState<PromptMode>("cases");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(CASE_PAGE_SIZE);
  const [selectedCaseId, setSelectedCaseId] = useState(
    imagePromptCases[0]?.id || 0,
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    imagePromptTemplates[0]?.id || "",
  );
  const [previewCase, setPreviewCase] = useState<ImagePromptCase | null>(null);

  const routeCaseId = useMemo(() => {
    if (!caseId) return null;
    const parsed = Number(caseId);
    return Number.isFinite(parsed) ? parsed : null;
  }, [caseId]);

  const routeCase = useMemo(
    () =>
      routeCaseId
        ? imagePromptCases.find((item) => item.id === routeCaseId) || null
        : null,
    [routeCaseId],
  );

  const searchQuery = useMemo(() => normalizeSearchValue(query), [query]);

  const filteredCases = useMemo(
    () =>
      imagePromptCases.filter(
        (item) =>
          includesQuery(item.title, searchQuery) ||
          includesQuery(item.sourceLabel, searchQuery) ||
          includesQuery(item.prompt, searchQuery),
      ),
    [searchQuery],
  );

  const filteredTemplates = useMemo(
    () =>
      imagePromptTemplates.filter(
        (item) =>
          includesQuery(item.title, searchQuery) ||
          item.blocks.some(
            (block) =>
              includesQuery(block.title, searchQuery) ||
              includesQuery(block.content, searchQuery),
          ) ||
          item.tips.some((tip) => includesQuery(tip, searchQuery)),
      ),
    [searchQuery],
  );

  const visibleCases = useMemo(
    () => filteredCases.slice(0, visibleCount),
    [filteredCases, visibleCount],
  );

  const selectedCase = useMemo(
    () =>
      filteredCases.find((item) => item.id === selectedCaseId) ||
      filteredCases[0] ||
      null,
    [filteredCases, selectedCaseId],
  );

  const selectedTemplate = useMemo(
    () =>
      filteredTemplates.find((item) => item.id === selectedTemplateId) ||
      filteredTemplates[0] ||
      null,
    [filteredTemplates, selectedTemplateId],
  );

  useEffect(() => {
    setVisibleCount(CASE_PAGE_SIZE);
  }, [mode, searchQuery]);

  useEffect(() => {
    if (selectedCase || !filteredCases[0]) return;
    setSelectedCaseId(filteredCases[0].id);
  }, [filteredCases, selectedCase]);

  useEffect(() => {
    if (selectedTemplate || !filteredTemplates[0]) return;
    setSelectedTemplateId(filteredTemplates[0].id);
  }, [filteredTemplates, selectedTemplate]);

  useEffect(() => {
    if (!routeCase) return;
    setMode("cases");
    setSelectedCaseId(routeCase.id);
  }, [routeCase]);

  const handleViewCase = (item: ImagePromptCase) => {
    navigate(`${config.routeKeys.discoverImagePrompts.path}/${item.id}`);
  };

  const handleCopy = async (value: string) => {
    try {
      await copyText(value);
      message.success(t("discover.imagePrompts.copySuccess"));
    } catch (error) {
      console.error("Failed to copy image prompt:", error);
      message.error(t("discover.imagePrompts.copyFailed"));
    }
  };

  const renderCaseDetail = (item: ImagePromptCase | null) => {
    if (!item) {
      return (
        <div className="discover-prompt-detail__empty">
          {t("discover.imagePrompts.empty")}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <UiChip size="sm" variant="flat">
                {t("discover.imagePrompts.caseNumber", { id: item.id })}
              </UiChip>
              <h3 className="mt-3 mb-0 text-[22px] font-semibold text-[var(--text-primary)]">
                <HighlightText text={item.title} keyword={query} />
              </h3>
            </div>
            <UiButton
              isIconOnly
              aria-label={t("discover.imagePrompts.copyPrompt")}
              onPress={() => void handleCopy(item.prompt)}
            >
              <CopyOutlined />
            </UiButton>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <UiChip size="sm" variant="flat">
              <HighlightText text={item.sourceLabel} keyword={query} />
            </UiChip>
            <UiButton
              size="sm"
              variant="light"
              endContent={<ExportOutlined />}
              onPress={() =>
                void openExternal(
                  item.caseUrl,
                  t("discover.imagePrompts.openLinkFailed"),
                )
              }
            >
              {t("discover.imagePrompts.openCase")}
            </UiButton>
            {item.sourceUrl ? (
              <UiButton
                size="sm"
                variant="light"
                endContent={<ExportOutlined />}
                onPress={() =>
                  void openExternal(
                    item.sourceUrl || "",
                    t("discover.imagePrompts.openLinkFailed"),
                  )
                }
              >
                {t("discover.imagePrompts.openSource")}
              </UiButton>
            ) : null}
          </div>
        </div>

        <pre className="discover-prompt-code">
          <HighlightText text={item.prompt} keyword={query} />
        </pre>
      </div>
    );
  };

  const renderTemplateDetail = (item: ImagePromptTemplate | null) => {
    if (!item) {
      return (
        <div className="discover-prompt-detail__empty">
          {t("discover.imagePrompts.empty")}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <UiChip size="sm" variant="flat">
              {t("discover.imagePrompts.template")}
            </UiChip>
            <h3 className="mt-3 mb-0 text-[22px] font-semibold text-[var(--text-primary)]">
              <HighlightText text={item.title} keyword={query} />
            </h3>
          </div>
          <UiButton
            isIconOnly
            aria-label={t("discover.imagePrompts.copyTemplate")}
            onPress={() =>
              void handleCopy(
                item.blocks.map((block) => block.content).join("\n\n"),
              )
            }
          >
            <CopyOutlined />
          </UiButton>
        </div>

        {item.blocks.map((block) => (
          <section key={`${item.id}-${block.title}`} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="m-0 text-[14px] font-semibold text-[var(--text-primary)]">
                <HighlightText text={block.title} keyword={query} />
              </h4>
              <UiButton
                size="sm"
                variant="light"
                startContent={<CopyOutlined />}
                onPress={() => void handleCopy(block.content)}
              >
                {t("common.actions.copy")}
              </UiButton>
            </div>
            <pre className="discover-prompt-code">
              <HighlightText text={block.content} keyword={query} />
            </pre>
          </section>
        ))}

        {item.tips.length ? (
          <section className="discover-prompt-tips">
            <h4 className="m-0 text-[14px] font-semibold text-[var(--text-primary)]">
              {t("discover.imagePrompts.tips")}
            </h4>
            <ul className="mt-3 space-y-2">
              {item.tips.map((tip) => (
                <li key={tip}>
                  <HighlightText text={tip} keyword={query} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    );
  };

  const sourceFooter = (
    <section className="mt-4 theme-discover-panel p-4 md:p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="m-0 text-[12px] leading-6 text-[var(--text-secondary)]">
          {t("discover.imagePrompts.disclaimer")}
        </p>
        <div className="flex flex-wrap gap-2">
          <UiButton
            size="sm"
            variant="light"
            endContent={<ExportOutlined />}
            onPress={() =>
              void openExternal(
                IMAGE_PROMPT_SOURCE.repoUrl,
                t("discover.imagePrompts.openLinkFailed"),
              )
            }
          >
            {t("discover.imagePrompts.openRepo")}
          </UiButton>
          <UiButton
            size="sm"
            variant="light"
            endContent={<ExportOutlined />}
            onPress={() =>
              void openExternal(
                IMAGE_PROMPT_SOURCE.licenseUrl,
                t("discover.imagePrompts.openLinkFailed"),
              )
            }
          >
            {t("discover.imagePrompts.openLicense")}
          </UiButton>
        </div>
      </div>
    </section>
  );

  const previewModal = (
    <UiModal
      isOpen={Boolean(previewCase?.imageUrl)}
      onOpenChange={(open) => {
        if (!open) setPreviewCase(null);
      }}
      title={t("discover.imagePrompts.previewImage")}
      description={previewCase?.title}
      size="5xl"
    >
      {previewCase?.imageUrl ? (
        <img
          src={previewCase.imageUrl}
          alt={previewCase.title}
          className="discover-prompt-preview-image"
        />
      ) : null}
    </UiModal>
  );

  if (routeCaseId) {
    return (
      <>
        <section className="discover-prompt-case-page grid gap-4 pb-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(380px,0.56fr)]">
          <div className="theme-discover-panel min-w-0 p-4 md:p-5">
            {routeCase?.imageUrl ? (
              <img
                src={routeCase.imageUrl}
                alt={routeCase.title}
                role="button"
                tabIndex={0}
                aria-label={t("discover.imagePrompts.previewImage")}
                className="discover-prompt-case-page__image"
                onClick={() => setPreviewCase(routeCase)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  setPreviewCase(routeCase);
                }}
              />
            ) : (
              <div className="discover-prompt-card__image discover-prompt-card__image--empty discover-prompt-case-page__image-empty">
                <FileImageOutlined />
                <span>{t("discover.imagePrompts.imageUnavailable")}</span>
              </div>
            )}
          </div>

          <aside className="theme-discover-panel discover-prompt-detail min-w-0 p-5">
            {renderCaseDetail(routeCase)}
          </aside>
        </section>

        {sourceFooter}
        {previewModal}
      </>
    );
  }

  return (
    <>
      <section className="theme-discover-panel p-5 md:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <div className="theme-discover-pill">
              <PictureOutlined />
              <span>{t("discover.imagePrompts.eyebrow")}</span>
            </div>
            <h2 className="mt-4 mb-0 text-[28px] font-semibold text-[var(--text-primary)] md:text-[34px]">
              {t("discover.imagePrompts.title")}
            </h2>
            <p className="mt-2 mb-0 text-[14px] leading-6 text-[var(--text-secondary)]">
              {t("discover.imagePrompts.description")}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="theme-discover-stat px-4 py-3">
              <div className="theme-discover-stat__value">
                {imagePromptCases.length}
              </div>
              <div className="mt-1 text-[12px] text-[var(--text-muted)]">
                {t("discover.imagePrompts.stats.cases")}
              </div>
            </div>
            <div className="theme-discover-stat px-4 py-3">
              <div className="theme-discover-stat__value">
                {imagePromptTemplates.length}
              </div>
              <div className="mt-1 text-[12px] text-[var(--text-muted)]">
                {t("discover.imagePrompts.stats.templates")}
              </div>
            </div>
            <div className="theme-discover-stat px-4 py-3">
              <div className="theme-discover-stat__value">
                {IMAGE_PROMPT_SOURCE.missingCaseIds.length}
              </div>
              <div className="mt-1 text-[12px] text-[var(--text-muted)]">
                {t("discover.imagePrompts.stats.missing")}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-4 grid min-h-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(380px,0.52fr)]">
        <div className="theme-discover-panel min-w-0 p-4 md:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <UiInput
              value={query}
              onValueChange={setQuery}
              aria-label={t("discover.imagePrompts.search")}
              placeholder={t("discover.imagePrompts.search")}
              startContent={<SearchOutlined />}
              className="lg:max-w-md"
            />
            <div className="discover-prompt-segmented" role="tablist">
              {(["cases", "templates"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={mode === item}
                  className={mode === item ? "is-active" : ""}
                  onClick={() => setMode(item)}
                >
                  {t(`discover.imagePrompts.modes.${item}`)}
                </button>
              ))}
            </div>
          </div>

          {mode === "cases" ? (
            <div className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {visibleCases.map((item) => (
                  <UiCard
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    className={`discover-prompt-card p-0 ${
                      selectedCase?.id === item.id ? "is-active" : ""
                    }`}
                    onClick={() => setSelectedCaseId(item.id)}
                    onKeyDown={(event) => {
                      if (event.currentTarget !== event.target) return;
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      setSelectedCaseId(item.id);
                    }}
                  >
                    <PromptCaseImage item={item} onPreview={setPreviewCase} />
                    <div className="space-y-3 p-4">
                      <div>
                        <div className="text-[12px] font-medium text-[var(--text-muted)]">
                          {t("discover.imagePrompts.caseNumber", {
                            id: item.id,
                          })}
                        </div>
                        <h3 className="mt-1 mb-0 line-clamp-2 text-[15px] font-semibold text-[var(--text-primary)]">
                          <HighlightText text={item.title} keyword={query} />
                        </h3>
                      </div>
                      <p className="m-0 line-clamp-2 text-[12px] leading-5 text-[var(--text-secondary)]">
                        <HighlightText text={item.sourceLabel} keyword={query} />
                      </p>
                      <div className="flex justify-between gap-2">
                        <UiButton
                          size="sm"
                          variant="flat"
                          startContent={<CopyOutlined />}
                          onPress={() => void handleCopy(item.prompt)}
                          onClick={(event) => event.stopPropagation()}
                        >
                          {t("common.actions.copy")}
                        </UiButton>
                        <UiButton
                          size="sm"
                          variant="light"
                          onPress={() => handleViewCase(item)}
                          onClick={(event) => event.stopPropagation()}
                        >
                          {t("discover.imagePrompts.view")}
                        </UiButton>
                      </div>
                    </div>
                  </UiCard>
                ))}
              </div>

              {!filteredCases.length ? (
                <div className="discover-prompt-detail__empty">
                  {t("discover.imagePrompts.empty")}
                </div>
              ) : null}

              {visibleCount < filteredCases.length ? (
                <div className="flex justify-center">
                  <UiButton
                    onPress={() =>
                      setVisibleCount((current) => current + CASE_PAGE_SIZE)
                    }
                  >
                    {t("discover.imagePrompts.loadMore", {
                      count: filteredCases.length - visibleCount,
                    })}
                  </UiButton>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {filteredTemplates.map((item) => (
                <UiCard
                  key={item.id}
                  isPressable
                  className={`discover-template-card p-4 ${
                    selectedTemplate?.id === item.id ? "is-active" : ""
                  }`}
                  onPress={() => setSelectedTemplateId(item.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="m-0 text-[16px] font-semibold text-[var(--text-primary)]">
                        <HighlightText text={item.title} keyword={query} />
                      </h3>
                      <p className="mt-2 mb-0 text-[12px] leading-5 text-[var(--text-secondary)]">
                        {t("discover.imagePrompts.templateMeta", {
                          count: item.blocks.length,
                        })}
                      </p>
                    </div>
                    <UiChip size="sm" variant="flat">
                      {item.tips.length}
                    </UiChip>
                  </div>
                </UiCard>
              ))}

              {!filteredTemplates.length ? (
                <div className="discover-prompt-detail__empty sm:col-span-2">
                  {t("discover.imagePrompts.empty")}
                </div>
              ) : null}
            </div>
          )}
        </div>

        <aside className="theme-discover-panel discover-prompt-detail min-w-0 p-5">
          {mode === "cases"
            ? renderCaseDetail(selectedCase)
            : renderTemplateDetail(selectedTemplate)}
        </aside>
      </section>

      {sourceFooter}
      {previewModal}
    </>
  );
};
