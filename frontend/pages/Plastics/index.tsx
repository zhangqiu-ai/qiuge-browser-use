import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Pagination,
  Spinner,
  UiAutocomplete,
  UiButton,
  UiConfirmDialog,
  UiInput,
  UiModal,
  UiSelect,
  UiStatusChip,
  UiSwitch,
  UiTextarea,
} from "../../components/ui";
import { HighlightText } from "../../components/HighlightText";
import { uiToast } from "../../components/ui/toast";
import { plasticService } from "../../api";
import type {
  CreatePlasticRequest,
  Plastic,
} from "../../api/slice/plastic/types";
import { usePlasticsStore } from "../../stores/slice/usePlasticsStore";
import { PRESET_PLASTICS } from "../../common/constants/materialPresets";
import "../Materials/materialManagement.css";

type PlasticFormState = {
  material_code: string;
  material_name: string;
  plastic_type: string;
  color: string;
  density: string;
  unit_price: string;
  material_standard: string;
  status: string;
  notes: string;
  is_active: boolean;
};

const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_STATUS = "available";
const IMPORT_LOOKUP_LIMIT = 1000;
const DUPLICATE_MATERIAL_CODE_MESSAGE =
  "\u6750\u6599\u7f16\u7801\u5df2\u5b58\u5728";

const emptyPlasticForm = (): PlasticFormState => ({
  material_code: "",
  material_name: "",
  plastic_type: "",
  color: "",
  density: "",
  unit_price: "",
  material_standard: "",
  status: DEFAULT_STATUS,
  notes: "",
  is_active: true,
});

const toOptionalNumber = (value: string): number | undefined => {
  const trimmedValue = value.trim();
  if (!trimmedValue) return undefined;
  const numericValue = Number(trimmedValue);
  return Number.isFinite(numericValue) ? numericValue : undefined;
};

const cleanPayload = (data: CreatePlasticRequest): CreatePlasticRequest => {
  const payload = { ...data };
  (Object.keys(payload) as Array<keyof CreatePlasticRequest>).forEach((key) => {
    if (payload[key] === "" || payload[key] == null) {
      delete payload[key];
    }
  });
  return payload;
};

const isDuplicateMaterialCodeError = (error: unknown) =>
  String(
    (error as any)?.response?.data?.detail ||
      (error as any)?.response?.data?.error ||
      (error as Error)?.message,
  )
    .toLowerCase()
    .includes(DUPLICATE_MATERIAL_CODE_MESSAGE);

const PlusIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
    <path
      d="M12 5v14M5 12h14"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
    />
  </svg>
);

const EmptyIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 64 64" className="material-empty__icon">
    <path
      d="M18 26 26 16h12l8 10v18a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V26Z"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="2"
    />
    <path
      d="M18 27h12l2 5h10l4-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
    <path
      d="M14 52h36"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      opacity="0.3"
    />
  </svg>
);

