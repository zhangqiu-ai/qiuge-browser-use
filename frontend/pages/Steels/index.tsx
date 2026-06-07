import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Pagination,
  Popover,
  PopoverContent,
  PopoverTrigger,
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
import * as steelApi from "../../api/slice/steel";
import type { Steel, SteelCreate } from "../../api/slice/steel/types";
import { useSteelsStore } from "../../stores/slice/useSteelsStore";
import { PRESET_STEELS } from "../../common/constants/materialPresets";
import "../Materials/materialManagement.css";

type SteelFormState = {
  material_code: string;
  material_name: string;
  steel_type: string;
  material_standard: string;
  density: string;
  unit_price: string;
  surface_treatment: string;
  status: string;
  supplier_id: string;
  notes: string;
  is_active: boolean;
};

const DEFAULT_STATUS = "available";
const IMPORT_LOOKUP_LIMIT = 1000;
const ALL_VALUE = "__all";
const DUPLICATE_MATERIAL_CODE_MESSAGE =
  "\u6750\u6599\u7f16\u7801\u5df2\u5b58\u5728";

const emptySteelForm = (): SteelFormState => ({
  material_code: "",
  material_name: "",
  steel_type: "",
  material_standard: "",
  density: "",
  unit_price: "",
  surface_treatment: "",
  status: DEFAULT_STATUS,
  supplier_id: "",
  notes: "",
  is_active: true,
});

const toOptionalNumber = (value: string): number | undefined => {
  const trimmedValue = value.trim();
  if (!trimmedValue) return undefined;
  const numericValue = Number(trimmedValue);
  return Number.isFinite(numericValue) ? numericValue : undefined;
};

