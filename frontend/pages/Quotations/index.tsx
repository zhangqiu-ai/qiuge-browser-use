import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import * as XLSX from "xlsx";
import {
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Pagination,
  Tab,
  Tabs,
  UiButton,
  UiInput,
  UiPageHeader,
  UiSelect,
  UiStatusChip,
  UiTextarea,
} from "../../components/ui";
import { useAuthStore, useCustomersStore, useQuotationsStore } from "../../stores";
import { quotationService } from "../../api";
import type { Customer } from "../../api/slice/customer/types";
import type {
  CreateQuotationRequest,
  Quotation,
  QuotationAttachment,
  QuotationAttributes,
  QuotationFormula,
  QuotationItem,
  QuotationTemplate,
  QuotationTemplateField,
  QuotationTemplateSchema,
} from "../../api/slice/quotation/types";
import "./index.css";

type WorkspaceMode = "create" | "edit" | "view";

interface QuotationFormState {
  customer_id: string;
  title: string;
  quotation_number: string;
  status: string;
  currency: string;
  quotation_type: string;
  plastic_type: string;
  steel_type: string;
  total: number;
  notes: string;
  terms_and_conditions: string;
  template_id: string;
  field_values: Record<string, string | number | null>;
  items: QuotationItem[];
  manual_total_override: boolean;
  manual_total_reason: string;
  mold_type: string;
  requirement_level: string;
  mold_life_shots: number | null;
  runner_type: string;
  gate_type: string;
  gate_count: number | null;
  hot_runner_type: string;
  mold_cavity_count: number | null;
  project_owner: string;
  product_name: string;
  delivery_date: string;
}

const buildDefaultTemplateSchema = (
  t: (key: string) => string,
): QuotationTemplateSchema => ({
  name: t("quotations.template.defaults.name"),
  version: 1,
  total_field_id: "final_quote",
  fields: [
    {
      id: "mold_base_cost",
      label: t("quotations.template.defaults.moldBaseCost"),
      type: "number",
      group: t("quotations.template.defaults.moldGroup"),
      required: true,
      default_value: 0,
    },
    {
      id: "cavity_cost",
      label: t("quotations.template.defaults.cavityCost"),
      type: "number",
      group: t("quotations.template.defaults.moldGroup"),
      required: true,
      default_value: 0,
    },
    {
      id: "runner_cost",
      label: t("quotations.template.defaults.runnerCost"),
      type: "number",
      group: t("quotations.template.defaults.moldGroup"),
      default_value: 0,
    },
    {
      id: "tax_rate",
      label: t("quotations.template.defaults.taxRate"),
      type: "number",
      group: t("quotations.template.defaults.taxGroup"),
      default_value: 13,
    },
    {
      id: "profit_rate",
      label: t("quotations.template.defaults.profitRate"),
      type: "number",
      group: t("quotations.template.defaults.profitGroup"),
      default_value: 15,
    },
  ],
  formulas: [
    {
      id: "f1",
      target_field_id: "mold_subtotal",
      target_label: t("quotations.template.defaults.moldSubtotal"),
      expression: "mold_base_cost + cavity_cost + runner_cost",
      precision: 2,
    },
    {
      id: "f2",
      target_field_id: "tax_amount",
      target_label: t("quotations.template.defaults.taxAmount"),
      expression: "mold_subtotal * (tax_rate / 100)",
      precision: 2,
    },
    {
      id: "f3",
      target_field_id: "profit_amount",
      target_label: t("quotations.template.defaults.profitAmount"),
      expression: "mold_subtotal * (profit_rate / 100)",
      precision: 2,
    },
    {
      id: "f4",
      target_field_id: "final_quote",
      target_label: t("quotations.template.defaults.finalQuote"),
      expression: "mold_subtotal + tax_amount + profit_amount + items_subtotal",
      precision: 2,
    },
  ],
});

const emptyForm = (): QuotationFormState => ({
  customer_id: "",
  title: "",
  quotation_number: "",
  status: "draft",
  currency: "CNY",
  quotation_type: "plastic_mold",
  plastic_type: "",
  steel_type: "",
  total: 0,
  notes: "",
  terms_and_conditions: "",
  template_id: "",
  field_values: {},
  items: [],
  manual_total_override: false,
  manual_total_reason: "",
  mold_type: "",
  requirement_level: "",
  mold_life_shots: null,
  runner_type: "",
  gate_type: "",
  gate_count: null,
  hot_runner_type: "",
  mold_cavity_count: null,
  project_owner: "",
  product_name: "",
  delivery_date: "",
});

const fieldDefaults = (schema?: QuotationTemplateSchema) =>
  (schema?.fields || []).reduce<Record<string, string | number | null>>(
    (acc, field) => {
      acc[field.id] = field.default_value ?? null;
      return acc;
    },
    {},
  );