export const Plastics = memo(() => {
  const { t } = useTranslation();
  const { plastics, count, isLoading, error, fetchPlastics, queryParams } =
    usePlasticsStore();

  const [searchText, setSearchText] = useState("");
  const [editingPlastic, setEditingPlastic] = useState<Plastic | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [formState, setFormState] =
    useState<PlasticFormState>(emptyPlasticForm);
  const [deleteTarget, setDeleteTarget] = useState<Plastic | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [existingImportCodes, setExistingImportCodes] = useState<Set<string>>(
    () => new Set(),
  );
  const [isPreparingImport, setIsPreparingImport] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const hasMountedSearch = useRef(false);

  const currentPage = queryParams.page || 1;
  const currentPageSize = queryParams.size || DEFAULT_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(count / currentPageSize));

  const statusOptions = useMemo(
    () =>
      ["available", "reserved", "scrapped"].map((status) => ({
        value: status,
        label: t(`common.status.${status}`),
      })),
    [t],
  );

  const plasticTypeOptions = useMemo(() => {
    const values = new Set<string>();
    PRESET_PLASTICS.forEach((plastic) => {
      if (plastic.plastic_type) values.add(plastic.plastic_type);
    });
    plastics.forEach((plastic) => {
      if (plastic.plastic_type) values.add(plastic.plastic_type);
    });
    return Array.from(values)
      .sort((a, b) => a.localeCompare(b))
      .map((value) => ({ value, label: value }));
  }, [plastics]);

  const fetchCurrentPage = useCallback(
    (page = currentPage, size = currentPageSize, keyword = searchText) => {
      void fetchPlastics({
        ...queryParams,
        page,
        size,
        search: keyword || undefined,
        material_code: undefined,
        material_name: undefined,
      });
    },
    [currentPage, currentPageSize, fetchPlastics, queryParams, searchText],
  );

  useEffect(() => {
    void fetchPlastics({
      page: 1,
      size: DEFAULT_PAGE_SIZE,
      is_active: true,
    });
  }, [fetchPlastics]);

  useEffect(() => {
    if (!hasMountedSearch.current) {
      hasMountedSearch.current = true;
      return;
    }

    const searchTimer = window.setTimeout(() => {
      const keyword = searchText.trim();
      void fetchPlastics({
        page: 1,
        size: currentPageSize,
        is_active: true,
        search: keyword || undefined,
      });
    }, 250);

    return () => window.clearTimeout(searchTimer);
  }, [currentPageSize, fetchPlastics, searchText]);

  const updateFormField = <Key extends keyof PlasticFormState>(
    key: Key,
    value: PlasticFormState[Key],
  ) => {
    setFormState((current) => ({ ...current, [key]: value }));
  };

  const openEditor = (plastic?: Plastic) => {
    setEditingPlastic(plastic || null);
    setFormState(
      plastic
        ? {
            material_code: plastic.material_code || "",
            material_name: plastic.material_name || "",
            plastic_type: plastic.plastic_type || "",
            color: plastic.color || "",
            density: plastic.density == null ? "" : String(plastic.density),
            unit_price:
              plastic.unit_price == null ? "" : String(plastic.unit_price),
            material_standard: plastic.material_standard || "",
            status: plastic.status || DEFAULT_STATUS,
            notes: plastic.notes || "",
            is_active: plastic.is_active ?? true,
          }
        : emptyPlasticForm(),
    );
    setIsEditorOpen(true);
  };

  const closeEditor = () => {
    if (isSaving) return;
    setIsEditorOpen(false);
    setEditingPlastic(null);
    setFormState(emptyPlasticForm());
  };

  const buildPayload = (): CreatePlasticRequest | null => {
    if (!formState.material_code.trim() || !formState.material_name.trim()) {
      uiToast.error(
        t("common.validation.pleaseEnter", {
          field: `${t("common.fields.materialCode")} / ${t("common.fields.materialName")}`,
        }),
      );
      return null;
    }

    return cleanPayload({
      material_code: formState.material_code.trim(),
      material_name: formState.material_name.trim(),
      plastic_type: formState.plastic_type.trim(),
      color: formState.color.trim(),
      density: toOptionalNumber(formState.density),
      unit_price: toOptionalNumber(formState.unit_price),
      material_standard: formState.material_standard.trim(),
      status: formState.status || DEFAULT_STATUS,
      notes: formState.notes.trim(),
      is_active: formState.is_active,
    });
  };

  const handleSave = async () => {
    const payload = buildPayload();
    if (!payload) return;

    try {
      setIsSaving(true);
      if (editingPlastic) {
        await plasticService.updatePlastic({
          ...payload,
          id: editingPlastic.id,
        });
        uiToast.success(t("plastics.messages.updated"));
      } else {
        await plasticService.createPlastic(payload);
        uiToast.success(t("plastics.messages.created"));
      }
      setIsEditorOpen(false);
      setEditingPlastic(null);
      setFormState(emptyPlasticForm());
      fetchCurrentPage();
    } catch (saveError: any) {
      uiToast.error(
        saveError.response?.data?.detail ||
          saveError.message ||
          t("plastics.messages.saveFailed"),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await plasticService.deletePlastic(deleteTarget.id);
      uiToast.success(t("plastics.messages.deleted"));
      setDeleteTarget(null);
      fetchCurrentPage();
    } catch (deleteError: any) {
      uiToast.error(
        deleteError.response?.data?.detail ||
          deleteError.message ||
          t("plastics.messages.deleteFailed"),
      );
      throw deleteError;
    }
  };

  const prepareImport = async () => {
    setIsPreparingImport(true);
    setIsImportOpen(true);
    try {
      const response = await plasticService.getPlastics({
        page: 1,
        size: IMPORT_LOOKUP_LIMIT,
        is_active: true,
      });
      setExistingImportCodes(
        new Set(response.data.map((plastic) => plastic.material_code)),
      );
    } catch {
      setExistingImportCodes(
        new Set(plastics.map((item) => item.material_code)),
      );
    } finally {
      setIsPreparingImport(false);
    }
  };

  const handleImportPresets = async () => {
    let created = 0;
    let skipped = 0;
    let failed = 0;
    const knownCodes = new Set(existingImportCodes);

    try {
      setIsImporting(true);
      for (const preset of PRESET_PLASTICS) {
        if (knownCodes.has(preset.material_code)) {
          skipped += 1;
          continue;
        }
        try {
          await plasticService.createPlastic(preset);
          created += 1;
          knownCodes.add(preset.material_code);
        } catch (importError) {
          if (isDuplicateMaterialCodeError(importError)) {
            skipped += 1;
            knownCodes.add(preset.material_code);
          } else {
            failed += 1;
          }
        }
      }

      setExistingImportCodes(knownCodes);
      const resultMessage = t("materials.import.result", {
        created,
        skipped,
        failed,
      });
      if (failed > 0) {
        uiToast.warning(resultMessage);
      } else {
        uiToast.success(resultMessage);
      }
      setIsImportOpen(false);
      fetchCurrentPage(1, currentPageSize, searchText);
    } finally {
      setIsImporting(false);
    }
  };

  const handleSearch = () => {
    fetchCurrentPage(1, currentPageSize, searchText.trim());
  };

  const handlePageChange = (page: number) => {
    fetchCurrentPage(page, currentPageSize, searchText.trim());
  };

  const formatStatus = (status?: string) =>
    status ? t(`common.status.${status}`, { defaultValue: status }) : "-";

  const importSummary = useMemo(() => {
    const skipped = PRESET_PLASTICS.filter((item) =>
      existingImportCodes.has(item.material_code),
    ).length;
    return {
      total: PRESET_PLASTICS.length,
      skipped,
      created: PRESET_PLASTICS.length - skipped,
    };
  }, [existingImportCodes]);

  if (error) {
    return <div className="material-page__error">{error}</div>;
  }

  return (
    <div className="theme-page theme-page--management material-management-page">
      <div className="theme-page-toolbar material-toolbar material-toolbar--plastic">
        <UiInput
          className="material-toolbar__search"
          radius="full"
          value={searchText}
          placeholder={t("plastics.searchPlaceholder")}
          aria-label={t("plastics.searchPlaceholder")}
          onValueChange={setSearchText}
          onKeyDown={(event) => {
            if (event.key === "Enter") handleSearch();
          }}
        />
        <UiButton
          radius="full"
          className="material-button"
          onPress={() => void prepareImport()}
        >
          {t("materials.import.action")}
        </UiButton>
        <UiButton
          radius="full"
          className="material-button material-button--primary"
          startContent={<PlusIcon />}
          onPress={() => openEditor()}
        >
          {t("plastics.addPlastic")}
        </UiButton>
      </div>

      <section className="theme-page-panel material-list">
        <div className="material-list__row material-list__row--plastic material-list__header">
          <span>{t("common.fields.materialCode")}</span>
          <span>{t("common.fields.materialName")}</span>
          <span>{t("common.fields.plasticType")}</span>
          <span>{t("common.fields.status")}</span>
          <span>{t("common.fields.unitPrice")}</span>
          <span>{t("common.fields.actions")}</span>
        </div>
        <div className="material-list__body">
          {isLoading ? (
            <div className="material-list__empty">
              <Spinner size="sm" />
            </div>
          ) : plastics.length === 0 ? (
            <div className="material-list__empty">
              <div className="material-empty">
                <EmptyIcon />
                <span>{t("common.empty.noData")}</span>
              </div>
            </div>
          ) : (
            plastics.map((plastic) => (
              <div
                key={plastic.id}
                className="material-list__row material-list__row--plastic"
                onDoubleClick={() => openEditor(plastic)}
              >
                <span className="material-list__text">
                  <HighlightText
                    text={plastic.material_code || ""}
                    keyword={searchText}
                  />
                </span>
                <span className="material-list__text">
                  <HighlightText
                    text={plastic.material_name || ""}
                    keyword={searchText}
                  />
                </span>
                <span className="material-list__text">
                  {plastic.plastic_type ? (
                    <HighlightText
                      text={plastic.plastic_type}
                      keyword={searchText}
                    />
                  ) : (
                    "-"
                  )}
                </span>
                <UiStatusChip className="w-fit">
                  {formatStatus(plastic.status)}
                </UiStatusChip>
                <span className="material-list__number">
                  {plastic.unit_price == null
                    ? "-"
                    : `¥${plastic.unit_price.toFixed(2)}`}
                </span>
                <span className="material-list__actions">
                  <UiButton
                    size="sm"
                    radius="full"
                    className="material-button material-button--row"
                    onPress={() => openEditor(plastic)}
                  >
                    {t("common.actions.edit")}
                  </UiButton>
                  <UiButton
                    size="sm"
                    radius="full"
                    className="material-button material-button--row material-button--danger"
                    onPress={() => setDeleteTarget(plastic)}
                  >
                    {t("common.actions.delete")}
                  </UiButton>
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {count > currentPageSize ? (
        <Pagination
          className="material-page__pagination"
          page={currentPage}
          total={totalPages}
          onChange={handlePageChange}
          showControls
        />
      ) : null}

      <UiModal
        isOpen={isEditorOpen}
        onOpenChange={(open) => {
          if (!open) closeEditor();
        }}
        title={
          editingPlastic ? t("plastics.editPlastic") : t("plastics.addPlastic")
        }
        size="3xl"
        footer={
          <>
            <UiButton
              radius="full"
              variant="light"
              className="material-button"
              onPress={closeEditor}
            >
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton
              radius="full"
              className="material-button material-button--primary"
              isLoading={isSaving}
              onPress={() => void handleSave()}
            >
              {t("common.actions.save")}
            </UiButton>
          </>
        }
      >
        <div className="material-form">
          <div className="material-form__grid">
            <label className="material-field">
              <span className="material-field__label">
                {t("common.fields.materialCode")}
              </span>
              <UiInput
                value={formState.material_code}
                aria-label={t("common.fields.materialCode")}
                placeholder={t("common.validation.pleaseEnter", {
                  field: t("common.fields.materialCode"),
                })}
                onValueChange={(value) =>
                  updateFormField("material_code", value)
                }
              />
            </label>
            <label className="material-field">
              <span className="material-field__label">
                {t("common.fields.materialName")}
              </span>
              <UiInput
                value={formState.material_name}
                aria-label={t("common.fields.materialName")}
                placeholder={t("common.validation.pleaseEnter", {
                  field: t("common.fields.materialName"),
                })}
                onValueChange={(value) =>
                  updateFormField("material_name", value)
                }
              />
            </label>
            <label className="material-field">
              <span className="material-field__label">
                {t("common.fields.plasticType")}
              </span>
              <UiAutocomplete
                value={formState.plastic_type}
                options={plasticTypeOptions}
                placeholder={t("plastics.selectPlasticType")}
                ariaLabel={t("common.fields.plasticType")}
                onChange={(value) => updateFormField("plastic_type", value)}
              />
            </label>
            <label className="material-field">
              <span className="material-field__label">
                {t("common.fields.color")}
              </span>
              <UiInput
                value={formState.color}
                aria-label={t("common.fields.color")}
                placeholder={t("plastics.colorPlaceholder")}
                onValueChange={(value) => updateFormField("color", value)}
              />
            </label>
            <label className="material-field">
              <span className="material-field__label">
                {t("plastics.densityUnit")}
              </span>
              <UiInput
                type="number"
                value={formState.density}
                aria-label={t("common.fields.density")}
                placeholder={t("common.validation.pleaseEnter", {
                  field: t("common.fields.density"),
                })}
                onValueChange={(value) => updateFormField("density", value)}
              />
            </label>
            <label className="material-field">
              <span className="material-field__label">
                {t("plastics.unitPriceUnit")}
              </span>
              <UiInput
                type="number"
                value={formState.unit_price}
                aria-label={t("common.fields.unitPrice")}
                placeholder={t("materials.pricePlaceholder")}
                onValueChange={(value) => updateFormField("unit_price", value)}
              />
            </label>
            <label className="material-field">
              <span className="material-field__label">
                {t("common.fields.materialStandard")}
              </span>
              <UiInput
                value={formState.material_standard}
                aria-label={t("common.fields.materialStandard")}
                placeholder={t("common.validation.pleaseEnter", {
                  field: t("common.fields.materialStandard"),
                })}
                onValueChange={(value) =>
                  updateFormField("material_standard", value)
                }
              />
            </label>
            <label className="material-field">
              <span className="material-field__label">
                {t("common.fields.status")}
              </span>
              <UiSelect
                value={formState.status}
                options={statusOptions}
                placeholder={t("plastics.selectStatus")}
                ariaLabel={t("common.fields.status")}
                onChange={(value) => updateFormField("status", value)}
              />
            </label>
            <label className="material-field material-field--wide">
              <span className="material-field__label">
                {t("common.fields.notes")}
              </span>
              <UiTextarea
                value={formState.notes}
                aria-label={t("common.fields.notes")}
                placeholder={t("common.validation.pleaseEnter", {
                  field: t("common.fields.notes"),
                })}
                onValueChange={(value) => updateFormField("notes", value)}
              />
            </label>
          </div>
          <label className="material-switch-row">
            <UiSwitch
              checked={formState.is_active}
              onChange={(checked) => updateFormField("is_active", checked)}
            />
            <span>{t("common.status.active")}</span>
          </label>
        </div>
      </UiModal>

      <UiModal
        isOpen={isImportOpen}
        onOpenChange={(open) => {
          if (!open && !isImporting) setIsImportOpen(false);
        }}
        title={t("materials.import.plasticTitle")}
        size="4xl"
        footer={
          <>
            <UiButton
              radius="full"
              variant="light"
              className="material-button"
              isDisabled={isImporting}
              onPress={() => setIsImportOpen(false)}
            >
              {t("common.actions.cancel")}
            </UiButton>
            <UiButton
              radius="full"
              className="material-button material-button--primary"
              isLoading={isImporting}
              onPress={() => void handleImportPresets()}
            >
              {t("materials.import.confirm")}
            </UiButton>
          </>
        }
      >
        <div className="material-form">
          <div className="material-import-summary">
            <div className="material-import-summary__item">
              <div className="material-import-summary__value">
                {importSummary.total}
              </div>
              <div className="material-import-summary__label">
                {t("materials.import.total")}
              </div>
            </div>
            <div className="material-import-summary__item">
              <div className="material-import-summary__value">
                {importSummary.created}
              </div>
              <div className="material-import-summary__label">
                {t("materials.import.toCreate")}
              </div>
            </div>
            <div className="material-import-summary__item">
              <div className="material-import-summary__value">
                {importSummary.skipped}
              </div>
              <div className="material-import-summary__label">
                {t("materials.import.toSkip")}
              </div>
            </div>
          </div>
          <div className="material-import-list">
            <div className="material-import-row material-import-row--header">
              <span>{t("common.fields.materialCode")}</span>
              <span>{t("common.fields.materialName")}</span>
              <span>{t("common.fields.plasticType")}</span>
              <span>{t("common.fields.density")}</span>
              <span>{t("materials.import.importStatus")}</span>
            </div>
            {isPreparingImport ? (
              <div className="material-list__empty">
                <Spinner size="sm" />
              </div>
            ) : (
              PRESET_PLASTICS.map((plastic) => {
                const exists = existingImportCodes.has(plastic.material_code);
                return (
                  <div
                    key={plastic.material_code}
                    className="material-import-row"
                  >
                    <span className="material-list__text">
                      {plastic.material_code}
                    </span>
                    <span className="material-list__text">
                      {plastic.material_name}
                    </span>
                    <span className="material-list__text">
                      {plastic.plastic_type || "-"}
                    </span>
                    <span className="material-list__number">
                      {plastic.density ?? "-"}
                    </span>
                    <UiStatusChip className="w-fit">
                      {exists
                        ? t("materials.import.skipExisting")
                        : t("materials.import.willCreate")}
                    </UiStatusChip>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </UiModal>

      <UiConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={t("plastics.deleteTitle")}
        description={t("plastics.deleteContent")}
        confirmText={t("common.actions.delete")}
        cancelText={t("common.actions.cancel")}
        confirmColor="danger"
        onConfirm={handleDelete}
      />
    </div>
  );
});