const cleanPayload = (data: SteelCreate): SteelCreate => {
  const payload = { ...data };
  (Object.keys(payload) as Array<keyof SteelCreate>).forEach((key) => {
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

const FilterIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
    <path
      d="M4 6h16M7 12h10M10 18h4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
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

export const Steels = memo(() => {
  const { t } = useTranslation();
  const {
    steels,
    isLoading,
    error,
    pagination,
    queryParams,
    steelTypes,
    steelStatuses,
    suppliers,
    isLoadingTypes,
    isLoadingStatuses,
    isLoadingSuppliers,
    fetchSteels,
    fetchSteelTypes,
    fetchSteelStatuses,
    fetchSuppliers,
    setPage,
  } = useSteelsStore();

  const [searchText, setSearchText] = useState("");
  const [filterSteelType, setFilterSteelType] = useState(ALL_VALUE);
  const [filterStatus, setFilterStatus] = useState(ALL_VALUE);
  const [editingSteel, setEditingSteel] = useState<Steel | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [formState, setFormState] = useState<SteelFormState>(emptySteelForm);
  const [deleteTarget, setDeleteTarget] = useState<Steel | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [existingImportCodes, setExistingImportCodes] = useState<Set<string>>(
    () => new Set(),
  );
  const [isPreparingImport, setIsPreparingImport] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const hasMountedSearch = useRef(false);

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / pagination.pageSize),
  );

  useEffect(() => {
    void fetchSteels({ is_active: true });
    void fetchSteelTypes();
    void fetchSteelStatuses();
    void fetchSuppliers();
  }, [fetchSteels, fetchSteelStatuses, fetchSteelTypes, fetchSuppliers]);

  useEffect(() => {
    if (!hasMountedSearch.current) {
      hasMountedSearch.current = true;
      return;
    }

    const searchTimer = window.setTimeout(() => {
      const keyword = searchText.trim();
      void fetchSteels({
        search: keyword || undefined,
        steel_type: filterSteelType === ALL_VALUE ? undefined : filterSteelType,
        status: filterStatus === ALL_VALUE ? undefined : filterStatus,
        is_active: true,
      });
    }, 250);

    return () => window.clearTimeout(searchTimer);
  }, [fetchSteels, filterStatus, filterSteelType, searchText]);

  const formatStatus = useCallback(
    (status?: string) =>
      status ? t(`common.status.${status}`, { defaultValue: status }) : "-",
    [t],
  );

  const statusOptions = useMemo(() => {
    const values = steelStatuses.length
      ? steelStatuses.map((status) => status.value)
      : ["available", "reserved", "used", "scrapped", "maintenance"];
    return [
      { value: ALL_VALUE, label: t("materials.filters.allStatuses") },
      ...values.map((value) => ({
        value,
        label: formatStatus(value),
      })),
    ];
  }, [formatStatus, steelStatuses, t]);

  const formStatusOptions = useMemo(
    () =>
      statusOptions
        .filter((option) => option.value !== ALL_VALUE)
        .map((option) => ({
          value: option.value,
          label: option.label,
        })),
    [statusOptions],
  );

  const steelTypeOptions = useMemo(() => {
    const values = new Set<string>();
    steelTypes.forEach((type) => values.add(type));
    PRESET_STEELS.forEach((steel) => {
      if (steel.steel_type) values.add(steel.steel_type);
    });
    steels.forEach((steel) => {
      if (steel.steel_type) values.add(steel.steel_type);
    });
    return [
      { value: ALL_VALUE, label: t("materials.filters.allSteelTypes") },
      ...Array.from(values)
        .sort((a, b) => a.localeCompare(b))
        .map((value) => ({ value, label: value })),
    ];
  }, [steelTypes, steels, t]);

  const formSteelTypeOptions = useMemo(
    () => steelTypeOptions.filter((option) => option.value !== ALL_VALUE),
    [steelTypeOptions],
  );

  const supplierOptions = useMemo(
    () =>
      suppliers.map((supplier) => ({
        value: supplier.id,
        label: supplier.name,
      })),
    [suppliers],
  );

  const runSearch = useCallback(
    (
      keyword = searchText.trim(),
      steelType = filterSteelType,
      status = filterStatus,
    ) => {
      void fetchSteels({
        search: keyword || undefined,
        steel_type: steelType === ALL_VALUE ? undefined : steelType,
        status: status === ALL_VALUE ? undefined : status,
        is_active: true,
      });
    },
    [fetchSteels, filterStatus, filterSteelType, searchText],
  );

  const updateFormField = <Key extends keyof SteelFormState>(
    key: Key,
    value: SteelFormState[Key],
  ) => {
    setFormState((current) => ({ ...current, [key]: value }));
  };

  const openEditor = (steel?: Steel) => {
    setEditingSteel(steel || null);
    setFormState(
      steel
        ? {
            material_code: steel.material_code || "",
            material_name: steel.material_name || "",
            steel_type: steel.steel_type || "",
            material_standard: steel.material_standard || "",
            density: steel.density == null ? "" : String(steel.density),
            unit_price:
              steel.unit_price == null ? "" : String(steel.unit_price),
            surface_treatment: steel.surface_treatment || "",
            status: steel.status || DEFAULT_STATUS,
            supplier_id: steel.supplier_id || "",
            notes: steel.notes || "",
            is_active: steel.is_active ?? true,
          }
        : emptySteelForm(),
    );
    setIsEditorOpen(true);
  };

  const closeEditor = () => {
    if (isSaving) return;
    setIsEditorOpen(false);
    setEditingSteel(null);
    setFormState(emptySteelForm());
  };

  const buildPayload = (): SteelCreate | null => {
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
      steel_type: formState.steel_type.trim(),
      material_standard: formState.material_standard.trim(),
      density: toOptionalNumber(formState.density),
      unit_price: toOptionalNumber(formState.unit_price),
      surface_treatment: formState.surface_treatment.trim(),
      status: formState.status || DEFAULT_STATUS,
      supplier_id: formState.supplier_id,
      notes: formState.notes.trim(),
      is_active: formState.is_active,
      attributes: editingSteel?.attributes || {},
    });
  };

  const handleSave = async () => {
    const payload = buildPayload();
    if (!payload) return;

    try {
      setIsSaving(true);
      if (editingSteel) {
        await steelApi.updateSteel(editingSteel.id, payload);
        uiToast.success(t("steels.messages.updated"));
      } else {
        await steelApi.createSteel(payload);
        uiToast.success(t("steels.messages.created"));
      }
      setIsEditorOpen(false);
      setEditingSteel(null);
      setFormState(emptySteelForm());
      void fetchSteels();
    } catch (saveError: any) {
      uiToast.error(
        saveError.response?.data?.detail ||
          saveError.message ||
          t("steels.messages.saveFailed"),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await steelApi.deleteSteel(deleteTarget.id);
      uiToast.success(t("steels.messages.deleted"));
      setDeleteTarget(null);
      void fetchSteels();
    } catch (deleteError: any) {
      uiToast.error(
        deleteError.response?.data?.detail ||
          deleteError.message ||
          t("steels.messages.deleteFailed"),
      );
      throw deleteError;
    }
  };

  const prepareImport = async () => {
    setIsPreparingImport(true);
    setIsImportOpen(true);
    try {
      const response = await steelApi.listSteels({
        skip: 0,
        limit: IMPORT_LOOKUP_LIMIT,
        is_active: true,
      });
      setExistingImportCodes(
        new Set(response.data.map((steel) => steel.material_code)),
      );
    } catch {
      setExistingImportCodes(new Set(steels.map((item) => item.material_code)));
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
      for (const preset of PRESET_STEELS) {
        if (knownCodes.has(preset.material_code)) {
          skipped += 1;
          continue;
        }
        try {
          await steelApi.createSteel(preset);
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
      void fetchSteels({ ...queryParams, is_active: true });
    } finally {
      setIsImporting(false);
    }
  };

  if (error) {
    return <div className="material-page__error">{error}</div>;
  }

  return (
    <div className="theme-page theme-page--management material-management-page">
      <div className="theme-page-toolbar material-toolbar material-toolbar--steel">
        <UiInput
          className="material-toolbar__search"
          radius="full"
          value={searchText}
          placeholder={t("steels.searchPlaceholder")}
          aria-label={t("steels.searchPlaceholder")}
          onValueChange={setSearchText}
          onKeyDown={(event) => {
            if (event.key === "Enter") runSearch();
          }}
        />
        <Popover placement="bottom-end" showArrow>
          <PopoverTrigger>
            <UiButton
              isIconOnly
              radius="full"
              className="material-button material-filter-button"
              aria-label={t("materials.filters.action")}
            >
              <FilterIcon />
            </UiButton>
          </PopoverTrigger>
          <PopoverContent className="material-filter-popover">
            <div className="material-filter-popover__title">
              {t("materials.filters.action")}
            </div>
            <UiSelect
              className="material-toolbar__select"
              value={filterSteelType}
              options={steelTypeOptions}
              placeholder={t("common.fields.steelType")}
              ariaLabel={t("common.fields.steelType")}
              isDisabled={isLoadingTypes}
              onChange={setFilterSteelType}
            />
            <UiSelect
              className="material-toolbar__select"
              value={filterStatus}
              options={statusOptions}
              placeholder={t("common.fields.status")}
              ariaLabel={t("common.fields.status")}
              isDisabled={isLoadingStatuses}
              onChange={setFilterStatus}
            />
          </PopoverContent>
        </Popover>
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
          {t("steels.addSteel")}
        </UiButton>
      </div>

      <section className="theme-page-panel material-list">
        <div className="material-list__row material-list__row--steel material-list__header">
          <span>{t("common.fields.materialCode")}</span>
          <span>{t("common.fields.materialName")}</span>
          <span>{t("common.fields.steelType")}</span>
          <span>{t("common.fields.materialStandard")}</span>
          <span>{t("common.fields.density")}</span>
          <span>{t("common.fields.actions")}</span>
        </div>
        <div className="material-list__body">
          {isLoading ? (
            <div className="material-list__empty">
              <Spinner size="sm" />
            </div>
          ) : steels.length === 0 ? (
            <div className="material-list__empty">
              <div className="material-empty">
                <EmptyIcon />
                <span>{t("common.empty.noData")}</span>
              </div>
            </div>
          ) : (
            steels.map((steel) => (
              <div
                key={steel.id}
                className="material-list__row material-list__row--steel"
                onDoubleClick={() => openEditor(steel)}
              >
                <span className="material-list__text">
                  <HighlightText
                    text={steel.material_code || ""}
                    keyword={searchText}
                  />
                </span>
                <span className="material-list__text">
                  <HighlightText
                    text={steel.material_name || ""}
                    keyword={searchText}
                  />
                </span>
                <span className="material-list__text">
                  {steel.steel_type ? (
                    <HighlightText
                      text={steel.steel_type}
                      keyword={searchText}
                    />
                  ) : (
                    "-"
                  )}
                </span>
                <span className="material-list__text">
                  {steel.material_standard ? (
                    <HighlightText
                      text={steel.material_standard}
                      keyword={searchText}
                    />
                  ) : (
                    "-"
                  )}
                </span>
                <span className="material-list__number">
                  {steel.density == null ? "-" : `${steel.density} g/cm³`}
                </span>
                <span className="material-list__actions">
                  <UiButton
                    size="sm"
                    radius="full"
                    className="material-button material-button--row"
                    onPress={() => openEditor(steel)}
                  >
                    {t("common.actions.edit")}
                  </UiButton>
                  <UiButton
                    size="sm"
                    radius="full"
                    className="material-button material-button--row material-button--danger"
                    onPress={() => setDeleteTarget(steel)}
                  >
                    {t("common.actions.delete")}
                  </UiButton>
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {pagination.total > pagination.pageSize ? (
        <Pagination
          className="material-page__pagination"
          page={pagination.current}
          total={totalPages}
          onChange={setPage}
          showControls
        />
      ) : null}

      <UiModal
        isOpen={isEditorOpen}
        onOpenChange={(open) => {
          if (!open) closeEditor();
        }}
        title={editingSteel ? t("steels.editSteel") : t("steels.addSteel")}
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
                {t("common.fields.steelType")}
              </span>
              <UiAutocomplete
                value={formState.steel_type}
                options={formSteelTypeOptions}
                placeholder={t("steels.selectSteelType")}
                ariaLabel={t("common.fields.steelType")}
                onChange={(value) => updateFormField("steel_type", value)}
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
                {t("steels.densityUnit")}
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
                {t("steels.unitPriceUnit")}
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
                {t("common.fields.surfaceTreatment")}
              </span>
              <UiInput
                value={formState.surface_treatment}
                aria-label={t("common.fields.surfaceTreatment")}
                placeholder={t("steels.surfaceTreatmentPlaceholder")}
                onValueChange={(value) =>
                  updateFormField("surface_treatment", value)
                }
              />
            </label>
            <label className="material-field">
              <span className="material-field__label">
                {t("common.fields.status")}
              </span>
              <UiSelect
                value={formState.status}
                options={formStatusOptions}
                placeholder={t("steels.selectStatus")}
                ariaLabel={t("common.fields.status")}
                onChange={(value) => updateFormField("status", value)}
              />
            </label>
            <label className="material-field">
              <span className="material-field__label">
                {t("common.fields.supplier")}
              </span>
              <UiSelect
                value={formState.supplier_id}
                options={supplierOptions}
                placeholder={t("steels.selectSupplier")}
                ariaLabel={t("common.fields.supplier")}
                isDisabled={isLoadingSuppliers || supplierOptions.length === 0}
                onChange={(value) => updateFormField("supplier_id", value)}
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
        title={t("materials.import.steelTitle")}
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
                {PRESET_STEELS.length}
              </div>
              <div className="material-import-summary__label">
                {t("materials.import.total")}
              </div>
            </div>
            <div className="material-import-summary__item">
              <div className="material-import-summary__value">
                {
                  PRESET_STEELS.filter(
                    (item) => !existingImportCodes.has(item.material_code),
                  ).length
                }
              </div>
              <div className="material-import-summary__label">
                {t("materials.import.toCreate")}
              </div>
            </div>
            <div className="material-import-summary__item">
              <div className="material-import-summary__value">
                {
                  PRESET_STEELS.filter((item) =>
                    existingImportCodes.has(item.material_code),
                  ).length
                }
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
              <span>{t("common.fields.steelType")}</span>
              <span>{t("common.fields.density")}</span>
              <span>{t("materials.import.importStatus")}</span>
            </div>
            {isPreparingImport ? (
              <div className="material-list__empty">
                <Spinner size="sm" />
              </div>
            ) : (
              PRESET_STEELS.map((steel) => {
                const exists = existingImportCodes.has(steel.material_code);
                return (
                  <div
                    key={steel.material_code}
                    className="material-import-row"
                  >
                    <span className="material-list__text">
                      {steel.material_code}
                    </span>
                    <span className="material-list__text">
                      {steel.material_name}
                    </span>
                    <span className="material-list__text">
                      {steel.steel_type || "-"}
                    </span>
                    <span className="material-list__number">
                      {steel.density ?? "-"}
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
        title={t("steels.deleteTitle")}
        description={t("steels.deleteContent")}
        confirmText={t("common.actions.delete")}
        cancelText={t("common.actions.cancel")}
        confirmColor="danger"
        onConfirm={handleDelete}
      />
    </div>
  );
});