const formatMoney = (currency: string, value: number) =>
  `${currency || "CNY"} ${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
};

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const statusTone = (status: string) => {
  if (["approved", "accepted"].includes(status)) return "success";
  if (["rejected", "cancelled"].includes(status)) return "danger";
  if (["pending", "expired"].includes(status)) return "warning";
  return "default";
};

const readBasicInfo = (attributes?: QuotationAttributes) => {
  const value = attributes?.basic_info;
  return value && typeof value === "object"
    ? (value as Partial<{
        mold_cavity_count: number | null;
        project_owner: string;
        product_name: string;
        delivery_date: string;
      }>)
    : {};
};

export const Quotations = memo(() => {
  const { t } = useTranslation();
  const {
    quotations,
    templates,
    count,
    isLoading,
    error,
    queryParams,
    fetchQuotations,
    fetchTemplates,
    createQuotation,
    updateQuotation,
    deleteQuotation,
    submitQuotation,
    approveQuotation,
    rejectQuotation,
    acceptQuotation,
    expireQuotation,
    cancelQuotation,
    createQuotationExport,
    uploadAttachment,
    deleteAttachment,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    restoreDefaultTemplates,
    validateTemplate,
    copyTemplate,
    calculateQuotation,
  } = useQuotationsStore();
  const { customers, fetchCustomers } = useCustomersStore();
  const permissions = useAuthStore((state) => state.userInfo?.permissions || []);
  const canCreate = permissions.includes("mold:quotation:create");
  const canUpdate = permissions.includes("mold:quotation:update");
  const canApprove = permissions.includes("mold:quotation:approve");
  const canDelete = permissions.includes("mold:quotation:delete");

  const [activeTab, setActiveTab] = useState("quotations");
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("create");
  const [activeQuotation, setActiveQuotation] = useState<Quotation | null>(null);
  const [formState, setFormState] = useState<QuotationFormState>(emptyForm);
  const [workspaceTab, setWorkspaceTab] = useState("basic");
  const [calculation, setCalculation] = useState<{
    total: number;
    attributes: Record<string, any>;
  } | null>(null);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<QuotationTemplate | null>(
    null,
  );
  const [templateDraft, setTemplateDraft] = useState<{
    name: string;
    description: string;
    scope: "tenant_shared" | "user_only";
    schema: QuotationTemplateSchema;
  }>({
    name: "",
    description: "",
    scope: "tenant_shared",
    schema: buildDefaultTemplateSchema(t),
  });
  const [templateValidation, setTemplateValidation] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queryParamsRef = useRef(queryParams);
  const hasMountedFiltersRef = useRef(false);

  const statusLabels = useMemo<Record<string, string>>(
    () => ({
      draft: t("quotations.status.draft"),
      pending: t("quotations.status.pending"),
      approved: t("quotations.status.approved"),
      rejected: t("quotations.status.rejected"),
      expired: t("quotations.status.expired"),
      accepted: t("quotations.status.accepted"),
      cancelled: t("quotations.status.cancelled"),
    }),
    [t],
  );

  const moldTypeOptions = useMemo(
    () => [
      {
        value: "plastic_mold",
        label: t("quotations.types.plasticMold"),
      },
      {
        value: "silicone_mold",
        label: t("quotations.types.siliconeMold"),
      },
      { value: "other", label: t("quotations.types.other") },
    ],
    [t],
  );

  const plasticTypeOptions = useMemo(
    () =>
      ["ABS", "PP", "PC", "PA", "POM", "PBT", "TPU"].map((value) => ({
        value,
        label: value,
      })),
    [],
  );

  const steelTypeOptions = useMemo(
    () =>
      ["P20", "H13", "S136", "NAK80", "718", "738"].map((value) => ({
        value,
        label: value,
      })),
    [],
  );

  const projectOwnerOptions = useMemo(
    () => [
      { value: "internal", label: t("quotations.owner.internal") },
      { value: "customer", label: t("quotations.owner.customer") },
      { value: "project_manager", label: t("quotations.owner.projectManager") },
    ],
    [t],
  );

  const selectedTemplate = useMemo(
    () => templates.find((item) => item.id === formState.template_id) || null,
    [formState.template_id, templates],
  );

  const activeSchema =
    selectedTemplate?.template_data?.schema ||
    activeQuotation?.attributes?.template_schema_snapshot;

  useEffect(() => {
    fetchQuotations(queryParams);
    fetchCustomers({ page: 1, size: 999 });
    fetchTemplates({ page: 1, size: 100 });
  }, [fetchCustomers, fetchQuotations, fetchTemplates, queryParams]);

  useEffect(() => {
    queryParamsRef.current = queryParams;
  }, [queryParams]);

  useEffect(() => {
    if (!hasMountedFiltersRef.current) {
      hasMountedFiltersRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      const currentParams = queryParamsRef.current;
      void fetchQuotations({
        ...currentParams,
        page: 1,
        keyword: searchText.trim() || undefined,
        status: statusFilter || undefined,
      });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [fetchQuotations, searchText, statusFilter]);

  useEffect(() => {
    if (!workspaceOpen) return;
    let cancelled = false;
    const run = async () => {
      try {
        const result = await calculateQuotation({
          template_id: formState.template_id || undefined,
          field_values: formState.field_values,
          items: formState.items,
          attributes: activeQuotation?.attributes,
          total: formState.total,
          manual_total_override: formState.manual_total_override,
          manual_total_reason: formState.manual_total_reason,
        });
        if (!cancelled) setCalculation(result);
      } catch {
        if (!cancelled) setCalculation(null);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [
    activeQuotation?.attributes,
    calculateQuotation,
    formState.field_values,
    formState.items,
    formState.manual_total_override,
    formState.manual_total_reason,
    formState.template_id,
    formState.total,
    workspaceOpen,
  ]);

  const updateForm = <K extends keyof QuotationFormState>(
    key: K,
    value: QuotationFormState[K],
  ) => setFormState((current) => ({ ...current, [key]: value }));

  const loadQuotation = useCallback(async (record: Quotation) => {
    const full = await quotationService.getQuotation(record.id);
    const quotation = (full as any).data || full;
    const basicInfo = readBasicInfo(quotation.attributes);
    setActiveQuotation(quotation);
    setFormState({
      ...emptyForm(),
      customer_id: quotation.customer_id || "",
      title: quotation.title || "",
      quotation_number: quotation.quotation_number || "",
      status: quotation.status || "draft",
      currency: quotation.currency || "CNY",
      quotation_type: quotation.quotation_type || "plastic_mold",
      plastic_type: quotation.plastic_type || "",
      steel_type: quotation.steel_type || "",
      total: Number(quotation.total || 0),
      notes: quotation.notes || "",
      terms_and_conditions: quotation.terms_and_conditions || "",
      template_id: quotation.attributes?.template_id || "",
      field_values: quotation.attributes?.field_values || {},
      items: quotation.items || [],
      manual_total_override:
        quotation.attributes?.manual_total_override || !quotation.attributes?.template_id,
      manual_total_reason: quotation.attributes?.manual_total_reason || "",
      mold_type: quotation.mold_type || "",
      requirement_level: quotation.requirement_level || "",
      mold_life_shots: quotation.mold_life_shots ?? null,
      runner_type: quotation.runner_type || "",
      gate_type: quotation.gate_type || "",
      gate_count: quotation.gate_count ?? null,
      hot_runner_type: quotation.hot_runner_type || "",
      mold_cavity_count: basicInfo.mold_cavity_count ?? null,
      project_owner: basicInfo.project_owner || "",
      product_name: basicInfo.product_name || "",
      delivery_date: basicInfo.delivery_date || "",
    });
    setWorkspaceTab("basic");
    setWorkspaceMode("view");
    setWorkspaceOpen(true);
  }, []);

  const openCreate = () => {
    const template = templates[0];
    setActiveQuotation(null);
    setWorkspaceMode("create");
    setWorkspaceTab("basic");
    setFormState({
      ...emptyForm(),
      template_id: template?.id || "",
      field_values: fieldDefaults(template?.template_data?.schema),
    });
    setWorkspaceOpen(true);
  };

  const startEdit = () => {
    setWorkspaceMode(activeQuotation ? "edit" : "create");
  };

  const closeWorkspace = () => {
    setWorkspaceOpen(false);
    setActiveQuotation(null);
    setCalculation(null);
    setFormState(emptyForm());
  };

  const saveQuotation = async (statusOverride?: string) => {
    const payload: CreateQuotationRequest = {
      customer_id: formState.customer_id,
      title: formState.title,
      quotation_number: formState.quotation_number || undefined,
      status: statusOverride || formState.status,
      currency: formState.currency,
      quotation_type: formState.quotation_type,
      plastic_type: formState.plastic_type || undefined,
      steel_type: formState.steel_type || undefined,
      total: calculation?.total ?? formState.total,
      notes: formState.notes,
      terms_and_conditions: formState.terms_and_conditions,
      items: formState.items,
      attributes: {
        ...(activeQuotation?.attributes || {}),
        basic_info: {
          mold_cavity_count: formState.mold_cavity_count,
          project_owner: formState.project_owner,
          product_name: formState.product_name,
          delivery_date: formState.delivery_date,
        },
      },
      template_id: formState.template_id || undefined,
      field_values: formState.field_values,
      manual_total_override: formState.manual_total_override,
      manual_total_reason: formState.manual_total_reason || undefined,
      mold_type: formState.mold_type || undefined,
      requirement_level: formState.requirement_level || undefined,
      mold_life_shots: formState.mold_life_shots ?? undefined,
      runner_type: formState.runner_type || undefined,
      gate_type: formState.gate_type || undefined,
      gate_count: formState.gate_count ?? undefined,
      hot_runner_type: formState.hot_runner_type || undefined,
    };
    if (activeQuotation && workspaceMode === "edit") {
      await updateQuotation({ ...payload, id: activeQuotation.id });
    } else {
      await createQuotation(payload);
    }
    closeWorkspace();
  };

  const runStatusAction = async (record: Quotation, action: string) => {
    if (action === "delete") {
      if (window.confirm(t("quotations.confirm.delete"))) {
        await deleteQuotation(record.id);
      }
      return;
    }
    if (action === "reject") {
      const reason = window.prompt(t("quotations.prompts.rejectReason"));
      if (reason) await rejectQuotation(record.id, reason);
      return;
    }
    if (action === "cancel") {
      const reason = window.prompt(t("quotations.prompts.cancelReason")) || "";
      await cancelQuotation(record.id, reason);
      return;
    }
    const handlers: Record<string, () => Promise<void>> = {
      submit: () => submitQuotation(record.id),
      approve: () => approveQuotation(record.id),
      accept: () => acceptQuotation(record.id),
      expire: () => expireQuotation(record.id),
    };
    await handlers[action]?.();
  };

  const hasRowActions = useCallback(
    (record: Quotation) =>
      canDelete ||
      (canUpdate &&
        ["draft", "pending", "approved", "rejected"].includes(record.status)) ||
      (canApprove && record.status === "pending"),
    [canApprove, canDelete, canUpdate],
  );

  const addItem = () => {
    updateForm("items", [
      ...formState.items,
      {
        id: crypto.randomUUID(),
        category: "",
        name: "",
        quantity: 1,
        unit: t("quotations.units.item"),
        unit_price: 0,
        total_price: 0,
        description: "",
      },
    ]);
  };

  const updateItem = (index: number, patch: Partial<QuotationItem>) => {
    const next = [...formState.items];
    const merged = { ...next[index], ...patch };
    const quantity = Number(merged.quantity || 0);
    const unitPrice = Number(merged.unit_price || 0);
    next[index] = {
      ...merged,
      quantity,
      unit_price: unitPrice,
      total_price: quantity * unitPrice,
    };
    updateForm("items", next);
  };

  const removeItem = (index: number) => {
    updateForm(
      "items",
      formState.items.filter((_, itemIndex) => itemIndex !== index),
    );
  };

  const updateTemplateField = (
    index: number,
    patch: Partial<QuotationTemplateField>,
  ) => {
    const fields = [...templateDraft.schema.fields];
    fields[index] = { ...fields[index], ...patch };
    setTemplateDraft((current) => ({
      ...current,
      schema: { ...current.schema, fields },
    }));
  };

  const updateTemplateFormula = (
    index: number,
    patch: Partial<QuotationFormula>,
  ) => {
    const formulas = [...templateDraft.schema.formulas];
    formulas[index] = { ...formulas[index], ...patch };
    setTemplateDraft((current) => ({
      ...current,
      schema: { ...current.schema, formulas },
    }));
  };

  const openTemplateEditor = (template?: QuotationTemplate) => {
    setEditingTemplate(template || null);
    setTemplateValidation("");
    setTemplateDraft({
      name: template?.name || "",
      description: template?.description || "",
      scope: template?.template_data?.scope || "tenant_shared",
      schema: template?.template_data?.schema || buildDefaultTemplateSchema(t),
    });
    setTemplateOpen(true);
  };

  const saveTemplate = async () => {
    if (editingTemplate) {
      await updateTemplate(editingTemplate.id, templateDraft);
    } else {
      await createTemplate(templateDraft);
    }
    setTemplateOpen(false);
  };

  const runTemplateValidation = async () => {
    const result = await validateTemplate(templateDraft.schema);
    setTemplateValidation(
      result.valid
        ? t("quotations.template.validationPassed")
        : result.errors.join("; "),
    );
  };

  const onTemplateChange = (templateId: string) => {
    const template = templates.find((item) => item.id === templateId);
    updateForm("template_id", templateId);
    updateForm("field_values", fieldDefaults(template?.template_data?.schema));
    updateForm("manual_total_override", false);
  };

  const uploadSelectedFile = async (file?: File) => {
    if (!file || !activeQuotation) return;
    await uploadAttachment(activeQuotation.id, file);
    await loadQuotation(activeQuotation);
  };

  const downloadAttachment = async (attachment: QuotationAttachment) => {
    const result = await quotationService.downloadAttachment(attachment.file_url);
    downloadBlob(result.blob, result.fileName || attachment.file_name);
  };

  const removeAttachment = async (attachment: QuotationAttachment) => {
    if (!activeQuotation) return;
    if (window.confirm(t("quotations.confirm.deleteAttachment"))) {
      await deleteAttachment(activeQuotation.id, attachment.id);
      await loadQuotation(activeQuotation);
    }
  };

  const exportExcel = async () => {
    if (!activeQuotation) return;
    const rows = [
      {
        type: t("quotations.export.summary"),
        key: activeQuotation.quotation_number,
        label: activeQuotation.title,
        value: formatMoney(formState.currency, calculation?.total ?? formState.total),
      },
      ...(activeSchema?.fields || []).map((field) => ({
        type: t("quotations.workspace.calculation"),
        key: field.id,
        label: field.label,
        value: formState.field_values[field.id] ?? "",
      })),
      ...Object.entries(calculation?.attributes?.calculated || {}).map(
        ([key, value]) => ({
          type: t("quotations.workspace.results"),
          key,
          label: key,
          value,
        }),
      ),
      ...formState.items.map((item) => ({
        type: t("quotations.workspace.items"),
        key: item.id,
        label: item.name,
        value: item.total_price,
      })),
    ];
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Quotation");
    const buffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    downloadBlob(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      `${activeQuotation.quotation_number}.xlsx`,
    );
    await createQuotationExport(activeQuotation.id, {
      export_type: "excel",
      file_name: `${activeQuotation.quotation_number}.xlsx`,
    });
  };

  const exportPdf = async () => {
    if (!activeQuotation) return;
    const html = buildPrintHtml({
      quotation: activeQuotation,
      customer: customers.find((item) => item.id === formState.customer_id),
      schema: activeSchema,
      form: formState,
      total: calculation?.total ?? formState.total,
      t,
    });
    const popup = window.open("", "_blank", "width=960,height=720");
    if (!popup) return;
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    popup.print();
    await createQuotationExport(activeQuotation.id, {
      export_type: "pdf",
      file_name: `${activeQuotation.quotation_number}.pdf`,
    });
  };

  const renderFieldInput = (field: QuotationTemplateField) => {
    const value = formState.field_values[field.id];
    const setValue = (nextValue: string | number | null) =>
      updateForm("field_values", {
        ...formState.field_values,
        [field.id]: nextValue,
      });
    if (field.type === "select") {
      return (
        <UiSelect
          ariaLabel={field.label}
          value={value == null ? "" : String(value)}
          onChange={setValue}
          placeholder={field.label}
          options={(field.options || []).map((option) => ({
            label: option.label,
            value: option.value,
          }))}
          isDisabled={workspaceMode === "view"}
        />
      );
    }
    if (field.type === "textarea") {
      return (
        <UiTextarea
          value={value == null ? "" : String(value)}
          onValueChange={setValue}
          isDisabled={workspaceMode === "view"}
        />
      );
    }
    return (
      <UiInput
        type={field.type === "number" ? "number" : "text"}
        value={value == null ? "" : String(value)}
        onValueChange={(next) =>
          setValue(field.type === "number" ? Number(next || 0) : next)
        }
        isDisabled={workspaceMode === "view" || field.type === "readonly"}
      />
    );
  };

  if (error) {
    return <div className="quotation-page__error">{error}</div>;
  }

  return (
    <div className="theme-page theme-page--management quotation-page">
      {!workspaceOpen ? (
        <>
          <Tabs
            selectedKey={activeTab}
            onSelectionChange={(key) => setActiveTab(String(key))}
            variant="underlined"
            className="quotation-page__tabs"
          >
            <Tab key="quotations" title={t("quotations.tabs.quotations")} />
            <Tab key="templates" title={t("quotations.tabs.templates")} />
          </Tabs>

          {activeTab === "quotations" ? (
            <>
              <div className="theme-page-toolbar quotation-toolbar">
                <UiInput
                  radius="full"
                  value={searchText}
                  onValueChange={setSearchText}
                  placeholder={t("quotations.search.placeholder")}
                  className="quotation-toolbar__search"
                  classNames={{
                    inputWrapper: "quotation-control quotation-control--search",
                  }}
                />
                <UiSelect
                  value={statusFilter}
                  onChange={setStatusFilter}
                  placeholder={t("quotations.filters.status")}
                  className="quotation-toolbar__status"
                  options={[
                    { value: "", label: t("quotations.filters.allStatuses") },
                    ...Object.entries(statusLabels).map(([value, label]) => ({
                      value,
                      label,
                    })),
                  ]}
                />
                {canCreate ? (
                  <UiButton
                    radius="full"
                    variant="solid"
                    className="quotation-button quotation-button--primary"
                    onPress={openCreate}
                  >
                    {t("quotations.actions.create")}
                  </UiButton>
                ) : null}
              </div>

              <section
                aria-label={t("quotations.tabs.quotations")}
                className="theme-page-panel quotation-list"
              >
                <div className="quotation-list__header quotation-list__row">
                  <span>{t("quotations.columns.number")}</span>
                  <span>{t("quotations.columns.title")}</span>
                  <span>{t("quotations.columns.customer")}</span>
                  <span>{t("quotations.columns.total")}</span>
                  <span>{t("quotations.columns.status")}</span>
                  <span>{t("quotations.columns.actions")}</span>
                </div>
                <div className="quotation-list__body">
                  {isLoading ? (
                    <div className="theme-page-empty quotation-list__empty">
                      {t("common.status.loading")}
                    </div>
                  ) : quotations.length === 0 ? (
                    <div className="theme-page-empty quotation-list__empty">
                      {t("quotations.empty.noData")}
                    </div>
                  ) : (
                    quotations.map((record) => (
                      <div key={record.id} className="quotation-list__row">
                        <button
                          type="button"
                          className="quotation-record-number"
                          onClick={() => void loadQuotation(record)}
                        >
                          {record.quotation_number}
                        </button>
                        <span className="quotation-list__text">
                          {record.title || "-"}
                        </span>
                        <span className="quotation-list__text">
                          {record.customer?.name || "-"}
                        </span>
                        <strong className="quotation-list__amount">
                          {formatMoney(record.currency, record.total)}
                        </strong>
                        <UiStatusChip
                          tone={statusTone(record.status)}
                          className="quotation-status-chip"
                        >
                          {statusLabels[record.status] || record.status}
                        </UiStatusChip>
                        <div className="quotation-table__actions">
                          <UiButton
                            size="sm"
                            radius="full"
                            className="quotation-button quotation-button--row"
                            onPress={() => void loadQuotation(record)}
                          >
                            {t("common.actions.view")}
                          </UiButton>
                          <Dropdown>
                            <DropdownTrigger>
                              <UiButton
                                size="sm"
                                radius="full"
                                className="quotation-button quotation-button--row"
                                isDisabled={!hasRowActions(record)}
                              >
                                {t("quotations.actions.more")}
                              </UiButton>
                            </DropdownTrigger>
                            <DropdownMenu
                              aria-label={t("quotations.actions.more")}
                              onAction={(key) =>
                                void runStatusAction(record, String(key))
                              }
                            >
                              {record.status === "draft" && canUpdate ? (
                                <DropdownItem key="submit">
                                  {t("quotations.actions.submit")}
                                </DropdownItem>
                              ) : null}
                              {record.status === "pending" && canApprove ? (
                                <DropdownItem key="approve">
                                  {t("quotations.actions.approve")}
                                </DropdownItem>
                              ) : null}
                              {record.status === "pending" && canApprove ? (
                                <DropdownItem key="reject">
                                  {t("quotations.actions.reject")}
                                </DropdownItem>
                              ) : null}
                              {record.status === "approved" && canUpdate ? (
                                <DropdownItem key="accept">
                                  {t("quotations.actions.accept")}
                                </DropdownItem>
                              ) : null}
                              {["pending", "approved"].includes(record.status) &&
                              canUpdate ? (
                                <DropdownItem key="expire">
                                  {t("quotations.actions.expire")}
                                </DropdownItem>
                              ) : null}
                              {!["accepted", "cancelled", "expired"].includes(
                                record.status,
                              ) && canUpdate ? (
                                <DropdownItem key="cancel">
                                  {t("quotations.actions.cancel")}
                                </DropdownItem>
                              ) : null}
                              {canDelete ? (
                                <DropdownItem key="delete" className="text-danger">
                                  {t("common.actions.delete")}
                                </DropdownItem>
                              ) : null}
                            </DropdownMenu>
                          </Dropdown>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
              <Pagination
                className="quotation-page__pagination"
                page={queryParams.page || 1}
                total={Math.max(1, Math.ceil(count / (queryParams.size || 10)))}
                onChange={(page) =>
                  void fetchQuotations({ ...queryParams, page, size: queryParams.size || 10 })
                }
              />
            </>
          ) : (
            <TemplateManagementView
              templates={templates}
              isLoading={isLoading}
              t={t}
              onCreate={() => openTemplateEditor()}
              onEdit={openTemplateEditor}
              onCopy={(template) =>
                void copyTemplate(
                  template.id,
                  `${template.name} ${t("quotations.template.copySuffix")}`,
                )
              }
              onDelete={(template) => void deleteTemplate(template.id)}
              onRestore={() => void restoreDefaultTemplates()}
            />
          )}
        </>
      ) : null}

      {workspaceOpen ? (
        <section className="theme-page-panel quotation-workspace-page">
          <header className="quotation-workspace__header">
            <UiPageHeader
              title={
                workspaceMode === "create"
                  ? t("quotations.workspace.createTitle")
                  : workspaceMode === "edit"
                    ? t("quotations.workspace.editTitle")
                    : t("quotations.workspace.viewTitle")
              }
              description={formState.quotation_number || formState.title || undefined}
              onBack={closeWorkspace}
              backLabel={t("common.actions.back")}
              meta={
                <UiSelect
                  value={formState.template_id}
                  onChange={onTemplateChange}
                  placeholder={t("quotations.workspace.template")}
                  isDisabled={workspaceMode === "view"}
                  className="quotation-workspace__template-select"
                  ariaLabel={t("quotations.workspace.template")}
                  options={templates.map((template) => ({
                    value: template.id,
                    label: template.name,
                  }))}
                />
              }
              actions={
                <div className="quotation-workspace__header-actions">
                  <UiStatusChip tone={statusTone(formState.status)}>
                    {statusLabels[formState.status] || formState.status}
                  </UiStatusChip>
                  {workspaceMode !== "view" ? (
                    <>
                      <span className="quotation-workspace__action-divider" />
                      <UiButton
                        radius="md"
                        className="quotation-button quotation-button--outline"
                        onPress={() => void saveQuotation("draft")}
                      >
                        {t("quotations.actions.saveDraft")}
                      </UiButton>
                      <UiButton
                        radius="md"
                        variant="solid"
                        className="quotation-button quotation-button--primary"
                        onPress={() => void saveQuotation()}
                      >
                        {t("quotations.actions.saveQuotation")}
                      </UiButton>
                    </>
                  ) : null}
                  {workspaceMode === "view" && canUpdate ? (
                    <UiButton
                      radius="md"
                      variant="solid"
                      className="quotation-button quotation-button--primary"
                      onPress={startEdit}
                    >
                      {t("common.actions.edit")}
                    </UiButton>
                  ) : null}
                </div>
              }
            />
          </header>
          <div className="quotation-modal__body">
            <Tabs
              selectedKey={workspaceTab}
              onSelectionChange={(key) => setWorkspaceTab(String(key))}
              variant="underlined"
            >
              <Tab key="basic" title={t("quotations.workspace.basic")}>
                <div className="quotation-basic-notices">
                  <div className="quotation-basic-notice">
                    <span className="quotation-basic-notice__icon">i</span>
                    <span>
                      {t("quotations.workspace.templateApplied", {
                        name:
                          selectedTemplate?.name ||
                          t("quotations.workspace.template"),
                      })}
                    </span>
                  </div>
                  <div className="quotation-basic-notice quotation-basic-notice--success">
                    <span className="quotation-basic-notice__icon">✓</span>
                    <span>{t("quotations.workspace.autoNumberHint")}</span>
                  </div>
                </div>
                <div className="quotation-basic-grid">
                  <label className="quotation-basic-field quotation-basic-field--required">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.title")}
                    </span>
                    <UiInput
                      value={formState.title}
                      onValueChange={(value) => updateForm("title", value)}
                      placeholder={t("quotations.placeholders.title")}
                      aria-label={t("quotations.fields.title")}
                      isDisabled={workspaceMode === "view"}
                    />
                  </label>
                  <label className="quotation-basic-field quotation-basic-field--required">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.customer")}
                    </span>
                    <UiSelect
                      value={formState.customer_id}
                      onChange={(value) => updateForm("customer_id", value)}
                      placeholder={t("quotations.placeholders.customer")}
                      isDisabled={workspaceMode === "view"}
                      ariaLabel={t("quotations.fields.customer")}
                      options={customers.map((customer: Customer) => ({
                        value: customer.id,
                        label: customer.name,
                      }))}
                    />
                  </label>
                  <label className="quotation-basic-field quotation-basic-field--required">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.number")}
                    </span>
                    <UiInput
                      value={formState.quotation_number}
                      onValueChange={(value) =>
                        updateForm("quotation_number", value)
                      }
                      placeholder={t("quotations.placeholders.autoNumber")}
                      aria-label={t("quotations.fields.number")}
                      isDisabled={workspaceMode !== "edit"}
                    />
                  </label>
                  <label className="quotation-basic-field quotation-basic-field--required">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.currency")}
                    </span>
                    <UiSelect
                      value={formState.currency}
                      onChange={(value) => updateForm("currency", value)}
                      placeholder={t("quotations.fields.currency")}
                      isDisabled={workspaceMode === "view"}
                      ariaLabel={t("quotations.fields.currency")}
                      options={["CNY", "USD", "EUR"].map((value) => ({
                        value,
                        label: value,
                      }))}
                    />
                  </label>
                  <label className="quotation-basic-field quotation-basic-field--required">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.moldType")}
                    </span>
                    <UiSelect
                      value={formState.quotation_type}
                      onChange={(value) => updateForm("quotation_type", value)}
                      placeholder={t("quotations.placeholders.moldType")}
                      isDisabled={workspaceMode === "view"}
                      ariaLabel={t("quotations.fields.moldType")}
                      options={moldTypeOptions}
                    />
                  </label>
                  <label className="quotation-basic-field quotation-basic-field--required">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.plastic")}
                    </span>
                    <UiSelect
                      value={formState.plastic_type}
                      onChange={(value) => updateForm("plastic_type", value)}
                      placeholder={t("quotations.placeholders.plastic")}
                      ariaLabel={t("quotations.fields.plastic")}
                      isDisabled={workspaceMode === "view"}
                      options={plasticTypeOptions}
                    />
                  </label>
                  <label className="quotation-basic-field quotation-basic-field--required">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.steel")}
                    </span>
                    <UiSelect
                      value={formState.steel_type}
                      onChange={(value) => updateForm("steel_type", value)}
                      placeholder={t("quotations.placeholders.steel")}
                      ariaLabel={t("quotations.fields.steel")}
                      isDisabled={workspaceMode === "view"}
                      options={steelTypeOptions}
                    />
                  </label>
                  <label className="quotation-basic-field">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.productName")}
                    </span>
                    <UiInput
                      value={formState.product_name}
                      onValueChange={(value) => updateForm("product_name", value)}
                      placeholder={t("quotations.placeholders.productName")}
                      aria-label={t("quotations.fields.productName")}
                      isDisabled={workspaceMode === "view"}
                    />
                  </label>
                  <label className="quotation-basic-field">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.moldCavities")}
                    </span>
                    <UiInput
                      type="number"
                      value={
                        formState.mold_cavity_count == null
                          ? ""
                          : String(formState.mold_cavity_count)
                      }
                      onValueChange={(value) =>
                        updateForm(
                          "mold_cavity_count",
                          value ? Number(value) : null,
                        )
                      }
                      placeholder={t("quotations.placeholders.moldCavities")}
                      aria-label={t("quotations.fields.moldCavities")}
                      isDisabled={workspaceMode === "view"}
                      endContent={
                        <span className="quotation-basic-field__unit">
                          {t("quotations.units.cavity")}
                        </span>
                      }
                    />
                  </label>
                  <label className="quotation-basic-field">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.projectOwner")}
                    </span>
                    <UiSelect
                      value={formState.project_owner}
                      onChange={(value) => updateForm("project_owner", value)}
                      placeholder={t("quotations.placeholders.projectOwner")}
                      ariaLabel={t("quotations.fields.projectOwner")}
                      isDisabled={workspaceMode === "view"}
                      options={projectOwnerOptions}
                    />
                  </label>
                  <label className="quotation-basic-field">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.deliveryDate")}
                    </span>
                    <UiInput
                      type="date"
                      value={formState.delivery_date}
                      onValueChange={(value) => updateForm("delivery_date", value)}
                      placeholder={t("quotations.placeholders.deliveryDate")}
                      aria-label={t("quotations.fields.deliveryDate")}
                      isDisabled={workspaceMode === "view"}
                    />
                  </label>
                  <label className="quotation-basic-field quotation-basic-field--textarea">
                    <span className="quotation-basic-field__label">
                      {t("quotations.fields.notes")}
                    </span>
                    <span className="quotation-basic-field__textarea">
                      <UiTextarea
                        value={formState.notes}
                        onValueChange={(value) => updateForm("notes", value)}
                        placeholder={t("quotations.placeholders.notes")}
                        aria-label={t("quotations.fields.notes")}
                        isDisabled={workspaceMode === "view"}
                        maxLength={500}
                      />
                      <span className="quotation-basic-field__counter">
                        {formState.notes.length}/500
                      </span>
                    </span>
                  </label>
                </div>
              </Tab>
              <Tab key="calculation" title={t("quotations.workspace.calculation")}>
                <div className="quotation-calculation-grid">
                  {(activeSchema?.fields || []).map((field) => (
                    <label key={field.id} className="quotation-field">
                      <span>
                        {field.label}
                        {field.unit ? ` (${field.unit})` : ""}
                      </span>
                      {renderFieldInput(field)}
                    </label>
                  ))}
                </div>
                <div className="quotation-results">
                  {Object.entries(calculation?.attributes?.calculated || {}).map(
                    ([key, value]) => (
                      <div key={key}>
                        <span>{key}</span>
                        <strong>{formatMoney(formState.currency, Number(value))}</strong>
                      </div>
                    ),
                  )}
                </div>
                <label className="quotation-field quotation-field--wide">
                  <span>{t("quotations.fields.manualReason")}</span>
                  <UiTextarea
                    value={formState.manual_total_reason}
                    onValueChange={(value) => updateForm("manual_total_reason", value)}
                    isDisabled={!formState.manual_total_override || workspaceMode === "view"}
                  />
                </label>
              </Tab>
              <Tab key="items" title={t("quotations.workspace.items")}>
                <div className="quotation-section-toolbar">
                  {workspaceMode !== "view" ? (
                    <UiButton onPress={addItem}>{t("quotations.actions.addItem")}</UiButton>
                  ) : null}
                </div>
                <div className="quotation-items">
                  {formState.items.map((item, index) => (
                    <div key={item.id || index} className="quotation-item-row">
                      <UiInput
                        value={item.category || ""}
                        onValueChange={(value) => updateItem(index, { category: value })}
                        label={t("quotations.items.category")}
                        isDisabled={workspaceMode === "view"}
                      />
                      <UiInput
                        value={item.name || ""}
                        onValueChange={(value) => updateItem(index, { name: value })}
                        label={t("quotations.items.name")}
                        isDisabled={workspaceMode === "view"}
                      />
                      <UiInput
                        type="number"
                        value={String(item.quantity)}
                        onValueChange={(value) =>
                          updateItem(index, { quantity: Number(value || 0) })
                        }
                        label={t("quotations.items.quantity")}
                        isDisabled={workspaceMode === "view"}
                      />
                      <UiInput
                        value={item.unit}
                        onValueChange={(value) => updateItem(index, { unit: value })}
                        label={t("quotations.items.unit")}
                        isDisabled={workspaceMode === "view"}
                      />
                      <UiInput
                        type="number"
                        value={String(item.unit_price)}
                        onValueChange={(value) =>
                          updateItem(index, { unit_price: Number(value || 0) })
                        }
                        label={t("quotations.items.unitPrice")}
                        isDisabled={workspaceMode === "view"}
                      />
                      <div className="quotation-item-row__total">
                        {formatMoney(formState.currency, item.total_price)}
                      </div>
                      {workspaceMode !== "view" ? (
                        <UiButton size="sm" onPress={() => removeItem(index)}>
                          {t("common.actions.delete")}
                        </UiButton>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Tab>
              <Tab key="terms" title={t("quotations.workspace.terms")}>
                <div className="quotation-form-stack">
                  <UiTextarea
                    value={formState.notes}
                    onValueChange={(value) => updateForm("notes", value)}
                    label={t("quotations.fields.notes")}
                    isDisabled={workspaceMode === "view"}
                  />
                  <UiTextarea
                    value={formState.terms_and_conditions}
                    onValueChange={(value) =>
                      updateForm("terms_and_conditions", value)
                    }
                    label={t("quotations.fields.terms")}
                    isDisabled={workspaceMode === "view"}
                  />
                </div>
              </Tab>
              <Tab key="attachments" title={t("quotations.workspace.attachments")}>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    void uploadSelectedFile(file);
                    event.target.value = "";
                  }}
                />
                <div className="quotation-section-toolbar">
                  {activeQuotation && workspaceMode !== "create" ? (
                    <UiButton onPress={() => fileInputRef.current?.click()}>
                      {t("quotations.actions.uploadAttachment")}
                    </UiButton>
                  ) : (
                    <span>{t("quotations.empty.saveBeforeAttachment")}</span>
                  )}
                </div>
                <div className="quotation-attachments">
                  {(activeQuotation?.attributes?.attachments || []).map((attachment) => (
                    <div key={attachment.id} className="quotation-attachment">
                      <div>
                        <strong>{attachment.file_name}</strong>
                        <span>{Math.ceil(attachment.file_size / 1024)} KB</span>
                      </div>
                      <UiButton size="sm" onPress={() => void downloadAttachment(attachment)}>
                        {t("common.actions.download")}
                      </UiButton>
                      {workspaceMode !== "view" ? (
                        <UiButton size="sm" onPress={() => void removeAttachment(attachment)}>
                          {t("common.actions.delete")}
                        </UiButton>
                      ) : null}
                    </div>
                  ))}
                </div>
              </Tab>
              <Tab key="history" title={t("quotations.workspace.history")}>
                <div className="quotation-history">
                  {(activeQuotation?.history || []).map((entry) => (
                    <div key={entry.id}>
                      <strong>{entry.summary || entry.action}</strong>
                      <span>{new Date(entry.created_at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </Tab>
              <Tab key="export" title={t("quotations.workspace.export")}>
                <div className="quotation-export-actions">
                  <UiButton isDisabled={!activeQuotation} onPress={() => void exportPdf()}>
                    {t("quotations.actions.exportPdf")}
                  </UiButton>
                  <UiButton isDisabled={!activeQuotation} onPress={() => void exportExcel()}>
                    {t("quotations.actions.exportExcel")}
                  </UiButton>
                </div>
              </Tab>
            </Tabs>
          </div>
          <footer className="quotation-workspace__footer">
            <div className="quotation-workspace__footer-total">
              <span className="quotation-workspace__footer-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
                  <path d="M8 7h8M8 11h3M13 11h3M8 15h3M13 15h3" />
                </svg>
              </span>
              <span>{t("quotations.workspace.total")}</span>
              <strong>
                {formatMoney(formState.currency, calculation?.total ?? formState.total)}
              </strong>
            </div>
          </footer>
        </section>
      ) : null}

      <Modal
        isOpen={templateOpen}
        onOpenChange={(open) => {
          if (!open) setTemplateOpen(false);
        }}
        size="5xl"
        scrollBehavior="inside"
      >
        <ModalContent className="quotation-modal quotation-template-modal">
          <ModalHeader>
            {editingTemplate
              ? t("quotations.template.editTitle")
              : t("quotations.template.createTitle")}
          </ModalHeader>
          <ModalBody className="quotation-modal__body">
            <div className="quotation-form-grid">
              <UiInput
                value={templateDraft.name}
                onValueChange={(value) =>
                  setTemplateDraft((current) => ({ ...current, name: value }))
                }
                label={t("quotations.template.name")}
                isDisabled={Boolean(editingTemplate?.is_system)}
              />
              <UiSelect
                value={templateDraft.scope}
                onChange={(value) =>
                  setTemplateDraft((current) => ({
                    ...current,
                    scope: value as "tenant_shared" | "user_only",
                  }))
                }
                placeholder={t("quotations.template.scope")}
                isDisabled={Boolean(editingTemplate?.is_system)}
                options={[
                  { value: "tenant_shared", label: t("quotations.template.shared") },
                  { value: "user_only", label: t("quotations.template.private") },
                ]}
              />
              <UiTextarea
                value={templateDraft.description}
                onValueChange={(value) =>
                  setTemplateDraft((current) => ({
                    ...current,
                    description: value,
                  }))
                }
                label={t("quotations.template.description")}
                isDisabled={Boolean(editingTemplate?.is_system)}
              />
              <UiInput
                value={templateDraft.schema.total_field_id}
                onValueChange={(value) =>
                  setTemplateDraft((current) => ({
                    ...current,
                    schema: { ...current.schema, total_field_id: value },
                  }))
                }
                label={t("quotations.template.totalField")}
                isDisabled={Boolean(editingTemplate?.is_system)}
              />
            </div>
            <TemplateBuilder
              t={t}
              schema={templateDraft.schema}
              isReadonly={Boolean(editingTemplate?.is_system)}
              onAddField={() =>
                setTemplateDraft((current) => ({
                  ...current,
                  schema: {
                    ...current.schema,
                    fields: [
                      ...current.schema.fields,
                      {
                        id: `field_${current.schema.fields.length + 1}`,
                        label: "",
                        type: "number",
                        default_value: 0,
                      },
                    ],
                  },
                }))
              }
              onUpdateField={updateTemplateField}
              onRemoveField={(index) =>
                setTemplateDraft((current) => ({
                  ...current,
                  schema: {
                    ...current.schema,
                    fields: current.schema.fields.filter((_, itemIndex) => itemIndex !== index),
                  },
                }))
              }
              onAddFormula={() =>
                setTemplateDraft((current) => ({
                  ...current,
                  schema: {
                    ...current.schema,
                    formulas: [
                      ...current.schema.formulas,
                      {
                        id: `formula_${current.schema.formulas.length + 1}`,
                        target_field_id: "",
                        target_label: "",
                        expression: "",
                        precision: 2,
                      },
                    ],
                  },
                }))
              }
              onUpdateFormula={updateTemplateFormula}
              onRemoveFormula={(index) =>
                setTemplateDraft((current) => ({
                  ...current,
                  schema: {
                    ...current.schema,
                    formulas: current.schema.formulas.filter((_, itemIndex) => itemIndex !== index),
                  },
                }))
              }
            />
            {templateValidation ? (
              <div className="quotation-template-validation">{templateValidation}</div>
            ) : null}
          </ModalBody>
          <ModalFooter>
            <UiButton onPress={() => setTemplateOpen(false)}>
              {t("common.actions.close")}
            </UiButton>
            <UiButton onPress={() => void runTemplateValidation()}>
              {t("quotations.template.validate")}
            </UiButton>
            {!editingTemplate?.is_system ? (
              <UiButton
                radius="full"
                variant="solid"
                className="quotation-button quotation-button--primary"
                onPress={() => void saveTemplate()}
              >
                {t("common.actions.save")}
              </UiButton>
            ) : null}
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
});

function TemplateManagementView({
  templates,
  isLoading,
  t,
  onCreate,
  onEdit,
  onCopy,
  onDelete,
  onRestore,
}: {
  templates: QuotationTemplate[];
  isLoading: boolean;
  t: (key: string) => string;
  onCreate: () => void;
  onEdit: (template: QuotationTemplate) => void;
  onCopy: (template: QuotationTemplate) => void;
  onDelete: (template: QuotationTemplate) => void;
  onRestore: () => void;
}) {
  return (
    <>
      <div className="theme-page-toolbar quotation-toolbar quotation-toolbar--templates">
        <UiButton
          radius="full"
          variant="solid"
          className="quotation-button quotation-button--primary"
          onPress={onCreate}
        >
          {t("quotations.template.create")}
        </UiButton>
        <UiButton
          radius="full"
          className="quotation-button quotation-button--ghost"
          onPress={onRestore}
        >
          {t("quotations.template.restore")}
        </UiButton>
      </div>
      <section
        aria-label={t("quotations.tabs.templates")}
        className="theme-page-panel quotation-list quotation-template-list"
      >
        <div className="quotation-list__header quotation-template-list__row">
          <span>{t("quotations.template.name")}</span>
          <span>{t("quotations.template.scope")}</span>
          <span>{t("quotations.template.system")}</span>
          <span>{t("quotations.columns.actions")}</span>
        </div>
        <div className="quotation-list__body">
          {isLoading ? (
            <div className="theme-page-empty quotation-list__empty">
              {t("common.status.loading")}
            </div>
          ) : templates.length === 0 ? (
            <div className="theme-page-empty quotation-list__empty">
              {t("quotations.empty.noTemplates")}
            </div>
          ) : (
            templates.map((template) => (
              <div key={template.id} className="quotation-template-list__row">
                <button
                  type="button"
                  className="quotation-record-number"
                  onClick={() => onEdit(template)}
                >
                  {template.name}
                </button>
                <span className="quotation-list__text">
                  {template.template_data?.scope === "user_only"
                    ? t("quotations.template.private")
                    : t("quotations.template.shared")}
                </span>
                <span className="quotation-list__text">
                  {template.is_system
                    ? t("common.status.yes")
                    : t("common.status.no")}
                </span>
                <div className="quotation-table__actions">
                  <UiButton
                    size="sm"
                    radius="full"
                    className="quotation-button quotation-button--row"
                    onPress={() => onEdit(template)}
                  >
                    {template.is_system
                      ? t("common.actions.view")
                      : t("common.actions.edit")}
                  </UiButton>
                  <UiButton
                    size="sm"
                    radius="full"
                    className="quotation-button quotation-button--row"
                    onPress={() => onCopy(template)}
                  >
                    {t("common.actions.copy")}
                  </UiButton>
                  {!template.is_system ? (
                    <UiButton
                      size="sm"
                      radius="full"
                      className="quotation-button quotation-button--row"
                      onPress={() => onDelete(template)}
                    >
                      {t("common.actions.delete")}
                    </UiButton>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </>
  );
}

function TemplateBuilder({
  t,
  schema,
  isReadonly,
  onAddField,
  onUpdateField,
  onRemoveField,
  onAddFormula,
  onUpdateFormula,
  onRemoveFormula,
}: {
  t: (key: string) => string;
  schema: QuotationTemplateSchema;
  isReadonly: boolean;
  onAddField: () => void;
  onUpdateField: (index: number, patch: Partial<QuotationTemplateField>) => void;
  onRemoveField: (index: number) => void;
  onAddFormula: () => void;
  onUpdateFormula: (index: number, patch: Partial<QuotationFormula>) => void;
  onRemoveFormula: (index: number) => void;
}) {
  return (
    <div className="quotation-template-builder">
      <section className="quotation-template-editor-section">
        <div className="quotation-section-toolbar">
          <strong>{t("quotations.template.fields")}</strong>
          {!isReadonly ? (
            <UiButton
              size="sm"
              radius="full"
              className="quotation-button quotation-button--row"
              onPress={onAddField}
            >
              {t("quotations.template.addField")}
            </UiButton>
          ) : null}
        </div>
        <div className="quotation-template-grid quotation-template-grid--fields">
          <div className="quotation-template-grid__header">
            <span>{t("quotations.template.fieldId")}</span>
            <span>{t("quotations.template.fieldLabel")}</span>
            <span>{t("quotations.template.fieldType")}</span>
            <span>{t("quotations.template.group")}</span>
            <span>{t("quotations.template.unit")}</span>
            <span>{t("quotations.columns.actions")}</span>
          </div>
          {schema.fields.map((field, index) => (
            <div key={`${field.id}-${index}`} className="quotation-template-row">
              <UiInput
                value={field.id}
                onValueChange={(value) => onUpdateField(index, { id: value })}
                aria-label={t("quotations.template.fieldId")}
                placeholder={t("quotations.template.fieldId")}
                isDisabled={isReadonly}
              />
              <UiInput
                value={field.label}
                onValueChange={(value) => onUpdateField(index, { label: value })}
                aria-label={t("quotations.template.fieldLabel")}
                placeholder={t("quotations.template.fieldLabel")}
                isDisabled={isReadonly}
              />
              <UiSelect
                value={field.type}
                onChange={(value) =>
                  onUpdateField(index, {
                    type: value as QuotationTemplateField["type"],
                  })
                }
                ariaLabel={t("quotations.template.fieldType")}
                placeholder={t("quotations.template.fieldType")}
                isDisabled={isReadonly}
                options={["text", "number", "select", "textarea", "readonly"].map(
                  (value) => ({ value, label: value }),
                )}
              />
              <UiInput
                value={field.group || ""}
                onValueChange={(value) => onUpdateField(index, { group: value })}
                aria-label={t("quotations.template.group")}
                placeholder={t("quotations.template.group")}
                isDisabled={isReadonly}
              />
              <UiInput
                value={field.unit || ""}
                onValueChange={(value) => onUpdateField(index, { unit: value })}
                aria-label={t("quotations.template.unit")}
                placeholder={t("quotations.template.unit")}
                isDisabled={isReadonly}
              />
              {!isReadonly ? (
                <UiButton
                  size="sm"
                  radius="full"
                  className="quotation-button quotation-button--row"
                  onPress={() => onRemoveField(index)}
                >
                  {t("common.actions.delete")}
                </UiButton>
              ) : (
                <span aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
      </section>
      <section className="quotation-template-editor-section">
        <div className="quotation-section-toolbar">
          <strong>{t("quotations.template.formulas")}</strong>
          {!isReadonly ? (
            <UiButton
              size="sm"
              radius="full"
              className="quotation-button quotation-button--row"
              onPress={onAddFormula}
            >
              {t("quotations.template.addFormula")}
            </UiButton>
          ) : null}
        </div>
        <div className="quotation-template-grid quotation-template-grid--formulas">
          <div className="quotation-template-grid__header">
            <span>{t("quotations.template.formulaId")}</span>
            <span>{t("quotations.template.targetField")}</span>
            <span>{t("quotations.template.targetLabel")}</span>
            <span>{t("quotations.template.expression")}</span>
            <span>{t("quotations.columns.actions")}</span>
          </div>
          {schema.formulas.map((formula, index) => (
            <div
              key={`${formula.id}-${index}`}
              className="quotation-template-row quotation-template-row--formula"
            >
              <UiInput
                value={formula.id}
                onValueChange={(value) => onUpdateFormula(index, { id: value })}
                aria-label={t("quotations.template.formulaId")}
                placeholder={t("quotations.template.formulaId")}
                isDisabled={isReadonly}
              />
              <UiInput
                value={formula.target_field_id}
                onValueChange={(value) =>
                  onUpdateFormula(index, { target_field_id: value })
                }
                aria-label={t("quotations.template.targetField")}
                placeholder={t("quotations.template.targetField")}
                isDisabled={isReadonly}
              />
              <UiInput
                value={formula.target_label || ""}
                onValueChange={(value) =>
                  onUpdateFormula(index, { target_label: value })
                }
                aria-label={t("quotations.template.targetLabel")}
                placeholder={t("quotations.template.targetLabel")}
                isDisabled={isReadonly}
              />
              <UiInput
                value={formula.expression}
                onValueChange={(value) =>
                  onUpdateFormula(index, { expression: value })
                }
                aria-label={t("quotations.template.expression")}
                placeholder={t("quotations.template.expression")}
                isDisabled={isReadonly}
              />
              {!isReadonly ? (
                <UiButton
                  size="sm"
                  radius="full"
                  className="quotation-button quotation-button--row"
                  onPress={() => onRemoveFormula(index)}
                >
                  {t("common.actions.delete")}
                </UiButton>
              ) : (
                <span aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function buildPrintHtml({
  quotation,
  customer,
  schema,
  form,
  total,
  t,
}: {
  quotation: Quotation;
  customer?: Customer;
  schema?: QuotationTemplateSchema;
  form: QuotationFormState;
  total: number;
  t: (key: string) => string;
}) {
  const fields = (schema?.fields || [])
    .map(
      (field) =>
        `<tr><td>${escapeHtml(field.label)}</td><td>${escapeHtml(
          form.field_values[field.id],
        )}</td></tr>`,
    )
    .join("");
  const items = form.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.category)}</td><td>${escapeHtml(
          item.name,
        )}</td><td>${escapeHtml(item.quantity)}</td><td>${escapeHtml(
          item.unit,
        )}</td><td>${escapeHtml(item.unit_price)}</td><td>${escapeHtml(
          item.total_price,
        )}</td></tr>`,
    )
    .join("");
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(quotation.quotation_number)}</title>
  <style>
    body{font-family:Arial,"Microsoft YaHei",sans-serif;margin:40px;color:CanvasText}
    h1{font-size:24px;margin:0 0 24px}
    table{width:100%;border-collapse:collapse;margin:16px 0}
    td,th{border:1px solid ButtonBorder;padding:8px;text-align:left}
    .total{font-size:20px;font-weight:700;text-align:right;margin-top:24px}
  </style>
</head>
<body>
  <h1>${escapeHtml(t("quotations.export.title"))}</h1>
  <p>${escapeHtml(t("quotations.columns.number"))}: ${escapeHtml(
    quotation.quotation_number,
  )}</p>
  <p>${escapeHtml(t("quotations.columns.customer"))}: ${escapeHtml(
    customer?.name || "",
  )}</p>
  <p>${escapeHtml(t("quotations.columns.title"))}: ${escapeHtml(form.title)}</p>
  <table><tbody>${fields}</tbody></table>
  <table>
    <thead><tr><th>${escapeHtml(t("quotations.items.category"))}</th><th>${escapeHtml(
      t("quotations.items.name"),
    )}</th><th>${escapeHtml(t("quotations.items.quantity"))}</th><th>${escapeHtml(
      t("quotations.items.unit"),
    )}</th><th>${escapeHtml(t("quotations.items.unitPrice"))}</th><th>${escapeHtml(
      t("quotations.items.total"),
    )}</th></tr></thead>
    <tbody>${items}</tbody>
  </table>
  <p>${escapeHtml(form.terms_and_conditions).replace(/\n/g, "<br />")}</p>
  <div class="total">${escapeHtml(t("quotations.workspace.total"))}: ${escapeHtml(
    formatMoney(form.currency, total),
  )}</div>
</body>
</html>`;
}
