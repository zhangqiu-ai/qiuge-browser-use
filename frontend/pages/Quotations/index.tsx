import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import {
  AuditOutlined,
  ClockCircleOutlined,
  CloseOutlined,
  FileTextOutlined,
  PaperClipOutlined,
  ToolOutlined,
  UserOutlined,
} from "../../components/ui/antIconsCompat";
import {
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
} from "react-konva";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Pagination,
  Tab,
  Tabs,
  UiAutocomplete,
  UiButton,
  UiConfirmDialog,
  UiInput,
  UiPageHeader,
  UiSelect,
  UiStatusChip,
  UiTextarea,
} from "../../components/ui";
import {
  useAuthStore,
  useCustomersStore,
  usePlasticsStore,
  useQuotationsStore,
  useSteelsStore,
  useBusinessWorkspaceStore,
} from "../../stores";
import { quotationService } from "../../api";
import { buildImageSrc } from "../../common/utils/slice/buildImageSrc";
import { HighlightText } from "../../components/HighlightText";
import { ColumnFilterDropdown } from "../JobTasks/RegularTasks/components/ColumnFilterDropdown";
import { uiToast } from "../../components/ui/toast";
import type { Customer } from "../../api/slice/customer/types";
import type {
  CreateQuotationRequest,
  Quotation,
  QuotationAmountUnit,
  QuotationAttachment,
  QuotationAttributes,
  QuotationBasicFieldBindingPath,
  QuotationFormula,
  QuotationHistoryEntry,
  QuotationItem,
  QuotationTemplate,
  QuotationTemplateBasicField,
  QuotationTemplateField,
  QuotationTemplateSchema,
} from "../../api/slice/quotation/types";
import "./index.css";

type WorkspaceMode = "create" | "edit" | "view";

export interface QuotationEmbeddedWorkspaceTask {
  id: string;
  mode: WorkspaceMode;
  entityId?: string;
}

interface QuotationsProps {
  embeddedWorkspaceTask?: QuotationEmbeddedWorkspaceTask;
  onEmbeddedDirtyChange?: (dirty: boolean) => void;
  onEmbeddedRequestClose?: () => boolean;
  onEmbeddedSaved?: (quotation: Quotation) => void;
}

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
  field_value_units: Record<string, QuotationAmountUnit>;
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
  mold_cavity_count: string | null;
  project_owner: string;
  product_name: string;
  product_size: string;
  product_weight: number | null;
  machine_tonnage: string;
  delivery_date: string;
  basic_info_custom: Record<string, string | number | null>;
}

interface CalculationCard {
  key: string;
  fields: QuotationTemplateField[];
  title?: string;
}

interface CalculationSection {
  key: string;
  title?: string;
  variant?: "compact" | "paired";
  cards: CalculationCard[];
}

interface PendingQuotationAttachment {
  id: string;
  file: File;
  previewUrl?: string;
}

interface AttachmentPreviewState {
  src: string;
  title: string;
}

interface QuotationContextMenuState {
  quotation: Quotation;
  x: number;
  y: number;
}

interface QuotationContextMenuAction {
  key: string;
  label: string;
  tone?: "danger";
}

interface QuotationListRow extends Quotation {
  customer_display: string;
  creator_display: string;
  status_display: string;
}

interface QuotationAiSuggestion {
  field_suggestions?: Record<string, string | number | null>;
  item_suggestions?: Array<Partial<QuotationItem>>;
  estimated_total?: number;
  amount_rationale?: string;
}

const IMAGE_EXTENSION_PATTERN = /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i;

type Translation = (key: string) => string;

const QUOTATION_TYPE_OPTION_KEYS: Record<string, string> = {
  plastic_mold: "quotations.types.plasticMold",
  silicone_mold: "quotations.types.siliconeMold",
  other: "quotations.types.other",
};

const getQuotationTypeOptions = (t: Translation) =>
  Object.entries(QUOTATION_TYPE_OPTION_KEYS).map(([value, labelKey]) => ({
    value,
    label: t(labelKey),
  }));

const getQuotationTypeDisplayValue = (
  value: string | number | null | undefined,
  t: Translation,
) => {
  const normalizedValue = String(value ?? "");
  if (!normalizedValue) return "";
  const labelKey = QUOTATION_TYPE_OPTION_KEYS[normalizedValue];
  return labelKey ? t(labelKey) : normalizedValue;
};

const normalizeQuotationTypeValue = (
  value: string | number | null | undefined,
  t: Translation,
) => {
  const rawValue = String(value ?? "").trim();
  if (!rawValue) return "";
  const matchedOption = getQuotationTypeOptions(t).find(
    (option) => option.value === rawValue || option.label === rawValue,
  );
  return matchedOption?.value || rawValue;
};

const isImageName = (name?: string) =>
  Boolean(name && IMAGE_EXTENSION_PATTERN.test(name));

const isImageFile = (file: File) =>
  file.type.startsWith("image/") || isImageName(file.name);

const SectionTitle = ({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) => (
  <h3 className="quotation-basic-section__title">
    <span className="quotation-basic-section__icon" aria-hidden="true">
      {icon}
    </span>
    <span>{children}</span>
  </h3>
);

const getCalculationSectionIcon = (sectionKey: string): ReactNode => {
  switch (sectionKey) {
    case "material":
      return <ToolOutlined />;
    case "manufacturing":
      return <ClockCircleOutlined />;
    case "fees":
      return <AuditOutlined />;
    default:
      return <FileTextOutlined />;
  }
};

const isImageAttachment = (attachment: QuotationAttachment) =>
  attachment.file_type?.startsWith("image/") ||
  isImageName(attachment.file_name);

const getClipboardFiles = (clipboardData?: DataTransfer | null): File[] => {
  const fileMap = new Map<string, File>();
  const addFile = (file: File | null) => {
    if (!file) return;
    const key = `${file.name}-${file.size}-${file.type}-${file.lastModified}`;
    fileMap.set(key, file);
  };

  Array.from(clipboardData?.files || []).forEach(addFile);
  Array.from(clipboardData?.items || []).forEach((item) => {
    if (item.kind === "file") addFile(item.getAsFile());
  });

  return Array.from(fileMap.values());
};

const formatFileSize = (bytes: number) => {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const getCalculationPairTitle = (
  primary?: QuotationTemplateField,
  secondary?: QuotationTemplateField,
): string | undefined => {
  if (primary?.label.endsWith("工时")) {
    return primary.label.slice(0, -"工时".length);
  }
  if (secondary?.label.endsWith("单价")) {
    return secondary.label.slice(0, -"单价".length);
  }
  return primary?.group || secondary?.group;
};

const getCompactCalculationLabel = (label?: string): string | undefined =>
  label?.replace(/费用$/, "").replace(/价格$/, "");

const AMOUNT_UNIT_MULTIPLIERS: Record<QuotationAmountUnit, number> = {
  yuan: 1,
  hundred: 100,
  thousand: 1000,
  ten_thousand: 10000,
};

const AMOUNT_UNIT_VALUES: QuotationAmountUnit[] = [
  "yuan",
  "hundred",
  "thousand",
  "ten_thousand",
];

const DEFAULT_AMOUNT_UNIT: QuotationAmountUnit = "thousand";

const isAmountUnitField = (field: QuotationTemplateField) =>
  field.type === "number" &&
  (Boolean(field.amount_unit) ||
    /_(cost|fee|rate)$/.test(field.id) ||
    field.label.endsWith("单价")) &&
  !["tax_rate", "profit_rate"].includes(field.id);

const getDefaultAmountUnit = (
  field: QuotationTemplateField,
): QuotationAmountUnit =>
  field.amount_unit ||
  (field.id.endsWith("_rate") || field.label.endsWith("单价")
    ? "yuan"
    : isAmountUnitField(field)
      ? DEFAULT_AMOUNT_UNIT
      : "yuan");

const getStoredAmountValue = (
  displayValue: string,
  unit: QuotationAmountUnit,
) =>
  Number(
    (Number(displayValue || 0) * AMOUNT_UNIT_MULTIPLIERS[unit]).toFixed(6),
  );

const getDisplayAmountValue = (
  value: string | number | null | undefined,
  unit: QuotationAmountUnit,
) => {
  if (value === "" || value == null) return "";
  const displayValue = Number(value) / AMOUNT_UNIT_MULTIPLIERS[unit];
  if (!Number.isFinite(displayValue)) return "";
  return String(Number(displayValue.toFixed(6)));
};

const getCalculationFieldLabel = (
  field: QuotationTemplateField,
  cardTitle?: string,
): string => {
  const compactFieldLabel =
    getCompactCalculationLabel(field.label) || field.label;
  if (cardTitle && field.label.startsWith(cardTitle)) {
    const shortLabel = field.label.slice(cardTitle.length) || field.label;
    return getCompactCalculationLabel(shortLabel) || shortLabel;
  }
  return field.unit
    ? `${compactFieldLabel} (${field.unit})`
    : compactFieldLabel;
};

const HIDDEN_CALCULATION_FIELD_IDS = new Set(["other_fee"]);

const buildCalculationSections = (
  fields: QuotationTemplateField[],
): CalculationSection[] => {
  const fieldById = new Map(fields.map((field) => [field.id, field]));
  const usedFieldIds = new Set<string>(HIDDEN_CALCULATION_FIELD_IDS);
  const takeFields = (ids: string[]) =>
    ids.flatMap((id) => {
      const field = fieldById.get(id);
      if (!field || HIDDEN_CALCULATION_FIELD_IDS.has(id)) return [];
      usedFieldIds.add(id);
      return [field];
    });
  const getGroupTitle = (sectionFields: QuotationTemplateField[]) =>
    sectionFields.find((field) => field.group)?.group;
  const sections: CalculationSection[] = [];

  const materialCards = takeFields([
    "mold_base_cost",
    "cavity_cost",
    "runner_cost",
    "slide_cost",
    "lifter_cost",
  ]).map((field) => ({
    key: field.id,
    fields: [field],
  }));
  if (materialCards.length) {
    sections.push({
      key: "material",
      title: getCompactCalculationLabel(
        getGroupTitle(materialCards.flatMap((card) => card.fields)),
      ),
      variant: "compact",
      cards: materialCards,
    });
  }

  const manufacturingPairs = [
    ["design_hour", "design_rate"],
    ["cnc_hour", "cnc_rate"],
    ["edm_hour", "edm_rate"],
    ["wire_cut_hour", "wire_cut_rate"],
  ].flatMap((ids): CalculationCard[] => {
    const pairFields = takeFields(ids);
    if (!pairFields.length) return [];
    return [
      {
        key: ids.join("-"),
        title: getCalculationPairTitle(pairFields[0], pairFields[1]),
        fields: pairFields,
      },
    ];
  });
  const manufacturingSingles = takeFields(["surface_treatment_cost"]).map(
    (field) => ({
      key: field.id,
      fields: [field],
    }),
  );
  const manufacturingCards = [...manufacturingPairs, ...manufacturingSingles];
  if (manufacturingCards.length) {
    sections.push({
      key: "manufacturing",
      title: getCompactCalculationLabel(
        getGroupTitle(manufacturingCards.flatMap((card) => card.fields)),
      ),
      variant: "paired",
      cards: manufacturingCards,
    });
  }

  const feeCards = takeFields([
    "management_fee",
    "shipping_fee",
    "tax_rate",
    "profit_rate",
  ]).map((field) => ({
    key: field.id,
    fields: [field],
  }));
  if (feeCards.length) {
    sections.push({
      key: "fees",
      title: getCompactCalculationLabel(
        getGroupTitle(feeCards.flatMap((card) => card.fields)),
      ),
      variant: "compact",
      cards: feeCards,
    });
  }

  const fallbackCards = fields
    .filter((field) => !usedFieldIds.has(field.id))
    .map((field) => ({
      key: field.id,
      fields: [field],
    }));
  if (fallbackCards.length) {
    sections.push({
      key: "fallback",
      title: getCompactCalculationLabel(
        getGroupTitle(fallbackCards.flatMap((card) => card.fields)),
      ),
      variant: "compact",
      cards: fallbackCards,
    });
  }

  return sections;
};

const buildDefaultBasicFields = (
  t: (key: string) => string,
): QuotationTemplateBasicField[] => [
  {
    id: "title",
    label: t("quotations.fields.title"),
    type: "text",
    group: t("quotations.basicSections.business"),
    binding_path: "title",
    required: true,
    sort_order: 10,
  },
  {
    id: "customer",
    label: t("quotations.fields.customer"),
    type: "select",
    group: t("quotations.basicSections.business"),
    binding_path: "customer_id",
    required: true,
    sort_order: 20,
  },
  {
    id: "quotation_number",
    label: t("quotations.fields.number"),
    type: "text",
    group: t("quotations.basicSections.business"),
    binding_path: "quotation_number",
    required: true,
    sort_order: 30,
  },
  {
    id: "currency",
    label: t("quotations.fields.currency"),
    type: "select",
    group: t("quotations.basicSections.business"),
    binding_path: "currency",
    required: true,
    default_value: "CNY",
    sort_order: 40,
  },
  {
    id: "product_name",
    label: t("quotations.fields.productName"),
    type: "text",
    group: t("quotations.basicSections.product"),
    binding_path: "product_name",
    sort_order: 110,
  },
  {
    id: "product_size",
    label: t("quotations.fields.productSize"),
    type: "text",
    group: t("quotations.basicSections.product"),
    binding_path: "product_size",
    sort_order: 120,
  },
  {
    id: "product_weight",
    label: t("quotations.fields.productWeight"),
    type: "number",
    group: t("quotations.basicSections.product"),
    binding_path: "product_weight",
    unit: t("quotations.units.gram"),
    sort_order: 130,
  },
  {
    id: "runner_type",
    label: t("quotations.fields.runnerType"),
    type: "select",
    group: t("quotations.basicSections.product"),
    binding_path: "runner_type",
    sort_order: 140,
  },
  {
    id: "machine_tonnage",
    label: t("quotations.fields.machineTonnage"),
    type: "select",
    group: t("quotations.basicSections.product"),
    binding_path: "machine_tonnage",
    sort_order: 150,
  },
  {
    id: "quotation_type",
    label: t("quotations.fields.moldType"),
    type: "select",
    group: t("quotations.basicSections.product"),
    binding_path: "quotation_type",
    required: true,
    default_value: "plastic_mold",
    sort_order: 160,
  },
  {
    id: "plastic_type",
    label: t("quotations.fields.plastic"),
    type: "select",
    group: t("quotations.basicSections.product"),
    binding_path: "plastic_type",
    required: true,
    sort_order: 170,
  },
  {
    id: "steel_type",
    label: t("quotations.fields.steel"),
    type: "select",
    group: t("quotations.basicSections.product"),
    binding_path: "steel_type",
    required: true,
    sort_order: 180,
  },
  {
    id: "mold_cavity_count",
    label: t("quotations.fields.moldCavities"),
    type: "text",
    group: t("quotations.basicSections.product"),
    binding_path: "mold_cavity_count",
    unit: t("quotations.units.cavity"),
    sort_order: 190,
  },
  {
    id: "delivery_date",
    label: t("quotations.fields.deliveryDate"),
    type: "date",
    group: t("quotations.basicSections.product"),
    binding_path: "delivery_date",
    sort_order: 200,
  },
  {
    id: "terms_and_conditions",
    label: t("quotations.fields.terms"),
    type: "textarea",
    group: t("quotations.basicSections.terms"),
    binding_path: "terms_and_conditions",
    sort_order: 300,
  },
  {
    id: "notes",
    label: t("quotations.fields.notes"),
    type: "textarea",
    group: t("quotations.basicSections.terms"),
    binding_path: "notes",
    sort_order: 310,
  },
];

const getTemplateBasicFields = (
  schema: QuotationTemplateSchema | undefined,
  t: (key: string) => string,
) =>
  [
    ...(schema?.basic_fields?.length
      ? schema.basic_fields
      : buildDefaultBasicFields(t)),
  ]
    .filter((field) => field.id)
    .sort(
      (first, second) =>
        (first.sort_order ?? Number.MAX_SAFE_INTEGER) -
        (second.sort_order ?? Number.MAX_SAFE_INTEGER),
    );

const BASIC_FIELD_BINDING_KEYS = new Set<QuotationBasicFieldBindingPath>([
  "title",
  "quotation_number",
  "customer_id",
  "currency",
  "quotation_type",
  "plastic_type",
  "steel_type",
  "runner_type",
  "machine_tonnage",
  "mold_cavity_count",
  "product_name",
  "product_size",
  "product_weight",
  "delivery_date",
  "terms_and_conditions",
  "notes",
]);

const getCustomBasicFieldKey = (bindingPath?: string) =>
  bindingPath?.startsWith("custom.") ? bindingPath.slice("custom.".length) : "";

const serializeTemplateOptions = (
  options?: Array<{ label: string; value: string }>,
) =>
  (options || []).map((option) => `${option.label}:${option.value}`).join(", ");

const parseTemplateOptions = (raw: string) =>
  raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const separatorIndex = item.indexOf(":");
      if (separatorIndex < 0) return { label: item, value: item };
      return {
        label: item.slice(0, separatorIndex).trim(),
        value: item.slice(separatorIndex + 1).trim(),
      };
    })
    .filter((item) => item.label && item.value);

const buildDefaultTemplateSchema = (
  t: (key: string) => string,
): QuotationTemplateSchema => ({
  name: t("quotations.template.defaults.name"),
  version: 1,
  total_field_id: "final_quote",
  basic_fields: buildDefaultBasicFields(t),
  fields: [
    {
      id: "mold_base_cost",
      label: t("quotations.template.defaults.moldBaseCost"),
      type: "number",
      group: t("quotations.template.defaults.moldGroup"),
      required: true,
      amount_unit: "thousand",
      default_value: 0,
    },
    {
      id: "cavity_cost",
      label: t("quotations.template.defaults.cavityCost"),
      type: "number",
      group: t("quotations.template.defaults.moldGroup"),
      required: true,
      amount_unit: "thousand",
      default_value: 0,
    },
    {
      id: "runner_cost",
      label: t("quotations.template.defaults.runnerCost"),
      type: "number",
      group: t("quotations.template.defaults.moldGroup"),
      amount_unit: "thousand",
      default_value: 0,
    },
    {
      id: "slide_cost",
      label: t("quotations.template.defaults.slideCost"),
      type: "number",
      group: t("quotations.template.defaults.moldGroup"),
      amount_unit: "thousand",
      default_value: 0,
    },
    {
      id: "lifter_cost",
      label: t("quotations.template.defaults.lifterCost"),
      type: "number",
      group: t("quotations.template.defaults.moldGroup"),
      amount_unit: "thousand",
      default_value: 0,
    },
    {
      id: "design_hour",
      label: t("quotations.template.defaults.designHour"),
      type: "number",
      group: t("quotations.template.defaults.manufacturingGroup"),
      default_value: 0,
    },
    {
      id: "design_rate",
      label: t("quotations.template.defaults.designRate"),
      type: "number",
      group: t("quotations.template.defaults.manufacturingGroup"),
      amount_unit: "yuan",
      default_value: 80,
    },
    {
      id: "cnc_hour",
      label: t("quotations.template.defaults.cncHour"),
      type: "number",
      group: t("quotations.template.defaults.manufacturingGroup"),
      default_value: 0,
    },
    {
      id: "cnc_rate",
      label: t("quotations.template.defaults.cncRate"),
      type: "number",
      group: t("quotations.template.defaults.manufacturingGroup"),
      amount_unit: "yuan",
      default_value: 120,
    },
    {
      id: "edm_hour",
      label: t("quotations.template.defaults.edmHour"),
      type: "number",
      group: t("quotations.template.defaults.manufacturingGroup"),
      default_value: 0,
    },
    {
      id: "edm_rate",
      label: t("quotations.template.defaults.edmRate"),
      type: "number",
      group: t("quotations.template.defaults.manufacturingGroup"),
      amount_unit: "yuan",
      default_value: 60,
    },
    {
      id: "wire_cut_hour",
      label: t("quotations.template.defaults.wireCutHour"),
      type: "number",
      group: t("quotations.template.defaults.manufacturingGroup"),
      default_value: 0,
    },
    {
      id: "wire_cut_rate",
      label: t("quotations.template.defaults.wireCutRate"),
      type: "number",
      group: t("quotations.template.defaults.manufacturingGroup"),
      amount_unit: "yuan",
      default_value: 80,
    },
    {
      id: "surface_treatment_cost",
      label: t("quotations.template.defaults.surfaceTreatmentCost"),
      type: "number",
      group: t("quotations.template.defaults.manufacturingGroup"),
      amount_unit: "thousand",
      default_value: 0,
    },
    {
      id: "management_fee",
      label: t("quotations.template.defaults.managementFee"),
      type: "number",
      group: t("quotations.template.defaults.managementGroup"),
      amount_unit: "thousand",
      default_value: 0,
    },
    {
      id: "shipping_fee",
      label: t("quotations.template.defaults.shippingFee"),
      type: "number",
      group: t("quotations.template.defaults.managementGroup"),
      amount_unit: "thousand",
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
      target_field_id: "material_subtotal",
      target_label: t("quotations.template.defaults.materialSubtotal"),
      expression:
        "mold_base_cost + cavity_cost + runner_cost + slide_cost + lifter_cost",
      precision: 2,
    },
    {
      id: "f2",
      target_field_id: "manufacture_subtotal",
      target_label: t("quotations.template.defaults.manufactureSubtotal"),
      expression:
        "(design_hour * design_rate) + (cnc_hour * cnc_rate) + (edm_hour * edm_rate) + (wire_cut_hour * wire_cut_rate) + surface_treatment_cost",
      precision: 2,
    },
    {
      id: "f3",
      target_field_id: "management_subtotal",
      target_label: t("quotations.template.defaults.managementSubtotal"),
      expression: "management_fee + shipping_fee",
      precision: 2,
    },
    {
      id: "f4",
      target_field_id: "before_tax_total",
      target_label: t("quotations.template.defaults.beforeTaxTotal"),
      expression:
        "material_subtotal + manufacture_subtotal + management_subtotal",
      precision: 2,
    },
    {
      id: "f5",
      target_field_id: "tax_amount",
      target_label: t("quotations.template.defaults.taxAmount"),
      expression: "before_tax_total * (tax_rate / 100)",
      precision: 2,
    },
    {
      id: "f6",
      target_field_id: "profit_amount",
      target_label: t("quotations.template.defaults.profitAmount"),
      expression: "before_tax_total * (profit_rate / 100)",
      precision: 2,
    },
    {
      id: "f7",
      target_field_id: "final_quote",
      target_label: t("quotations.template.defaults.finalQuote"),
      expression:
        "before_tax_total + tax_amount + profit_amount + items_subtotal",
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
  field_value_units: {},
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
  product_size: "",
  product_weight: null,
  machine_tonnage: "",
  delivery_date: "",
  basic_info_custom: {},
});

const fieldDefaults = (schema?: QuotationTemplateSchema) =>
  (schema?.fields || []).reduce<Record<string, string | number | null>>(
    (acc, field) => {
      acc[field.id] = field.default_value ?? null;
      return acc;
    },
    {},
  );

const fieldUnitDefaults = (schema?: QuotationTemplateSchema) =>
  (schema?.fields || []).reduce<Record<string, QuotationAmountUnit>>(
    (acc, field) => {
      if (isAmountUnitField(field)) {
        acc[field.id] = getDefaultAmountUnit(field);
      }
      return acc;
    },
    {},
  );

const readTemplateDefaultValue = (
  field: QuotationTemplateField,
  value: string,
): string | number | null => {
  if (value === "") return null;
  return field.type === "number" ? Number(value) : value;
};

const formatMoneyNumber = (value: number) =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const getCurrencyIcon = (currency: string) => {
  const normalizedCurrency = (currency || "CNY").toUpperCase();
  if (normalizedCurrency === "CNY") return "¥";
  if (normalizedCurrency === "USD") return "$";
  if (normalizedCurrency === "EUR") return "€";
  return "¤";
};

const MoneyAmount = ({
  currency,
  value,
  className = "",
}: {
  currency: string;
  value: number;
  className?: string;
}) => {
  const normalizedCurrency = (currency || "CNY").toUpperCase();
  return (
    <span
      className={`quotation-money ${className}`}
      aria-label={`${normalizedCurrency} ${formatMoneyNumber(value)}`}
    >
      <span className="quotation-money__icon" aria-hidden="true">
        {getCurrencyIcon(normalizedCurrency)}
      </span>
      <span>{formatMoneyNumber(value)}</span>
    </span>
  );
};

const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
};

const statusTone = (status: string) => {
  if (["approved", "accepted"].includes(status)) return "success";
  if (["rejected", "cancelled"].includes(status)) return "danger";
  if (["pending", "expired"].includes(status)) return "warning";
  return "default";
};

const EXPORT_IMAGE_WIDTH = 1600;
const EXPORT_IMAGE_HEIGHT = 1000;
const EXPORT_IMAGE_MIN_RATIO = 0.55;
const EXPORT_IMAGE_MAX_RATIO = 0.82;
const EXPORT_LAYOUT_VERSION = 2;
const EXPORT_PREFERENCES_VERSION = 1;
const EXPORT_PREFERENCES_STORAGE_KEY = "quotation-export-global-preferences:v1";

type QuotationExportSide = "image-left" | "image-right";
type QuotationExportBackground = "clean" | "soft" | "dark";

interface QuotationExportImageTransform {
  x: number;
  y: number;
  scale: number;
}

interface QuotationExportBlockPosition {
  x: number;
  y: number;
}

interface QuotationExportLayout {
  version: number;
  side: QuotationExportSide;
  imagePanelRatio: number;
  background: QuotationExportBackground;
  fontScale: number;
  showLabels: boolean;
  showTitle: boolean;
  showWatermark: boolean;
  selectedFieldIds: string[];
  drawerPosition: QuotationExportBlockPosition | null;
  imageTransform: QuotationExportImageTransform;
  imageSource:
    | { type: "attachment"; id: string }
    | { type: "uploaded"; name: string }
    | null;
}

interface QuotationExportGlobalSettings {
  side: QuotationExportSide;
  background: QuotationExportBackground;
  fontScale: number;
  showLabels: boolean;
  showTitle: boolean;
  showWatermark: boolean;
  selectedFieldIds: string[];
}

interface QuotationExportStoredLayout {
  version: number;
  imagePanelRatio: number;
  drawerPosition: QuotationExportBlockPosition | null;
  imageTransform: QuotationExportImageTransform;
  imageSource:
    | { type: "attachment"; id: string }
    | { type: "uploaded"; name: string }
    | null;
}

interface QuotationExportPreference {
  id: string;
  name: string;
  settings: QuotationExportGlobalSettings;
  createdAt: string;
  updatedAt: string;
}

interface QuotationExportPreferencesState {
  version: number;
  activePreferenceId: string | null;
  recentSettings: QuotationExportGlobalSettings;
  preferences: QuotationExportPreference[];
}

interface QuotationExportField {
  id: string;
  label: string;
  value: string;
  group: string;
  emphasis?: "strong" | "money";
}

const createDefaultExportLayout = (): QuotationExportLayout => ({
  version: EXPORT_LAYOUT_VERSION,
  side: "image-left",
  imagePanelRatio: 0.72,
  background: "clean",
  fontScale: 0.88,
  showLabels: true,
  showTitle: true,
  showWatermark: true,
  selectedFieldIds: [],
  drawerPosition: null,
  imageTransform: { x: 0, y: 0, scale: 1 },
  imageSource: null,
});

const createDefaultExportGlobalSettings = (): QuotationExportGlobalSettings => {
  const layout = createDefaultExportLayout();
  return {
    side: layout.side,
    background: layout.background,
    fontScale: layout.fontScale,
    showLabels: layout.showLabels,
    showTitle: layout.showTitle,
    showWatermark: layout.showWatermark,
    selectedFieldIds: layout.selectedFieldIds,
  };
};

const createDefaultExportPreferencesState =
  (): QuotationExportPreferencesState => ({
    version: EXPORT_PREFERENCES_VERSION,
    activePreferenceId: null,
    recentSettings: createDefaultExportGlobalSettings(),
    preferences: [],
  });

const isExportSide = (value: unknown): value is QuotationExportSide =>
  value === "image-left" || value === "image-right";

const isExportBackground = (
  value: unknown,
): value is QuotationExportBackground =>
  value === "clean" || value === "soft" || value === "dark";

const normalizeFieldIds = (value: unknown) =>
  Array.isArray(value)
    ? Array.from(
        new Set(
          value.filter((item): item is string => typeof item === "string"),
        ),
      )
    : [];

const clampNumber = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const sanitizeExportGlobalSettings = (
  value?: Partial<QuotationExportGlobalSettings> | null,
): QuotationExportGlobalSettings => {
  const defaults = createDefaultExportGlobalSettings();
  return {
    side: isExportSide(value?.side) ? value.side : defaults.side,
    background: isExportBackground(value?.background)
      ? value.background
      : defaults.background,
    fontScale: clampNumber(
      Number(value?.fontScale ?? defaults.fontScale),
      0.72,
      1.18,
    ),
    showLabels:
      typeof value?.showLabels === "boolean"
        ? value.showLabels
        : defaults.showLabels,
    showTitle:
      typeof value?.showTitle === "boolean"
        ? value.showTitle
        : defaults.showTitle,
    showWatermark:
      typeof value?.showWatermark === "boolean"
        ? value.showWatermark
        : defaults.showWatermark,
    selectedFieldIds: normalizeFieldIds(value?.selectedFieldIds),
  };
};

const sanitizeExportStoredLayout = (
  value?: Partial<QuotationExportStoredLayout> | null,
): QuotationExportStoredLayout => {
  const defaults = createDefaultExportLayout();
  const imageSource = value?.imageSource;
  return {
    version: EXPORT_LAYOUT_VERSION,
    imagePanelRatio: clampNumber(
      Number(value?.imagePanelRatio ?? defaults.imagePanelRatio),
      EXPORT_IMAGE_MIN_RATIO,
      EXPORT_IMAGE_MAX_RATIO,
    ),
    drawerPosition:
      value?.drawerPosition &&
      Number.isFinite(value.drawerPosition.x) &&
      Number.isFinite(value.drawerPosition.y)
        ? value.drawerPosition
        : null,
    imageTransform:
      value?.imageTransform &&
      Number.isFinite(value.imageTransform.x) &&
      Number.isFinite(value.imageTransform.y) &&
      Number.isFinite(value.imageTransform.scale)
        ? {
            x: value.imageTransform.x,
            y: value.imageTransform.y,
            scale: clampNumber(value.imageTransform.scale, 0.08, 8),
          }
        : defaults.imageTransform,
    imageSource:
      imageSource?.type === "attachment" && typeof imageSource.id === "string"
        ? imageSource
        : imageSource?.type === "uploaded" &&
            typeof imageSource.name === "string"
          ? imageSource
          : null,
  };
};

const getExportGlobalSettingsFromLayout = (
  layout: QuotationExportLayout,
): QuotationExportGlobalSettings => ({
  side: layout.side,
  background: layout.background,
  fontScale: layout.fontScale,
  showLabels: layout.showLabels,
  showTitle: layout.showTitle,
  showWatermark: layout.showWatermark,
  selectedFieldIds: normalizeFieldIds(layout.selectedFieldIds),
});

const getExportStoredLayoutFromLayout = (
  layout: QuotationExportLayout,
): QuotationExportStoredLayout => ({
  version: EXPORT_LAYOUT_VERSION,
  imagePanelRatio: layout.imagePanelRatio,
  drawerPosition: layout.drawerPosition,
  imageTransform: layout.imageTransform,
  imageSource: layout.imageSource,
});

const applyExportGlobalSettings = (
  layout: QuotationExportLayout,
  settings: QuotationExportGlobalSettings,
): QuotationExportLayout => ({
  ...layout,
  ...settings,
});

const createExportLayoutFromStorage = (
  globalSettings: QuotationExportGlobalSettings,
  storedLayout?: QuotationExportStoredLayout | null,
): QuotationExportLayout => ({
  ...createDefaultExportLayout(),
  ...globalSettings,
  ...(storedLayout || {}),
  version: EXPORT_LAYOUT_VERSION,
});

const areExportGlobalSettingsEqual = (
  first: QuotationExportGlobalSettings,
  second: QuotationExportGlobalSettings,
) => JSON.stringify(first) === JSON.stringify(second);

const readExportPreferencesState = (): QuotationExportPreferencesState => {
  if (typeof window === "undefined") {
    return createDefaultExportPreferencesState();
  }
  try {
    const raw = window.localStorage.getItem(EXPORT_PREFERENCES_STORAGE_KEY);
    if (!raw) return createDefaultExportPreferencesState();
    const parsed = JSON.parse(raw) as Partial<QuotationExportPreferencesState>;
    if (parsed.version !== EXPORT_PREFERENCES_VERSION) {
      return createDefaultExportPreferencesState();
    }
    const preferences = Array.isArray(parsed.preferences)
      ? parsed.preferences
          .filter(
            (item): item is QuotationExportPreference =>
              Boolean(item) &&
              typeof item.id === "string" &&
              typeof item.name === "string",
          )
          .map((item) => ({
            ...item,
            settings: sanitizeExportGlobalSettings(item.settings),
          }))
      : [];
    return {
      version: EXPORT_PREFERENCES_VERSION,
      activePreferenceId:
        typeof parsed.activePreferenceId === "string"
          ? parsed.activePreferenceId
          : null,
      recentSettings: sanitizeExportGlobalSettings(parsed.recentSettings),
      preferences,
    };
  } catch {
    return createDefaultExportPreferencesState();
  }
};

const createLocalId = (prefix: string) =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const sortImageAttachmentsByRecent = (attachments: QuotationAttachment[]) =>
  [...attachments].sort(
    (first, second) =>
      new Date(second.uploaded_at || 0).getTime() -
      new Date(first.uploaded_at || 0).getTime(),
  );

const moveArrayItem = <T,>(items: T[], item: T, targetIndex: number) => {
  const currentIndex = items.indexOf(item);
  if (currentIndex === -1) return items;
  const nextItems = [...items];
  nextItems.splice(currentIndex, 1);
  nextItems.splice(clampNumber(targetIndex, 0, nextItems.length), 0, item);
  return nextItems;
};

const readThemeToken = (name: string, fallback: string) => {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
};

const getUserDisplayName = (
  user?: {
    username?: string | null;
    nickname?: string | null;
    employee_id?: string | null;
  } | null,
) => user?.nickname || user?.username || user?.employee_id || "-";

const getHistoryDetailObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const getHistoryChangedFieldKeys = (entry: QuotationHistoryEntry): string[] => {
  const details = getHistoryDetailObject(entry.details);
  if (Array.isArray(details.changed_fields)) {
    return details.changed_fields.filter(
      (field): field is string => typeof field === "string" && field.length > 0,
    );
  }
  const before = getHistoryDetailObject(details.before);
  const after = getHistoryDetailObject(details.after);
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return Array.from(keys).filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );
};

const readBasicInfo = (attributes?: QuotationAttributes) => {
  const value = attributes?.basic_info;
  return value && typeof value === "object"
    ? (value as Partial<{
        mold_cavity_count: string | number | null;
        project_owner: string;
        product_name: string;
        product_size: string;
        product_weight: number | null;
        machine_tonnage: string;
        delivery_date: string;
        custom: Record<string, string | number | null>;
      }>)
    : {};
};

const readAiSuggestion = (
  attributes?: QuotationAttributes,
): QuotationAiSuggestion => {
  const value = attributes?.ai_suggestion;
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  return {
    field_suggestions:
      record.field_suggestions &&
      typeof record.field_suggestions === "object" &&
      !Array.isArray(record.field_suggestions)
        ? (record.field_suggestions as Record<string, string | number | null>)
        : undefined,
    item_suggestions: Array.isArray(record.item_suggestions)
      ? (record.item_suggestions as Array<Partial<QuotationItem>>)
      : undefined,
    estimated_total:
      typeof record.estimated_total === "number"
        ? record.estimated_total
        : undefined,
    amount_rationale:
      typeof record.amount_rationale === "string"
        ? record.amount_rationale
        : undefined,
  };
};

export const Quotations = memo(
({
  embeddedWorkspaceTask,
  onEmbeddedDirtyChange,
  onEmbeddedRequestClose,
  onEmbeddedSaved,
}: QuotationsProps = {}) => {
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
  const { plastics, fetchPlastics } = usePlasticsStore();
  const { steels, fetchSteels } = useSteelsStore();
  const permissions = useAuthStore(
    (state) => state.userInfo?.permissions || [],
  );
  const authToken = useAuthStore((state) => state.token);
  const canCreate = permissions.includes("mold:quotation:create");
  const canUpdate = permissions.includes("mold:quotation:update");
  const canApprove = permissions.includes("mold:quotation:approve");
  const canDelete = permissions.includes("mold:quotation:delete");

  const [activeTab, setActiveTab] = useState("quotations");
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [quotationTableFilters, setQuotationTableFilters] = useState<
    Record<string, any[]>
  >({});
  const [quotationTableSort, setQuotationTableSort] = useState<{
    column: string | null;
    direction: "asc" | "desc" | null;
  }>({ column: null, direction: null });
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("create");
  const [activeQuotation, setActiveQuotation] = useState<Quotation | null>(
    null,
  );
  const [formState, setFormState] = useState<QuotationFormState>(emptyForm);
  const [workspaceTab, setWorkspaceTab] = useState("basic");
  const [calculation, setCalculation] = useState<{
    total: number;
    attributes: Record<string, any>;
  } | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<
    PendingQuotationAttachment[]
  >([]);
  const [attachmentPreview, setAttachmentPreview] =
    useState<AttachmentPreviewState | null>(null);
  const [attachmentPendingDelete, setAttachmentPendingDelete] =
    useState<QuotationAttachment | null>(null);
  const [quotationContextMenu, setQuotationContextMenu] =
    useState<QuotationContextMenuState | null>(null);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] =
    useState<QuotationTemplate | null>(null);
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
  const pendingAttachmentUrlsRef = useRef(new Set<string>());
  const queryParamsRef = useRef(queryParams);
  const embeddedTaskKeyRef = useRef<string | null>(null);
  const openBusinessWorkspaceTask = useBusinessWorkspaceStore(
    (state) => state.openTask,
  );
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

  const quotationRows = useMemo<QuotationListRow[]>(
    () =>
      quotations.map((quotation) => ({
        ...quotation,
        customer_display: quotation.customer?.name || "-",
        creator_display: getUserDisplayName(quotation.creator) || "-",
        status_display: statusLabels[quotation.status] || quotation.status,
      })),
    [quotations, statusLabels],
  );

  const handleQuotationFilterChange = useCallback(
    (column: string, values: any[]) => {
      setQuotationTableFilters((prev) => ({ ...prev, [column]: values }));
    },
    [],
  );

  const handleQuotationClearFilter = useCallback((column: string) => {
    setQuotationTableFilters((prev) => {
      const next = { ...prev };
      delete next[column];
      return next;
    });
  }, []);

  const handleQuotationSortChange = useCallback(
    (column: string, direction: "asc" | "desc" | null) => {
      setQuotationTableSort({ column, direction });
    },
    [],
  );

  const filteredQuotationRows = useMemo(() => {
    const activeFilters = Object.entries(quotationTableFilters).filter(
      ([, values]) => values && values.length > 0,
    );
    if (activeFilters.length === 0) return quotationRows;

    return quotationRows.filter((record) =>
      activeFilters.every(([column, values]) => {
        const rawValue = record[column as keyof QuotationListRow];
        if (rawValue === null || rawValue === undefined || rawValue === "") {
          return values.some((value) => value === null);
        }
        return values.some((value) => value === rawValue);
      }),
    );
  }, [quotationRows, quotationTableFilters]);

  const sortedQuotationRows = useMemo(() => {
    if (!quotationTableSort.column || !quotationTableSort.direction) {
      return filteredQuotationRows;
    }

    const sorted = [...filteredQuotationRows];
    sorted.sort((left, right) => {
      const leftValue =
        left[quotationTableSort.column as keyof QuotationListRow];
      const rightValue =
        right[quotationTableSort.column as keyof QuotationListRow];
      if (leftValue == null && rightValue == null) return 0;
      if (leftValue == null) {
        return quotationTableSort.direction === "asc" ? 1 : -1;
      }
      if (rightValue == null) {
        return quotationTableSort.direction === "asc" ? -1 : 1;
      }
      const result =
        typeof leftValue === "number" && typeof rightValue === "number"
          ? leftValue - rightValue
          : String(leftValue).localeCompare(String(rightValue), "zh-CN", {
              numeric: true,
              sensitivity: "base",
            });
      return quotationTableSort.direction === "asc" ? result : -result;
    });
    return sorted;
  }, [filteredQuotationRows, quotationTableSort]);

  const renderQuotationHeaderFilter = useCallback(
    (
      label: string,
      dataIndex: keyof QuotationListRow,
      options?: {
        sortable?: boolean;
        valueFormatter?: (value: any) => string;
      },
    ) => (
      <ColumnFilterDropdown
        column={{
          title: label,
          dataIndex: String(dataIndex),
          key: String(dataIndex),
          sortable: options?.sortable,
        }}
        data={quotationRows}
        onFilter={handleQuotationFilterChange}
        onSort={handleQuotationSortChange}
        onClearFilter={handleQuotationClearFilter}
        currentFilter={quotationTableFilters[String(dataIndex)] || []}
        currentSort={quotationTableSort}
        valueFormatter={options?.valueFormatter}
      >
        <span className="quotation-list__header-label">{label}</span>
      </ColumnFilterDropdown>
    ),
    [
      handleQuotationClearFilter,
      handleQuotationFilterChange,
      handleQuotationSortChange,
      quotationRows,
      quotationTableFilters,
      quotationTableSort,
    ],
  );

  const moldTypeOptions = useMemo(() => getQuotationTypeOptions(t), [t]);

  const plasticTypeOptions = useMemo(
    () =>
      plastics.map((plastic) => {
        const value =
          plastic.material_name ||
          plastic.plastic_type ||
          plastic.material_code;
        const label = plastic.material_name || value;
        return {
          value,
          label: label || value,
        };
      }),
    [plastics],
  );

  const steelTypeOptions = useMemo(
    () =>
      steels.map((steel) => {
        const value =
          steel.material_name || steel.steel_type || steel.material_code;
        const label = steel.material_name || value;
        return {
          value,
          label: label || value,
        };
      }),
    [steels],
  );

  const runnerTypeOptions = useMemo(
    () => [
      {
        value: t("quotations.runnerTypes.cold"),
        label: t("quotations.runnerTypes.cold"),
      },
      {
        value: t("quotations.runnerTypes.hot"),
        label: t("quotations.runnerTypes.hot"),
      },
    ],
    [t],
  );

  const currencyOptions = useMemo(
    () =>
      ["CNY", "USD", "EUR", "JPY", "HKD"].map((value) => ({
        value,
        label: value,
      })),
    [],
  );

  const machineTonnageOptions = useMemo(
    () =>
      [
        "80T",
        "120T",
        "160T",
        "200T",
        "250T",
        "300T",
        "380T",
        "450T",
        "530T",
        "650T",
        "800T",
        "1000T",
      ].map((value) => ({ value, label: value })),
    [],
  );

  const selectedTemplate = useMemo(
    () => templates.find((item) => item.id === formState.template_id) || null,
    [formState.template_id, templates],
  );

  const activeSchema =
    selectedTemplate?.template_data?.schema ||
    activeQuotation?.attributes?.template_schema_snapshot;

  const activeBasicFields = useMemo(
    () => getTemplateBasicFields(activeSchema, t),
    [activeSchema, t],
  );

  const activeAiSuggestion = useMemo(
    () => readAiSuggestion(activeQuotation?.attributes),
    [activeQuotation?.attributes],
  );

  const suggestedFieldEntries = useMemo(
    () => Object.entries(activeAiSuggestion.field_suggestions || {}),
    [activeAiSuggestion.field_suggestions],
  );

  const suggestedItems = useMemo(
    () => activeAiSuggestion.item_suggestions || [],
    [activeAiSuggestion.item_suggestions],
  );

  const hasAiSuggestion =
    suggestedFieldEntries.length > 0 ||
    suggestedItems.length > 0 ||
    activeAiSuggestion.estimated_total !== undefined ||
    Boolean(activeAiSuggestion.amount_rationale);

  const defaultCalculatedLabels = useMemo<Record<string, string>>(
    () => ({
      mold_subtotal: t("quotations.calculated.moldSubtotal"),
      material_subtotal: t("quotations.calculated.materialSubtotal"),
      manufacture_subtotal: t("quotations.calculated.manufactureSubtotal"),
      management_subtotal: t("quotations.calculated.managementSubtotal"),
      before_tax_total: t("quotations.calculated.beforeTaxTotal"),
      tax_amount: t("quotations.calculated.taxAmount"),
      profit_amount: t("quotations.calculated.profitAmount"),
      items_subtotal: t("quotations.calculated.customFeesSubtotal"),
      final_quote: t("quotations.calculated.finalQuote"),
    }),
    [t],
  );

  const calculatedLabelById = useMemo(() => {
    const labels = new Map(Object.entries(defaultCalculatedLabels));
    (activeSchema?.formulas || []).forEach((formula) => {
      labels.set(
        formula.target_field_id,
        formula.target_label ||
          labels.get(formula.target_field_id) ||
          formula.target_field_id,
      );
    });
    return labels;
  }, [activeSchema, defaultCalculatedLabels]);

  const amountUnitOptions = useMemo(
    () =>
      AMOUNT_UNIT_VALUES.map((value) => ({
        value,
        label: t(`quotations.amountUnits.${value}`),
      })),
    [t],
  );

  const getCalculatedLabel = useCallback(
    (key: string) => calculatedLabelById.get(key) || key,
    [calculatedLabelById],
  );

  const templateFieldLabelById = useMemo(() => {
    const labels = new Map<string, string>();
    (activeSchema?.fields || []).forEach((field) => {
      labels.set(field.id, field.label);
    });
    return labels;
  }, [activeSchema]);

  const basicFieldLabelByHistoryKey = useMemo(() => {
    const labels = new Map<string, string>();
    activeBasicFields.forEach((field) => {
      const bindingPath = field.binding_path || "";
      const customKey = getCustomBasicFieldKey(bindingPath);
      if (customKey) {
        labels.set(`attributes.basic_info.custom.${customKey}`, field.label);
      }
    });
    return labels;
  }, [activeBasicFields]);

  const getHistoryFieldLabel = useCallback(
    (fieldKey: string) => {
      const normalizedKey = fieldKey
        .replace(/^after\./, "")
        .replace(/^before\./, "");
      const staticLabels: Record<string, string> = {
        title: t("quotations.fields.title"),
        quotation_number: t("quotations.fields.number"),
        customer_id: t("quotations.fields.customer"),
        currency: t("quotations.fields.currency"),
        quotation_type: t("quotations.fields.moldType"),
        plastic_type: t("quotations.fields.plastic"),
        steel_type: t("quotations.fields.steel"),
        total: t("quotations.columns.total"),
        notes: t("quotations.fields.notes"),
        terms_and_conditions: t("quotations.fields.terms"),
        status: t("quotations.columns.status"),
        items: t("quotations.workspace.items"),
        attachments: t("quotations.workspace.attachments"),
        runner_type: t("quotations.fields.runnerType"),
        "attributes.basic_info.product_name": t(
          "quotations.fields.productName",
        ),
        "attributes.basic_info.product_size": t(
          "quotations.fields.productSize",
        ),
        "attributes.basic_info.product_weight": t(
          "quotations.fields.productWeight",
        ),
        "attributes.basic_info.machine_tonnage": t(
          "quotations.fields.machineTonnage",
        ),
        "attributes.basic_info.mold_cavity_count": t(
          "quotations.fields.moldCavities",
        ),
        "attributes.basic_info.delivery_date": t(
          "quotations.fields.deliveryDate",
        ),
      };
      if (staticLabels[normalizedKey]) return staticLabels[normalizedKey];
      if (basicFieldLabelByHistoryKey.has(normalizedKey)) {
        return basicFieldLabelByHistoryKey.get(normalizedKey) || normalizedKey;
      }
      if (normalizedKey.startsWith("field_values.")) {
        const fieldId = normalizedKey.replace("field_values.", "");
        return (
          templateFieldLabelById.get(fieldId) ||
          getCalculatedLabel(fieldId) ||
          fieldId
        );
      }
      if (normalizedKey.startsWith("attributes.field_values.")) {
        const fieldId = normalizedKey.replace("attributes.field_values.", "");
        return (
          templateFieldLabelById.get(fieldId) ||
          getCalculatedLabel(fieldId) ||
          fieldId
        );
      }
      return normalizedKey;
    },
    [
      basicFieldLabelByHistoryKey,
      getCalculatedLabel,
      t,
      templateFieldLabelById,
    ],
  );

  const buildAttachmentImageUrl = useCallback(
    (attachment: QuotationAttachment) =>
      buildImageSrc({
        img: { url: attachment.file_url },
        token: authToken || undefined,
      }),
    [authToken],
  );

  const getQuotationPreviewImage = useCallback(
    (quotation: Quotation) =>
      quotation.attributes?.attachments?.find(isImageAttachment) || null,
    [],
  );

  useEffect(() => {
    if (!quotationContextMenu) return undefined;

    const closeMenu = () => setQuotationContextMenu(null);
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") closeMenu();
    };

    window.addEventListener("click", closeMenu);
    window.addEventListener("resize", closeMenu);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("resize", closeMenu);
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [quotationContextMenu]);

  const clearPendingAttachments = useCallback(() => {
    setPendingAttachments((current) => {
      current.forEach((attachment) => {
        if (attachment.previewUrl) {
          URL.revokeObjectURL(attachment.previewUrl);
          pendingAttachmentUrlsRef.current.delete(attachment.previewUrl);
        }
      });
      return [];
    });
  }, []);

  useEffect(
    () => () => {
      pendingAttachmentUrlsRef.current.forEach((url) =>
        URL.revokeObjectURL(url),
      );
      pendingAttachmentUrlsRef.current.clear();
    },
    [],
  );

  useEffect(() => {
    fetchQuotations(queryParams);
    fetchCustomers({ page: 1, size: 999 });
    fetchPlastics({ page: 1, size: 999, is_active: true });
    fetchSteels({ skip: 0, limit: 999, is_active: true });
    fetchTemplates({ page: 1, size: 100 });
  }, [
    fetchCustomers,
    fetchPlastics,
    fetchQuotations,
    fetchSteels,
    fetchTemplates,
    queryParams,
  ]);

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
          attributes: {
            ...(activeQuotation?.attributes || {}),
            field_value_units: formState.field_value_units,
          },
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
    formState.field_value_units,
    formState.items,
    formState.manual_total_override,
    formState.manual_total_reason,
    formState.template_id,
    formState.total,
    workspaceOpen,
  ]);

  const markEmbeddedDirty = useCallback(() => {
    onEmbeddedDirtyChange?.(true);
  }, [onEmbeddedDirtyChange]);

  const updateForm = <K extends keyof QuotationFormState>(
    key: K,
    value: QuotationFormState[K],
  ) => {
    markEmbeddedDirty();
    setFormState((current) => ({ ...current, [key]: value }));
  };

  const basicFieldGroups = useMemo(() => {
    const groups = new Map<string, QuotationTemplateBasicField[]>();
    for (const field of activeBasicFields) {
      const group = field.group || t("quotations.basicSections.product");
      groups.set(group, [...(groups.get(group) || []), field]);
    }
    return Array.from(groups.entries()).map(([group, fields]) => ({
      group,
      fields,
    }));
  }, [activeBasicFields, t]);

  const getBasicFieldOptions = useCallback(
    (field: QuotationTemplateBasicField) => {
      if (field.options?.length) return field.options;
      switch (field.binding_path) {
        case "customer_id":
          return customers.map((customer: Customer) => ({
            value: customer.id,
            label: customer.name,
          }));
        case "currency":
          return currencyOptions;
        case "runner_type":
          return runnerTypeOptions;
        case "machine_tonnage":
          return machineTonnageOptions;
        case "quotation_type":
          return moldTypeOptions;
        case "plastic_type":
          return plasticTypeOptions;
        case "steel_type":
          return steelTypeOptions;
        default:
          return [];
      }
    },
    [
      currencyOptions,
      customers,
      machineTonnageOptions,
      moldTypeOptions,
      plasticTypeOptions,
      runnerTypeOptions,
      steelTypeOptions,
    ],
  );

  const readBasicFieldValue = useCallback(
    (field: QuotationTemplateBasicField) => {
      const bindingPath = field.binding_path || "";
      const customKey = getCustomBasicFieldKey(bindingPath);
      if (customKey) {
        return (
          formState.basic_info_custom[customKey] ?? field.default_value ?? ""
        );
      }
      if (
        BASIC_FIELD_BINDING_KEYS.has(
          bindingPath as QuotationBasicFieldBindingPath,
        )
      ) {
        const value =
          formState[bindingPath as keyof QuotationFormState] ??
          field.default_value ??
          "";
        return value;
      }
      return field.default_value ?? "";
    },
    [formState],
  );

  const writeBasicFieldValue = useCallback(
    (field: QuotationTemplateBasicField, rawValue: string | number | null) => {
      const bindingPath = field.binding_path || "";
      const customKey = getCustomBasicFieldKey(bindingPath);
      if (customKey) {
        markEmbeddedDirty();
        setFormState((current) => ({
          ...current,
          basic_info_custom: {
            ...current.basic_info_custom,
            [customKey]: rawValue,
          },
        }));
        return;
      }
      if (
        !BASIC_FIELD_BINDING_KEYS.has(
          bindingPath as QuotationBasicFieldBindingPath,
        )
      ) {
        return;
      }
      const value =
        bindingPath === "product_weight"
          ? rawValue === "" || rawValue === null
            ? null
            : Number(rawValue)
          : bindingPath === "mold_cavity_count"
            ? rawValue === "" || rawValue === null
              ? null
              : String(rawValue)
            : String(rawValue ?? "");
      markEmbeddedDirty();
      setFormState((current) => ({
        ...current,
        [bindingPath]: value,
      }));
    },
    [markEmbeddedDirty],
  );

  const renderBasicField = useCallback(
    (field: QuotationTemplateBasicField) => {
      const value = readBasicFieldValue(field);
      const options = getBasicFieldOptions(field);
      const isReadonly =
        workspaceMode === "view" ||
        field.type === "readonly" ||
        (field.binding_path === "quotation_number" && workspaceMode !== "edit");
      const isTextarea = field.type === "textarea";
      const className = [
        "quotation-basic-field",
        field.required ? "quotation-basic-field--required" : "",
        isTextarea ? "quotation-basic-field--textarea" : "",
        isTextarea ? "quotation-basic-field--span-2" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const label = (
        <span className="quotation-basic-field__label">{field.label}</span>
      );
      if (isTextarea) {
        return (
          <label key={field.id} className={className}>
            {label}
            <span className="quotation-basic-field__textarea">
              <UiTextarea
                value={String(value ?? "")}
                onValueChange={(nextValue) =>
                  writeBasicFieldValue(field, nextValue)
                }
                aria-label={field.label}
                isDisabled={isReadonly}
                maxLength={field.binding_path === "notes" ? 500 : undefined}
              />
              {field.binding_path === "notes" ? (
                <span className="quotation-basic-field__counter">
                  {String(value ?? "").length}/500
                </span>
              ) : null}
            </span>
          </label>
        );
      }

      if (field.type === "select") {
        const SelectComponent =
          field.binding_path === "customer_id" ? UiSelect : UiAutocomplete;
        return (
          <label key={field.id} className={className}>
            {label}
            <SelectComponent
              value={String(value ?? "")}
              onChange={(nextValue: string) =>
                writeBasicFieldValue(field, nextValue)
              }
              placeholder={field.label}
              ariaLabel={field.label}
              isDisabled={isReadonly}
              options={options}
            />
          </label>
        );
      }

      return (
        <label key={field.id} className={className}>
          {label}
          <UiInput
            type={
              field.type === "number"
                ? "number"
                : field.type === "date"
                  ? "date"
                  : "text"
            }
            value={value == null ? "" : String(value)}
            onValueChange={(nextValue) =>
              writeBasicFieldValue(field, nextValue)
            }
            placeholder={field.label}
            aria-label={field.label}
            isDisabled={isReadonly}
            endContent={
              field.unit ? (
                <span className="quotation-basic-field__unit">
                  {field.unit}
                </span>
              ) : undefined
            }
          />
        </label>
      );
    },
    [
      getBasicFieldOptions,
      readBasicFieldValue,
      workspaceMode,
      writeBasicFieldValue,
    ],
  );

  const loadQuotation = useCallback(
    async (record: Pick<Quotation, "id">, modeOverride?: WorkspaceMode) => {
      const full = await quotationService.getQuotation(record.id);
      const quotation = (full as any).data || full;
      const basicInfo = readBasicInfo(quotation.attributes);
      clearPendingAttachments();
      const quotationTemplateId = quotation.attributes?.template_id || "";
      const quotationSchema =
        templates.find((item) => item.id === quotationTemplateId)?.template_data
          ?.schema || quotation.attributes?.template_schema_snapshot;
      setActiveQuotation(quotation);
      setFormState({
        ...emptyForm(),
        customer_id: quotation.customer_id || "",
        title: quotation.title || "",
        quotation_number: quotation.quotation_number || "",
        status: quotation.status || "draft",
        currency: quotation.currency || "CNY",
        quotation_type: normalizeQuotationTypeValue(
          quotation.quotation_type || "plastic_mold",
          t,
        ),
        plastic_type: quotation.plastic_type || "",
        steel_type: quotation.steel_type || "",
        total: Number(quotation.total || 0),
        notes: quotation.notes || "",
        terms_and_conditions: quotation.terms_and_conditions || "",
        template_id: quotationTemplateId,
        field_values: quotation.attributes?.field_values || {},
        field_value_units: {
          ...fieldUnitDefaults(quotationSchema),
          ...(quotation.attributes?.field_value_units || {}),
        },
        items: quotation.items || [],
        manual_total_override:
          quotation.attributes?.manual_total_override ||
          !quotation.attributes?.template_id,
        manual_total_reason: quotation.attributes?.manual_total_reason || "",
        mold_type: quotation.mold_type || "",
        requirement_level: quotation.requirement_level || "",
        mold_life_shots: quotation.mold_life_shots ?? null,
        runner_type: quotation.runner_type || "",
        gate_type: quotation.gate_type || "",
        gate_count: quotation.gate_count ?? null,
        hot_runner_type: quotation.hot_runner_type || "",
        mold_cavity_count:
          basicInfo.mold_cavity_count == null
            ? null
            : String(basicInfo.mold_cavity_count),
        project_owner: basicInfo.project_owner || "",
        product_name: basicInfo.product_name || "",
        product_size: basicInfo.product_size || "",
        product_weight: basicInfo.product_weight ?? null,
        machine_tonnage: basicInfo.machine_tonnage || "",
        delivery_date: basicInfo.delivery_date || "",
        basic_info_custom:
          basicInfo.custom && typeof basicInfo.custom === "object"
            ? basicInfo.custom
            : {},
      });
      setWorkspaceTab("basic");
      setWorkspaceMode(modeOverride || (canUpdate ? "edit" : "view"));
      setWorkspaceOpen(true);
      onEmbeddedDirtyChange?.(false);
    },
    [canUpdate, clearPendingAttachments, onEmbeddedDirtyChange, t, templates],
  );

  useEffect(() => {
    if (!embeddedWorkspaceTask) return;

    const taskKey = [
      embeddedWorkspaceTask.id,
      embeddedWorkspaceTask.mode,
      embeddedWorkspaceTask.entityId || "new",
    ].join(":");
    if (embeddedTaskKeyRef.current === taskKey) return;
    embeddedTaskKeyRef.current = taskKey;

    clearPendingAttachments();
    setCalculation(null);
    setAttachmentPreview(null);
    setWorkspaceTab("basic");
    onEmbeddedDirtyChange?.(false);

    if (embeddedWorkspaceTask.mode === "create") {
      setActiveQuotation(null);
      setFormState(emptyForm());
      setWorkspaceMode("create");
      setWorkspaceOpen(true);
      return;
    }

    if (!embeddedWorkspaceTask.entityId) {
      setWorkspaceOpen(false);
      return;
    }

    void loadQuotation(
      { id: embeddedWorkspaceTask.entityId },
      embeddedWorkspaceTask.mode,
    );
  }, [
    clearPendingAttachments,
    embeddedWorkspaceTask,
    loadQuotation,
    onEmbeddedDirtyChange,
  ]);

  const openCreate = () => {
    const tabId = openBusinessWorkspaceTask({
      entity: "quotation",
      mode: "create",
    });
    if (!tabId) uiToast.warning("最多只能同时打开 6 个工作区标签");
  };

  const openQuotationTask = useCallback(
    (quotation: Quotation, mode: WorkspaceMode = canUpdate ? "edit" : "view") => {
      const tabId = openBusinessWorkspaceTask({
        entity: "quotation",
        mode,
        entityId: quotation.id,
        title: quotation.title || quotation.quotation_number,
        subtitle: quotation.quotation_number,
      });
      if (!tabId) uiToast.warning("最多只能同时打开 6 个工作区标签");
    },
    [canUpdate, openBusinessWorkspaceTask],
  );

  const startEdit = () => {
    setWorkspaceMode(activeQuotation ? "edit" : "create");
  };

  const closeWorkspace = () => {
    if (embeddedWorkspaceTask && onEmbeddedRequestClose?.() === false) {
      return;
    }
    clearPendingAttachments();
    setWorkspaceOpen(false);
    setActiveQuotation(null);
    setCalculation(null);
    setFormState(emptyForm());
    setAttachmentPreview(null);
  };

  const saveQuotation = async (statusOverride?: string) => {
    const payload: CreateQuotationRequest = {
      customer_id: formState.customer_id,
      title: formState.title,
      quotation_number: formState.quotation_number || undefined,
      status: statusOverride || formState.status,
      currency: formState.currency,
      quotation_type: normalizeQuotationTypeValue(formState.quotation_type, t),
      plastic_type: formState.plastic_type || undefined,
      steel_type: formState.steel_type || undefined,
      total: calculation?.total ?? formState.total,
      notes: formState.notes,
      terms_and_conditions: formState.terms_and_conditions,
      items: formState.items,
      attributes: {
        ...(activeQuotation?.attributes || {}),
        field_value_units: formState.field_value_units,
        basic_info: {
          mold_cavity_count: formState.mold_cavity_count,
          product_name: formState.product_name,
          product_size: formState.product_size,
          product_weight: formState.product_weight,
          machine_tonnage: formState.machine_tonnage,
          delivery_date: formState.delivery_date,
          custom: formState.basic_info_custom,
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
    let savedQuotation: Quotation | null = null;
    if (activeQuotation && workspaceMode === "edit") {
      await updateQuotation({
        ...payload,
        id: activeQuotation.id,
      });
      savedQuotation =
        { ...activeQuotation, ...payload, id: activeQuotation.id } as Quotation;
    } else {
      const createdQuotation = await createQuotation(payload);
      savedQuotation = createdQuotation;
      if (createdQuotation?.id && pendingAttachments.length) {
        for (const attachment of pendingAttachments) {
          await uploadAttachment(createdQuotation.id, attachment.file);
        }
      }
    }
    if (embeddedWorkspaceTask && savedQuotation) {
      onEmbeddedDirtyChange?.(false);
      onEmbeddedSaved?.(savedQuotation);
      return;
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

  const getQuotationContextActions = useCallback(
    (record: Quotation): QuotationContextMenuAction[] => {
      const actions: QuotationContextMenuAction[] = [
        { key: "view", label: t("common.actions.view") },
      ];

      if (record.status === "draft" && canUpdate) {
        actions.push({
          key: "submit",
          label: t("quotations.actions.submit"),
        });
      }
      if (record.status === "pending" && canApprove) {
        actions.push(
          { key: "approve", label: t("quotations.actions.approve") },
          { key: "reject", label: t("quotations.actions.reject") },
        );
      }
      if (record.status === "approved" && canUpdate) {
        actions.push({
          key: "accept",
          label: t("quotations.actions.accept"),
        });
      }
      if (["pending", "approved"].includes(record.status) && canUpdate) {
        actions.push({
          key: "expire",
          label: t("quotations.actions.expire"),
        });
      }
      if (
        !["accepted", "cancelled", "expired"].includes(record.status) &&
        canUpdate
      ) {
        actions.push({
          key: "cancel",
          label: t("quotations.actions.cancel"),
        });
      }
      if (canDelete) {
        actions.push({
          key: "delete",
          label: t("common.actions.delete"),
          tone: "danger",
        });
      }

      return actions;
    },
    [canApprove, canDelete, canUpdate, t],
  );

  const openQuotationContextMenu = (
    event: ReactMouseEvent<HTMLDivElement>,
    quotation: Quotation,
  ) => {
    event.preventDefault();
    const menuWidth = 180;
    const menuHeight = 300;
    setQuotationContextMenu({
      quotation,
      x: Math.max(8, Math.min(event.clientX, window.innerWidth - menuWidth)),
      y: Math.max(8, Math.min(event.clientY, window.innerHeight - menuHeight)),
    });
  };

  const runQuotationContextAction = async (action: string) => {
    const quotation = quotationContextMenu?.quotation;
    setQuotationContextMenu(null);
    if (!quotation) return;
    if (action === "view") {
      openQuotationTask(quotation, canUpdate ? "edit" : "view");
      return;
    }
    await runStatusAction(quotation, action);
  };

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

  const applyAiSuggestionToCalculation = () => {
    markEmbeddedDirty();
    const nextFieldValues = {
      ...formState.field_values,
      ...(activeAiSuggestion.field_suggestions || {}),
    };
    const nextItems = suggestedItems.map((item, index) => {
      const quantity = Number(item.quantity ?? 1);
      const unitPrice = Number(item.unit_price ?? 0);
      return {
        id: item.id || crypto.randomUUID(),
        category: item.category || "",
        name: item.name || "",
        material_type: item.material_type,
        material_id: item.material_id,
        quantity,
        unit: item.unit || t("quotations.units.item"),
        unit_price: unitPrice,
        total_price: quantity * unitPrice,
        description: item.description || "",
        sort_order: item.sort_order ?? formState.items.length + index,
      };
    });
    setFormState((current) => ({
      ...current,
      field_values: nextFieldValues,
      items: [...current.items, ...nextItems],
    }));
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

  const updateTemplateBasicField = (
    index: number,
    patch: Partial<QuotationTemplateBasicField>,
  ) => {
    const basicFields = [
      ...(templateDraft.schema.basic_fields || buildDefaultBasicFields(t)),
    ];
    basicFields[index] = { ...basicFields[index], ...patch };
    setTemplateDraft((current) => ({
      ...current,
      schema: { ...current.schema, basic_fields: basicFields },
    }));
  };

  const openTemplateEditor = (template?: QuotationTemplate) => {
    const schema =
      template?.template_data?.schema || buildDefaultTemplateSchema(t);
    setEditingTemplate(template || null);
    setTemplateValidation("");
    setTemplateDraft({
      name: template?.name || "",
      description: template?.description || "",
      scope: template?.template_data?.scope || "tenant_shared",
      schema: {
        ...schema,
        basic_fields: getTemplateBasicFields(schema, t),
      },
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
    updateForm(
      "field_value_units",
      fieldUnitDefaults(template?.template_data?.schema),
    );
    updateForm("manual_total_override", false);
  };

  const uploadSelectedFiles = useCallback(
    async (files?: FileList | File[]) => {
      const selectedFiles = Array.from(files || []);
      if (!selectedFiles.length || workspaceMode === "view") return;
      if (!activeQuotation) {
        markEmbeddedDirty();
        const nextAttachments = selectedFiles.map((file) => {
          const previewUrl = isImageFile(file)
            ? URL.createObjectURL(file)
            : undefined;
          if (previewUrl) pendingAttachmentUrlsRef.current.add(previewUrl);
          return {
            id: crypto.randomUUID(),
            file,
            previewUrl,
          };
        });
        setPendingAttachments((current) => [...current, ...nextAttachments]);
        return;
      }
      for (const file of selectedFiles) {
        await uploadAttachment(activeQuotation.id, file);
      }
      markEmbeddedDirty();
      await loadQuotation(activeQuotation);
    },
    [
      activeQuotation,
      loadQuotation,
      markEmbeddedDirty,
      uploadAttachment,
      workspaceMode,
    ],
  );

  useEffect(() => {
    if (!workspaceOpen || workspaceMode === "view") return undefined;

    const handlePaste = (event: globalThis.ClipboardEvent) => {
      const files = getClipboardFiles(event.clipboardData);
      if (!files.length) return;
      event.preventDefault();
      void uploadSelectedFiles(files);
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [uploadSelectedFiles, workspaceMode, workspaceOpen]);

  const removePendingAttachment = (attachmentId: string) => {
    markEmbeddedDirty();
    setPendingAttachments((current) =>
      current.filter((attachment) => {
        if (attachment.id !== attachmentId) return true;
        if (attachment.previewUrl) {
          URL.revokeObjectURL(attachment.previewUrl);
          pendingAttachmentUrlsRef.current.delete(attachment.previewUrl);
        }
        return false;
      }),
    );
  };

  const downloadAttachment = async (attachment: QuotationAttachment) => {
    const result = await quotationService.downloadAttachment(
      attachment.file_url,
    );
    downloadBlob(result.blob, result.fileName || attachment.file_name);
  };

  const removeAttachment = async (attachment: QuotationAttachment) => {
    if (!activeQuotation) return;
    setAttachmentPendingDelete(attachment);
  };

  const confirmRemoveAttachment = async () => {
    if (!activeQuotation || !attachmentPendingDelete) return;
    await deleteAttachment(activeQuotation.id, attachmentPendingDelete.id);
    markEmbeddedDirty();
    await loadQuotation(activeQuotation);
  };

  const renderFieldInput = (
    field: QuotationTemplateField,
    ariaLabel = field.label,
  ) => {
    const value = formState.field_values[field.id];
    const setValue = (nextValue: string | number | null) =>
      updateForm("field_values", {
        ...formState.field_values,
        [field.id]: nextValue,
      });
    if (field.type === "select") {
      return (
        <UiSelect
          ariaLabel={ariaLabel}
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
          aria-label={ariaLabel}
          value={value == null ? "" : String(value)}
          onValueChange={setValue}
          isDisabled={workspaceMode === "view"}
        />
      );
    }
    if (isAmountUnitField(field)) {
      const amountUnit =
        formState.field_value_units[field.id] || getDefaultAmountUnit(field);
      const displayValue = getDisplayAmountValue(value, amountUnit);
      const setAmountUnit = (nextUnit: QuotationAmountUnit) => {
        markEmbeddedDirty();
        setFormState((current) => ({
          ...current,
          field_value_units: {
            ...current.field_value_units,
            [field.id]: nextUnit,
          },
        }));
      };
      return (
        <UiInput
          aria-label={ariaLabel}
          type="number"
          value={displayValue}
          classNames={{ input: "quotation-amount-input" }}
          onValueChange={(next) =>
            setValue(
              next === "" ? null : getStoredAmountValue(next, amountUnit),
            )
          }
          endContent={
            <select
              aria-label={t("quotations.template.amountUnit")}
              className="quotation-amount-unit-select"
              disabled={workspaceMode === "view"}
              value={amountUnit}
              onChange={(event) =>
                setAmountUnit(event.target.value as QuotationAmountUnit)
              }
            >
              {amountUnitOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          }
          isDisabled={workspaceMode === "view" || field.type === "readonly"}
        />
      );
    }
    return (
      <UiInput
        aria-label={ariaLabel}
        type={field.type === "number" ? "number" : "text"}
        value={value == null ? "" : String(value)}
        onValueChange={(next) =>
          setValue(field.type === "number" ? Number(next || 0) : next)
        }
        isDisabled={workspaceMode === "view" || field.type === "readonly"}
      />
    );
  };

  const calculationSections = buildCalculationSections(
    activeSchema?.fields || [],
  );
  const visibleWorkspaceTab =
    workspaceTab === "items"
      ? "calculation"
      : workspaceTab === "attachments"
        ? "basic"
        : workspaceTab === "terms"
          ? "basic"
          : workspaceTab;
  const renderCalculationField = (
    field: QuotationTemplateField,
    cardTitle?: string,
  ) => {
    const label = getCalculationFieldLabel(field, cardTitle);
    return (
      <label key={field.id} className="quotation-calculation-field">
        <span>{label}</span>
        {renderFieldInput(
          field,
          cardTitle ? `${cardTitle}${label}` : field.label,
        )}
      </label>
    );
  };

  if (error) {
    return <div className="quotation-page__error">{error}</div>;
  }

  return (
    <div
      className={`theme-page theme-page--management quotation-page ${
        workspaceOpen && visibleWorkspaceTab === "export"
          ? "quotation-page--export-workspace"
          : ""
      }`}
    >
      {!embeddedWorkspaceTask && !workspaceOpen ? (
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
                  <span className="quotation-list__header-cell">
                    {renderQuotationHeaderFilter(
                      t("quotations.columns.number"),
                      "quotation_number",
                      { sortable: true },
                    )}
                  </span>
                  <span className="quotation-list__header-cell">
                    {t("quotations.columns.image")}
                  </span>
                  <span className="quotation-list__header-cell">
                    {renderQuotationHeaderFilter(
                      t("quotations.columns.title"),
                      "title",
                      { sortable: true },
                    )}
                  </span>
                  <span className="quotation-list__header-cell">
                    {renderQuotationHeaderFilter(
                      t("quotations.columns.customer"),
                      "customer_display",
                      { sortable: true },
                    )}
                  </span>
                  <span className="quotation-list__header-cell">
                    {renderQuotationHeaderFilter(
                      t("quotations.columns.creator"),
                      "creator_display",
                      { sortable: true },
                    )}
                  </span>
                  <span className="quotation-list__header-cell">
                    {renderQuotationHeaderFilter(
                      t("quotations.columns.total"),
                      "total",
                      {
                        sortable: true,
                        valueFormatter: (value) =>
                          Number(value || 0).toLocaleString("zh-CN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }),
                      },
                    )}
                  </span>
                  <span className="quotation-list__header-cell">
                    {renderQuotationHeaderFilter(
                      t("quotations.columns.status"),
                      "status",
                      {
                        valueFormatter: (value) =>
                          statusLabels[String(value)] || String(value),
                      },
                    )}
                  </span>
                </div>
                <div className="quotation-list__body">
                  {isLoading ? (
                    <div className="theme-page-empty quotation-list__empty">
                      {t("common.status.loading")}
                    </div>
                  ) : sortedQuotationRows.length === 0 ? (
                    <div className="theme-page-empty quotation-list__empty">
                      {t("quotations.empty.noData")}
                    </div>
                  ) : (
                    sortedQuotationRows.map((record) => {
                      const previewImage = getQuotationPreviewImage(record);
                      const previewImageUrl = previewImage
                        ? buildAttachmentImageUrl(previewImage)
                        : "";

                      return (
                        <div
                          key={record.id}
                          className={`quotation-list__row ${
                            quotationContextMenu?.quotation.id === record.id
                              ? "quotation-list__row--context-open"
                              : ""
                          }`}
                          onDoubleClick={() => openQuotationTask(record)}
                          onContextMenu={(event) =>
                            openQuotationContextMenu(event, record)
                          }
                        >
                          <span className="quotation-record-number">
                            <HighlightText
                              text={record.quotation_number || ""}
                              keyword={searchText}
                            />
                          </span>
                          <span className="quotation-list__image-cell">
                            {previewImage ? (
                              <button
                                type="button"
                                className="quotation-list__thumbnail"
                                aria-label={t("quotations.attachments.preview")}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setAttachmentPreview({
                                    src: previewImageUrl,
                                    title: previewImage.file_name,
                                  });
                                }}
                                onDoubleClick={(event) =>
                                  event.stopPropagation()
                                }
                              >
                                <img
                                  src={previewImageUrl}
                                  alt={previewImage.file_name}
                                />
                              </button>
                            ) : (
                              <span className="quotation-list__image-empty">
                                -
                              </span>
                            )}
                          </span>
                          <span className="quotation-list__text">
                            {record.title ? (
                              <HighlightText
                                text={record.title}
                                keyword={searchText}
                              />
                            ) : (
                              "-"
                            )}
                          </span>
                          <span className="quotation-list__text">
                            {record.customer_display !== "-" ? (
                              <HighlightText
                                text={record.customer_display}
                                keyword={searchText}
                              />
                            ) : (
                              "-"
                            )}
                          </span>
                          <span className="quotation-list__text">
                            <HighlightText
                              text={record.creator_display}
                              keyword={searchText}
                            />
                          </span>
                          <MoneyAmount
                            className="quotation-list__amount"
                            currency={record.currency}
                            value={record.total}
                          />
                          <UiStatusChip
                            tone={statusTone(record.status)}
                            className="quotation-status-chip"
                          >
                            {statusLabels[record.status] || record.status}
                          </UiStatusChip>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
              {quotationContextMenu ? (
                <div
                  className="quotation-context-menu"
                  style={{
                    left: quotationContextMenu.x,
                    top: quotationContextMenu.y,
                  }}
                  role="menu"
                  onClick={(event) => event.stopPropagation()}
                  onContextMenu={(event) => event.preventDefault()}
                >
                  {getQuotationContextActions(
                    quotationContextMenu.quotation,
                  ).map((action) => (
                    <button
                      key={action.key}
                      type="button"
                      className={`quotation-context-menu__item ${
                        action.tone === "danger"
                          ? "quotation-context-menu__item--danger"
                          : ""
                      }`}
                      role="menuitem"
                      onClick={() => void runQuotationContextAction(action.key)}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              ) : null}
              <Pagination
                className="quotation-page__pagination"
                page={queryParams.page || 1}
                total={Math.max(1, Math.ceil(count / (queryParams.size || 10)))}
                onChange={(page) =>
                  void fetchQuotations({
                    ...queryParams,
                    page,
                    size: queryParams.size || 10,
                  })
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
        <section
          className={`theme-page-panel quotation-workspace-page ${
            visibleWorkspaceTab === "export"
              ? "quotation-workspace-page--export"
              : ""
          }`}
        >
          <header className="quotation-workspace__header">
            <UiPageHeader
              title={
                workspaceMode === "create"
                  ? t("quotations.workspace.createTitle")
                  : workspaceMode === "edit"
                    ? t("quotations.workspace.editTitle")
                    : t("quotations.workspace.viewTitle")
              }
              description={
                formState.quotation_number || formState.title || undefined
              }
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
          <div
            className={`quotation-modal__body ${
              visibleWorkspaceTab === "export"
                ? "quotation-modal__body--export"
                : ""
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => {
                void uploadSelectedFiles(event.target.files || undefined);
                event.target.value = "";
              }}
            />
            <Tabs
              selectedKey={visibleWorkspaceTab}
              onSelectionChange={(key) => setWorkspaceTab(String(key))}
              variant="underlined"
            >
              <Tab key="basic" title={t("quotations.workspace.basic")}>
                <div className="quotation-basic-grid">
                  {basicFieldGroups.map(({ group, fields }) => {
                    const icon =
                      group === t("quotations.basicSections.business") ? (
                        <AuditOutlined />
                      ) : group === t("quotations.basicSections.terms") ? (
                        <FileTextOutlined />
                      ) : (
                        <ToolOutlined />
                      );
                    return (
                      <section key={group} className="quotation-basic-section">
                        <SectionTitle icon={icon}>{group}</SectionTitle>
                        <div className="quotation-basic-section__fields">
                          {fields.map(renderBasicField)}
                        </div>
                      </section>
                    );
                  })}
                </div>
                <section className="quotation-integrated-section quotation-integrated-section--attachments">
                  <div className="quotation-section-toolbar">
                    <strong className="quotation-section-title">
                      <PaperClipOutlined aria-hidden="true" />
                      <span>
                        {t("quotations.workspace.imagesOrAttachments")}
                      </span>
                    </strong>
                    {workspaceMode !== "view" ? (
                      <UiButton onPress={() => fileInputRef.current?.click()}>
                        {t("quotations.actions.uploadAttachment")}
                      </UiButton>
                    ) : null}
                  </div>
                  <div className="quotation-attachments">
                    {pendingAttachments.map((attachment) => {
                      const isImage = Boolean(attachment.previewUrl);
                      return (
                        <div
                          key={attachment.id}
                          className="quotation-attachment quotation-attachment--pending"
                        >
                          <div className="quotation-attachment__info">
                            {isImage ? (
                              <button
                                type="button"
                                className="quotation-attachment__thumbnail"
                                onClick={() =>
                                  setAttachmentPreview({
                                    src: attachment.previewUrl || "",
                                    title: attachment.file.name,
                                  })
                                }
                                aria-label={t("quotations.attachments.preview")}
                              >
                                <img
                                  src={attachment.previewUrl}
                                  alt={attachment.file.name}
                                />
                              </button>
                            ) : (
                              <span
                                className="quotation-attachment__file-icon"
                                aria-hidden="true"
                              >
                                {t("quotations.attachments.fileFallback")}
                              </span>
                            )}
                            <div className="quotation-attachment__meta">
                              <strong>{attachment.file.name}</strong>
                              <span>
                                {formatFileSize(attachment.file.size)} ·{" "}
                                {t("quotations.attachments.pending")}
                              </span>
                            </div>
                          </div>
                          <div className="quotation-attachment__actions">
                            {isImage ? (
                              <UiButton
                                size="sm"
                                onPress={() =>
                                  setAttachmentPreview({
                                    src: attachment.previewUrl || "",
                                    title: attachment.file.name,
                                  })
                                }
                              >
                                {t("quotations.attachments.preview")}
                              </UiButton>
                            ) : null}
                            <UiButton
                              size="sm"
                              onPress={() =>
                                removePendingAttachment(attachment.id)
                              }
                            >
                              {t("common.actions.delete")}
                            </UiButton>
                          </div>
                        </div>
                      );
                    })}
                    {(activeQuotation?.attributes?.attachments || []).map(
                      (attachment) => {
                        const isImage = isImageAttachment(attachment);
                        const imageUrl = isImage
                          ? buildAttachmentImageUrl(attachment)
                          : "";
                        return (
                          <div
                            key={attachment.id}
                            className="quotation-attachment"
                          >
                            <div className="quotation-attachment__info">
                              {isImage ? (
                                <button
                                  type="button"
                                  className="quotation-attachment__thumbnail"
                                  onClick={() =>
                                    setAttachmentPreview({
                                      src: imageUrl,
                                      title: attachment.file_name,
                                    })
                                  }
                                  aria-label={t(
                                    "quotations.attachments.preview",
                                  )}
                                >
                                  <img
                                    src={imageUrl}
                                    alt={attachment.file_name}
                                  />
                                </button>
                              ) : (
                                <span
                                  className="quotation-attachment__file-icon"
                                  aria-hidden="true"
                                >
                                  {t("quotations.attachments.fileFallback")}
                                </span>
                              )}
                              <div className="quotation-attachment__meta">
                                <strong>{attachment.file_name}</strong>
                                <span>
                                  {formatFileSize(attachment.file_size)}
                                </span>
                              </div>
                            </div>
                            <div className="quotation-attachment__actions">
                              {isImage ? (
                                <UiButton
                                  size="sm"
                                  onPress={() =>
                                    setAttachmentPreview({
                                      src: imageUrl,
                                      title: attachment.file_name,
                                    })
                                  }
                                >
                                  {t("quotations.attachments.preview")}
                                </UiButton>
                              ) : null}
                              <UiButton
                                size="sm"
                                onPress={() =>
                                  void downloadAttachment(attachment)
                                }
                              >
                                {t("common.actions.download")}
                              </UiButton>
                              {workspaceMode !== "view" ? (
                                <UiButton
                                  size="sm"
                                  onPress={() =>
                                    void removeAttachment(attachment)
                                  }
                                >
                                  {t("common.actions.delete")}
                                </UiButton>
                              ) : null}
                            </div>
                          </div>
                        );
                      },
                    )}
                  </div>
                </section>
              </Tab>
              <Tab
                key="calculation"
                title={t("quotations.workspace.calculation")}
              >
                <div className="quotation-calculation-layout">
                  {calculationSections.map((section) => (
                    <section
                      key={section.key}
                      className={`quotation-calculation-section ${
                        section.title
                          ? ""
                          : "quotation-calculation-section--untitled"
                      }`}
                    >
                      {section.title ? (
                        <div className="quotation-calculation-section__title">
                          <span
                            className="quotation-calculation-section__icon"
                            aria-hidden="true"
                          >
                            {getCalculationSectionIcon(section.key)}
                          </span>
                          <span>{section.title}</span>
                        </div>
                      ) : null}
                      <div
                        className={`quotation-calculation-section__grid quotation-calculation-section__grid--${
                          section.variant || "compact"
                        }`}
                      >
                        {section.cards.map((card) => (
                          <div
                            key={card.key}
                            className={`quotation-calculation-card ${
                              card.fields.length > 1
                                ? "quotation-calculation-card--paired"
                                : "quotation-calculation-card--single"
                            }`}
                          >
                            {card.title && card.fields.length > 1 ? (
                              <div className="quotation-calculation-card__title">
                                {card.title}
                              </div>
                            ) : null}
                            <div className="quotation-calculation-card__fields">
                              {card.fields.map((field) =>
                                renderCalculationField(field, card.title),
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
                {hasAiSuggestion ? (
                  <section className="quotation-ai-suggestion">
                    <div className="quotation-section-toolbar">
                      <div>
                        <strong>{t("quotations.aiSuggestion.title")}</strong>
                        <span>{t("quotations.aiSuggestion.hint")}</span>
                      </div>
                      {workspaceMode !== "view" ? (
                        <UiButton onPress={applyAiSuggestionToCalculation}>
                          {t("quotations.aiSuggestion.apply")}
                        </UiButton>
                      ) : null}
                    </div>
                    <div className="quotation-ai-suggestion__grid">
                      {suggestedFieldEntries.length > 0 ? (
                        <div className="quotation-ai-suggestion__panel">
                          <span>{t("quotations.aiSuggestion.fields")}</span>
                          <div className="quotation-ai-suggestion__list">
                            {suggestedFieldEntries
                              .slice(0, 6)
                              .map(([key, value]) => {
                                const fieldLabel =
                                  activeSchema?.fields.find(
                                    (field) => field.id === key,
                                  )?.label || key;
                                return (
                                  <div key={key}>
                                    <span>{fieldLabel}</span>
                                    <strong>{String(value ?? "-")}</strong>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      ) : null}
                      {suggestedItems.length > 0 ? (
                        <div className="quotation-ai-suggestion__panel">
                          <span>{t("quotations.aiSuggestion.items")}</span>
                          <strong>
                            {t("quotations.aiSuggestion.itemCount", {
                              count: suggestedItems.length,
                            })}
                          </strong>
                        </div>
                      ) : null}
                      {activeAiSuggestion.estimated_total !== undefined ? (
                        <div className="quotation-ai-suggestion__panel">
                          <span>
                            {t("quotations.aiSuggestion.estimatedTotal")}
                          </span>
                          <strong>
                            <MoneyAmount
                              currency={formState.currency}
                              value={activeAiSuggestion.estimated_total}
                            />
                          </strong>
                        </div>
                      ) : null}
                      {activeAiSuggestion.amount_rationale ? (
                        <div className="quotation-ai-suggestion__panel quotation-ai-suggestion__panel--wide">
                          <span>{t("quotations.aiSuggestion.rationale")}</span>
                          <p>{activeAiSuggestion.amount_rationale}</p>
                        </div>
                      ) : null}
                    </div>
                  </section>
                ) : null}
                <section className="quotation-integrated-section quotation-integrated-section--items">
                  <div className="quotation-section-toolbar">
                    <strong>{t("quotations.workspace.items")}</strong>
                    {workspaceMode !== "view" ? (
                      <UiButton onPress={addItem}>
                        {t("quotations.actions.addItem")}
                      </UiButton>
                    ) : null}
                  </div>
                  <div className="quotation-items">
                    {formState.items.map((item, index) => (
                      <div
                        key={item.id || index}
                        className="quotation-item-row"
                      >
                        <label className="quotation-item-field quotation-item-field--wide">
                          <span>{t("quotations.items.category")}</span>
                          <UiInput
                            value={item.category || ""}
                            onValueChange={(value) =>
                              updateItem(index, { category: value })
                            }
                            aria-label={t("quotations.items.category")}
                            isDisabled={workspaceMode === "view"}
                          />
                        </label>
                        <label className="quotation-item-field quotation-item-field--wide">
                          <span>{t("quotations.items.name")}</span>
                          <UiInput
                            value={item.name || ""}
                            onValueChange={(value) =>
                              updateItem(index, { name: value })
                            }
                            aria-label={t("quotations.items.name")}
                            isDisabled={workspaceMode === "view"}
                          />
                        </label>
                        <label className="quotation-item-field quotation-item-field--compact">
                          <span>{t("quotations.items.quantity")}</span>
                          <UiInput
                            type="number"
                            value={String(item.quantity)}
                            onValueChange={(value) =>
                              updateItem(index, {
                                quantity: Number(value || 0),
                              })
                            }
                            aria-label={t("quotations.items.quantity")}
                            isDisabled={workspaceMode === "view"}
                          />
                        </label>
                        <label className="quotation-item-field quotation-item-field--compact">
                          <span>{t("quotations.items.unit")}</span>
                          <UiInput
                            value={item.unit}
                            onValueChange={(value) =>
                              updateItem(index, { unit: value })
                            }
                            aria-label={t("quotations.items.unit")}
                            isDisabled={workspaceMode === "view"}
                          />
                        </label>
                        <label className="quotation-item-field quotation-item-field--compact">
                          <span>{t("quotations.items.unitPrice")}</span>
                          <UiInput
                            type="number"
                            value={String(item.unit_price)}
                            onValueChange={(value) =>
                              updateItem(index, {
                                unit_price: Number(value || 0),
                              })
                            }
                            aria-label={t("quotations.items.unitPrice")}
                            isDisabled={workspaceMode === "view"}
                          />
                        </label>
                        <div className="quotation-item-row__total">
                          <MoneyAmount
                            currency={formState.currency}
                            value={item.total_price}
                          />
                        </div>
                        {workspaceMode !== "view" ? (
                          <UiButton size="sm" onPress={() => removeItem(index)}>
                            {t("common.actions.delete")}
                          </UiButton>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </section>
                <div className="quotation-results">
                  {Object.entries(
                    calculation?.attributes?.calculated || {},
                  ).map(([key, value]) => (
                    <div key={key}>
                      <span>{getCalculatedLabel(key)}</span>
                      <strong>
                        <MoneyAmount
                          currency={formState.currency}
                          value={Number(value)}
                        />
                      </strong>
                    </div>
                  ))}
                </div>
              </Tab>
              <Tab key="history" title={t("quotations.workspace.history")}>
                <ol
                  className="quotation-history"
                  aria-label={t("quotations.workspace.history")}
                >
                  {(activeQuotation?.history || []).map((entry) => {
                    const changedFieldKeys = getHistoryChangedFieldKeys(entry);
                    const visibleFields = changedFieldKeys.slice(0, 5);
                    const extraFieldCount =
                      changedFieldKeys.length - visibleFields.length;
                    const actorName =
                      entry.actor && getUserDisplayName(entry.actor) !== "-"
                        ? getUserDisplayName(entry.actor)
                        : entry.actor_id || t("quotations.history.system");
                    return (
                      <li key={entry.id} className="quotation-history__item">
                        <span
                          className="quotation-history__marker"
                          aria-hidden="true"
                        />
                        <div className="quotation-history__content">
                          <div className="quotation-history__main">
                            <strong>{entry.summary || entry.action}</strong>
                            <div className="quotation-history__meta">
                              <span>
                                <UserOutlined aria-hidden="true" />
                                {t("quotations.history.actor", {
                                  actor: actorName,
                                })}
                              </span>
                              <time dateTime={entry.created_at}>
                                <ClockCircleOutlined aria-hidden="true" />
                                {new Date(entry.created_at).toLocaleString()}
                              </time>
                            </div>
                            {visibleFields.length ? (
                              <div
                                className="quotation-history__changes"
                                aria-label={t(
                                  "quotations.history.changedFields",
                                )}
                              >
                                {visibleFields.map((field) => (
                                  <span key={field}>
                                    {getHistoryFieldLabel(field)}
                                  </span>
                                ))}
                                {extraFieldCount > 0 ? (
                                  <span>
                                    {t("quotations.history.moreFields", {
                                      count: extraFieldCount,
                                    })}
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </Tab>
              <Tab key="export" title={t("quotations.workspace.export")}>
                <QuotationExportImageDesigner
                  quotation={activeQuotation}
                  customer={customers.find(
                    (item) => item.id === formState.customer_id,
                  )}
                  form={formState}
                  basicFields={activeBasicFields}
                  total={calculation?.total ?? formState.total}
                  calculated={calculation?.attributes?.calculated || {}}
                  getCalculatedLabel={getCalculatedLabel}
                  onUploadImage={async (file) => {
                    await uploadSelectedFiles([file]);
                  }}
                  t={t}
                />
              </Tab>
            </Tabs>
          </div>
          {visibleWorkspaceTab !== "export" ? (
            <footer className="quotation-workspace__footer">
              <div className="quotation-workspace__footer-total">
                <span
                  className="quotation-workspace__footer-icon"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24">
                    <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
                    <path d="M8 7h8M8 11h3M13 11h3M8 15h3M13 15h3" />
                  </svg>
                </span>
                <span>{t("quotations.workspace.total")}</span>
                <strong>
                  <MoneyAmount
                    className="quotation-money--footer"
                    currency={formState.currency}
                    value={calculation?.total ?? formState.total}
                  />
                </strong>
              </div>
            </footer>
          ) : null}
        </section>
      ) : null}

      <Modal
        isOpen={Boolean(attachmentPreview)}
        onOpenChange={(open) => {
          if (!open) setAttachmentPreview(null);
        }}
        size="5xl"
        scrollBehavior="inside"
      >
        <ModalContent className="quotation-modal quotation-attachment-preview">
          <ModalHeader>
            {attachmentPreview?.title || t("quotations.attachments.preview")}
          </ModalHeader>
          <ModalBody className="quotation-attachment-preview__body">
            {attachmentPreview ? (
              <img src={attachmentPreview.src} alt={attachmentPreview.title} />
            ) : null}
          </ModalBody>
        </ModalContent>
      </Modal>

      <UiConfirmDialog
        isOpen={Boolean(attachmentPendingDelete)}
        onOpenChange={(open) => {
          if (!open) setAttachmentPendingDelete(null);
        }}
        title={t("quotations.confirm.deleteAttachment")}
        description={attachmentPendingDelete?.file_name}
        confirmText={t("common.actions.delete")}
        cancelText={t("common.actions.cancel")}
        confirmColor="danger"
        onConfirm={confirmRemoveAttachment}
      />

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
            <div className="quotation-form-grid quotation-template-meta-grid">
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
                  {
                    value: "tenant_shared",
                    label: t("quotations.template.shared"),
                  },
                  {
                    value: "user_only",
                    label: t("quotations.template.private"),
                  },
                ]}
              />
              <UiTextarea
                className="quotation-template-meta-grid__description"
                value={templateDraft.description}
                onValueChange={(value) =>
                  setTemplateDraft((current) => ({
                    ...current,
                    description: value,
                  }))
                }
                label={t("quotations.template.description")}
                isDisabled={Boolean(editingTemplate?.is_system)}
                minRows={1}
                maxRows={1}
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
              amountUnitOptions={amountUnitOptions}
              isReadonly={Boolean(editingTemplate?.is_system)}
              onAddBasicField={() =>
                setTemplateDraft((current) => {
                  const basicFields = [
                    ...(current.schema.basic_fields ||
                      buildDefaultBasicFields(t)),
                  ];
                  const nextIndex = basicFields.length + 1;
                  return {
                    ...current,
                    schema: {
                      ...current.schema,
                      basic_fields: [
                        ...basicFields,
                        {
                          id: `basic_${nextIndex}`,
                          label: "",
                          type: "text",
                          group: t("quotations.basicSections.product"),
                          binding_path: `custom.basic_${nextIndex}`,
                          sort_order: nextIndex * 10,
                        },
                      ],
                    },
                  };
                })
              }
              onUpdateBasicField={updateTemplateBasicField}
              onRemoveBasicField={(index) =>
                setTemplateDraft((current) => ({
                  ...current,
                  schema: {
                    ...current.schema,
                    basic_fields: (
                      current.schema.basic_fields || buildDefaultBasicFields(t)
                    ).filter((_, itemIndex) => itemIndex !== index),
                  },
                }))
              }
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
                        amount_unit: DEFAULT_AMOUNT_UNIT,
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
                    fields: current.schema.fields.filter(
                      (_, itemIndex) => itemIndex !== index,
                    ),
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
                    formulas: current.schema.formulas.filter(
                      (_, itemIndex) => itemIndex !== index,
                    ),
                  },
                }))
              }
            />
            {templateValidation ? (
              <div className="quotation-template-validation">
                {templateValidation}
              </div>
            ) : null}
          </ModalBody>
          <ModalFooter className="quotation-template-modal__footer">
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

function QuotationExportImageDesigner({
  quotation,
  customer,
  form,
  basicFields,
  total,
  calculated,
  getCalculatedLabel,
  onUploadImage,
  t,
}: {
  quotation: Quotation | null;
  customer?: Customer;
  form: QuotationFormState;
  basicFields: QuotationTemplateBasicField[];
  total: number;
  calculated: Record<string, number>;
  getCalculatedLabel: (key: string) => string;
  onUploadImage: (file: File) => Promise<void>;
  t: (key: string) => string;
}) {
  const stageRef = useRef<Konva.Stage | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const preferencesRef = useRef<HTMLDivElement | null>(null);
  const imagePickerRef = useRef<HTMLDivElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadedImageSourceRef = useRef<string | null>(null);
  const pendingUploadedAttachmentRef = useRef(false);
  const dragRef = useRef<{
    type: "image" | "divider";
    startX: number;
    startY: number;
    startRatio?: number;
    startTransform?: QuotationExportImageTransform;
  } | null>(null);
  const lastMiddleClickAtRef = useRef(0);
  const drawerDragRef = useRef<{
    startX: number;
    startY: number;
    startPosition: QuotationExportBlockPosition;
    latestPosition: QuotationExportBlockPosition;
    bodyWidth: number;
    bodyHeight: number;
    drawerWidth: number;
    drawerHeight: number;
    raf: number | null;
  } | null>(null);
  const hydratedStorageKeyRef = useRef<string | null>(null);
  const skipNextLayoutPersistRef = useRef(false);
  const [layout, setLayout] = useState<QuotationExportLayout>(
    createDefaultExportLayout,
  );
  const [previewSize, setPreviewSize] = useState({ width: 960, height: 600 });
  const [imageElement, setImageElement] = useState<HTMLImageElement | null>(
    null,
  );
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isPreferencesOpen, setPreferencesOpen] = useState(false);
  const [isImagePickerOpen, setImagePickerOpen] = useState(false);
  const [hoverDivider, setHoverDivider] = useState(false);
  const [activeFieldGroup, setActiveFieldGroup] = useState<string | null>(null);
  const [preferencesState, setPreferencesState] = useState(
    readExportPreferencesState,
  );
  const preferencesStateRef = useRef(preferencesState);

  const attachments = useMemo(
    () => quotation?.attributes?.attachments?.filter(isImageAttachment) || [],
    [quotation],
  );

  const storageKey = quotation
    ? `quotation-export-layout:${quotation.id}`
    : "quotation-export-layout:draft";

  const customerName = customer?.name || "-";
  const currency = form.currency || "CNY";
  const totalText = `${getCurrencyIcon(currency)} ${formatMoneyNumber(total)}`;

  const fieldOptions = useMemo<QuotationExportField[]>(() => {
    const calculatedFields = Object.entries(calculated).map(([key, value]) => ({
      id: `calculated:${key}`,
      label: getCalculatedLabel(key),
      value: `${getCurrencyIcon(currency)} ${formatMoneyNumber(Number(value))}`,
      group: t("quotations.exportDesigner.groups.price"),
      emphasis: "money" as const,
    }));
    const customSubtotal = form.items.reduce(
      (sum, item) => sum + Number(item.total_price || 0),
      0,
    );
    const baseFields: QuotationExportField[] = [
      {
        id: "title",
        label: t("quotations.fields.title"),
        value: form.title || quotation?.title || "-",
        group: t("quotations.exportDesigner.groups.quotation"),
        emphasis: "strong",
      },
      {
        id: "quotation_number",
        label: t("quotations.fields.number"),
        value: form.quotation_number || quotation?.quotation_number || "-",
        group: t("quotations.exportDesigner.groups.quotation"),
      },
      {
        id: "customer",
        label: t("quotations.fields.customer"),
        value: customerName,
        group: t("quotations.exportDesigner.groups.quotation"),
      },
      {
        id: "total",
        label: t("quotations.workspace.total"),
        value: totalText,
        group: t("quotations.exportDesigner.groups.price"),
        emphasis: "money",
      },
      {
        id: "product_name",
        label: t("quotations.fields.productName"),
        value: form.product_name || "-",
        group: t("quotations.exportDesigner.groups.product"),
      },
      {
        id: "product_size",
        label: t("quotations.fields.productSize"),
        value: form.product_size || "-",
        group: t("quotations.exportDesigner.groups.product"),
      },
      {
        id: "product_weight",
        label: t("quotations.fields.productWeight"),
        value:
          form.product_weight === null || form.product_weight === undefined
            ? "-"
            : `${form.product_weight} ${t("quotations.units.gram")}`,
        group: t("quotations.exportDesigner.groups.product"),
      },
      {
        id: "runner_type",
        label: t("quotations.fields.runnerType"),
        value: form.runner_type || "-",
        group: t("quotations.exportDesigner.groups.mold"),
      },
      {
        id: "machine_tonnage",
        label: t("quotations.fields.machineTonnage"),
        value: form.machine_tonnage || "-",
        group: t("quotations.exportDesigner.groups.mold"),
      },
      {
        id: "mold_type",
        label: t("quotations.fields.moldType"),
        value:
          getQuotationTypeDisplayValue(
            form.quotation_type || form.mold_type,
            t,
          ) || "-",
        group: t("quotations.exportDesigner.groups.mold"),
      },
      {
        id: "plastic_type",
        label: t("quotations.fields.plastic"),
        value: form.plastic_type || "-",
        group: t("quotations.exportDesigner.groups.mold"),
      },
      {
        id: "steel_type",
        label: t("quotations.fields.steel"),
        value: form.steel_type || "-",
        group: t("quotations.exportDesigner.groups.mold"),
      },
      {
        id: "mold_cavities",
        label: t("quotations.fields.moldCavities"),
        value:
          form.mold_cavity_count === null ||
          form.mold_cavity_count === undefined
            ? "-"
            : `${form.mold_cavity_count} ${t("quotations.units.cavity")}`,
        group: t("quotations.exportDesigner.groups.mold"),
      },
      {
        id: "delivery_date",
        label: t("quotations.fields.deliveryDate"),
        value: form.delivery_date || "-",
        group: t("quotations.exportDesigner.groups.quotation"),
      },
      {
        id: "custom_subtotal",
        label: t("quotations.calculated.customFeesSubtotal"),
        value: `${getCurrencyIcon(currency)} ${formatMoneyNumber(
          customSubtotal,
        )}`,
        group: t("quotations.exportDesigner.groups.price"),
        emphasis: "money",
      },
      {
        id: "notes",
        label: t("quotations.fields.notes"),
        value: form.notes || "-",
        group: t("quotations.exportDesigner.groups.terms"),
      },
      {
        id: "terms",
        label: t("quotations.fields.terms"),
        value: form.terms_and_conditions || "-",
        group: t("quotations.exportDesigner.groups.terms"),
      },
    ];
    const customBasicFields = basicFields
      .map((field) => {
        const customKey = getCustomBasicFieldKey(field.binding_path);
        if (!customKey) return null;
        const value = form.basic_info_custom[customKey];
        return {
          id: `basic_custom_${customKey}`,
          label: field.label,
          value:
            value === null || value === undefined || value === ""
              ? "-"
              : String(value),
          group: field.group || t("quotations.exportDesigner.groups.product"),
        };
      })
      .filter((field): field is QuotationExportField => Boolean(field));
    return [...baseFields, ...customBasicFields, ...calculatedFields];
  }, [
    basicFields,
    calculated,
    currency,
    customerName,
    form,
    getCalculatedLabel,
    quotation,
    t,
    totalText,
  ]);

  const selectedFields = useMemo(
    () =>
      layout.selectedFieldIds
        .map((id) => fieldOptions.find((field) => field.id === id))
        .filter((field): field is QuotationExportField => Boolean(field)),
    [fieldOptions, layout.selectedFieldIds],
  );

  const fieldGroups = useMemo(
    () => [
      {
        key: "product",
        label: t("quotations.exportDesigner.presets.product"),
        group: t("quotations.exportDesigner.groups.product"),
      },
      {
        key: "price",
        label: t("quotations.exportDesigner.presets.price"),
        group: t("quotations.exportDesigner.groups.price"),
      },
      {
        key: "quotation",
        label: t("quotations.exportDesigner.presets.quotation"),
        group: t("quotations.exportDesigner.groups.quotation"),
      },
      {
        key: "mold",
        label: t("quotations.exportDesigner.presets.mold"),
        group: t("quotations.exportDesigner.groups.mold"),
      },
    ],
    [t],
  );
  const visibleFieldOptions = useMemo(
    () =>
      activeFieldGroup
        ? fieldOptions.filter((field) => field.group === activeFieldGroup)
        : fieldOptions,
    [activeFieldGroup, fieldOptions],
  );

  const previewScale = Math.max(
    0.2,
    Math.min(
      1,
      previewSize.width / EXPORT_IMAGE_WIDTH,
      previewSize.height / EXPORT_IMAGE_HEIGHT,
    ),
  );
  const imagePanelWidth = EXPORT_IMAGE_WIDTH * layout.imagePanelRatio;
  const dividerX =
    layout.side === "image-left"
      ? imagePanelWidth
      : EXPORT_IMAGE_WIDTH - imagePanelWidth;
  const imageArea = {
    x: layout.side === "image-left" ? 0 : EXPORT_IMAGE_WIDTH - imagePanelWidth,
    y: 0,
    width: imagePanelWidth,
    height: EXPORT_IMAGE_HEIGHT,
  };
  const {
    x: imageAreaX,
    y: imageAreaY,
    width: imageAreaWidth,
    height: imageAreaHeight,
  } = imageArea;
  const infoArea = {
    x: layout.side === "image-left" ? imagePanelWidth : 0,
    y: 0,
    width: EXPORT_IMAGE_WIDTH - imagePanelWidth,
    height: EXPORT_IMAGE_HEIGHT,
  };
  const emptyInfoWidth = Math.min(Math.max(260, infoArea.width - 112), 520);
  const emptyInfoHeight = 154;
  const emptyInfoTopOffset = layout.showTitle ? 170 : 0;
  const emptyInfoX = infoArea.x + (infoArea.width - emptyInfoWidth) / 2;
  const emptyInfoY =
    infoArea.y +
    emptyInfoTopOffset +
    Math.max(0, (infoArea.height - emptyInfoTopOffset - emptyInfoHeight) / 2);
  const infoFontScale = clampNumber(
    Number(layout.fontScale ?? 0.88),
    0.72,
    1.18,
  );
  const infoContentInsetX = 56;
  const infoTitleY = layout.showTitle ? 42 : 0;
  const infoTitleHeight = layout.showTitle ? 88 : 0;
  const infoBlockStartY = layout.showTitle ? 128 : 26;
  const infoBlockMinY = layout.showTitle ? 106 : 22;
  const infoBlockAvailableHeight =
    EXPORT_IMAGE_HEIGHT - infoBlockStartY - (layout.showWatermark ? 86 : 34);
  const preferredInfoBlockGap = Math.round(8 + infoFontScale * 6);
  const preferredInfoBlockHeightTotal = selectedFields.reduce(
    (total, field) => {
      const baseHeight = field.id === "notes" || field.id === "terms" ? 86 : 56;
      return total + baseHeight * infoFontScale + (layout.showLabels ? 6 : 0);
    },
    0,
  );
  const preferredInfoHeight =
    preferredInfoBlockHeightTotal +
    Math.max(0, selectedFields.length - 1) * preferredInfoBlockGap;
  const infoDensity = selectedFields.length
    ? clampNumber(
        infoBlockAvailableHeight / Math.max(preferredInfoHeight, 1),
        0.52,
        1,
      )
    : 1;
  const getInfoBlockHeight = useCallback(
    (field: QuotationExportField) => {
      const baseHeight = field.id === "notes" || field.id === "terms" ? 86 : 56;
      return Math.max(
        38,
        Math.round(
          (baseHeight * infoFontScale + (layout.showLabels ? 6 : 0)) *
            infoDensity,
        ),
      );
    },
    [infoDensity, infoFontScale, layout.showLabels],
  );
  const infoBlockGap = Math.max(
    3,
    Math.round(preferredInfoBlockGap * infoDensity),
  );
  const getInfoBlockY = useCallback(
    (fields: QuotationExportField[], index: number) =>
      fields
        .slice(0, index)
        .reduce(
          (offset, item) => offset + getInfoBlockHeight(item) + infoBlockGap,
          infoBlockStartY,
        ),
    [getInfoBlockHeight, infoBlockGap, infoBlockStartY],
  );

  const getImageAreaForRatio = useCallback(
    (side: QuotationExportSide, ratio: number) => {
      const width = EXPORT_IMAGE_WIDTH * ratio;
      return {
        x: side === "image-left" ? 0 : EXPORT_IMAGE_WIDTH - width,
        y: 0,
        width,
        height: EXPORT_IMAGE_HEIGHT,
      };
    },
    [],
  );

  const fitImageToArea = useCallback(
    (
      image: HTMLImageElement,
      area: { x: number; y: number; width: number; height: number },
    ): QuotationExportImageTransform => {
      const scale = Math.min(
        area.width / image.naturalWidth,
        area.height / image.naturalHeight,
      );
      return {
        scale,
        x: area.x + (area.width - image.naturalWidth * scale) / 2,
        y: area.y + (area.height - image.naturalHeight * scale) / 2,
      };
    },
    [],
  );

  const palette = useMemo(() => {
    const surface1 = readThemeToken("--surface-1", "Canvas");
    const surface2 = readThemeToken("--surface-2", "Canvas");
    const surface3 = readThemeToken("--surface-3", "Canvas");
    const text = readThemeToken("--text-primary", "CanvasText");
    const muted = readThemeToken("--text-secondary", "GrayText");
    const border = readThemeToken("--border-default", "ButtonBorder");
    const accent = readThemeToken("--accent", "Highlight");
    if (layout.background === "dark") {
      return {
        background: text,
        panel: text,
        line: border,
        primary: surface1,
        secondary: surface2,
        muted: surface3,
        accent,
      };
    }
    return {
      background: layout.background === "soft" ? surface2 : surface1,
      panel: surface1,
      line: border,
      primary: text,
      secondary: muted,
      muted,
      accent,
    };
  }, [layout.background]);

  const fitImage = useCallback(
    (image: HTMLImageElement) => {
      setLayout((current) => ({
        ...current,
        imageTransform: fitImageToArea(image, {
          x: imageAreaX,
          y: imageAreaY,
          width: imageAreaWidth,
          height: imageAreaHeight,
        }),
      }));
    },
    [fitImageToArea, imageAreaHeight, imageAreaWidth, imageAreaX, imageAreaY],
  );

  const loadImageFromBlob = useCallback(
    (blob: Blob, shouldFit: boolean) => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      const image = new globalThis.Image();
      image.onload = () => {
        setImageElement(image);
        if (shouldFit) fitImage(image);
      };
      image.src = url;
    },
    [fitImage],
  );

  const loadAttachmentImage = useCallback(
    async (attachment: QuotationAttachment, shouldFit = true) => {
      const sourceKey = `attachment:${attachment.id}`;
      if (!shouldFit && loadedImageSourceRef.current === sourceKey) return;
      try {
        const result = await quotationService.downloadAttachment(
          attachment.file_url,
        );
        loadedImageSourceRef.current = sourceKey;
        loadImageFromBlob(result.blob, shouldFit);
        setLayout((current) => ({
          ...current,
          imageSource: { type: "attachment", id: attachment.id },
        }));
      } catch {
        uiToast.error(t("quotations.exportDesigner.status.imageFailed"));
      }
    },
    [loadImageFromBlob, t],
  );

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setPreviewSize({
        width: Math.max(320, entry.contentRect.width),
        height: Math.max(240, entry.contentRect.height),
      });
    });
    if (previewRef.current) observer.observe(previewRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    preferencesStateRef.current = preferencesState;
  }, [preferencesState]);

  useEffect(() => {
    skipNextLayoutPersistRef.current = true;
    const recentSettings = preferencesStateRef.current.recentSettings;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        setLayout(createExportLayoutFromStorage(recentSettings));
        hydratedStorageKeyRef.current = storageKey;
        return;
      }
      const parsed = JSON.parse(raw) as Partial<QuotationExportStoredLayout>;
      if (parsed.version !== EXPORT_LAYOUT_VERSION) {
        setLayout(createExportLayoutFromStorage(recentSettings));
        hydratedStorageKeyRef.current = storageKey;
        return;
      }
      setLayout(
        createExportLayoutFromStorage(
          recentSettings,
          sanitizeExportStoredLayout(parsed),
        ),
      );
      hydratedStorageKeyRef.current = storageKey;
    } catch {
      setLayout(createExportLayoutFromStorage(recentSettings));
      hydratedStorageKeyRef.current = storageKey;
    }
  }, [storageKey]);

  useEffect(() => {
    if (hydratedStorageKeyRef.current !== storageKey) return;
    if (skipNextLayoutPersistRef.current) {
      skipNextLayoutPersistRef.current = false;
      return;
    }
    localStorage.setItem(
      storageKey,
      JSON.stringify(getExportStoredLayoutFromLayout(layout)),
    );
  }, [layout, storageKey]);

  useEffect(() => {
    if (hydratedStorageKeyRef.current !== storageKey) return;
    const nextSettings: QuotationExportGlobalSettings = {
      side: layout.side,
      background: layout.background,
      fontScale: layout.fontScale,
      showLabels: layout.showLabels,
      showTitle: layout.showTitle,
      showWatermark: layout.showWatermark,
      selectedFieldIds: normalizeFieldIds(layout.selectedFieldIds),
    };
    setPreferencesState((current) => {
      if (areExportGlobalSettingsEqual(current.recentSettings, nextSettings)) {
        return current;
      }
      return {
        ...current,
        recentSettings: nextSettings,
      };
    });
  }, [
    layout.background,
    layout.fontScale,
    layout.selectedFieldIds,
    layout.showLabels,
    layout.showTitle,
    layout.showWatermark,
    layout.side,
    storageKey,
  ]);

  useEffect(() => {
    localStorage.setItem(
      EXPORT_PREFERENCES_STORAGE_KEY,
      JSON.stringify(preferencesState),
    );
  }, [preferencesState]);

  const getClampedDrawerPosition = useCallback(
    (
      position: QuotationExportBlockPosition,
      metrics?: {
        bodyWidth: number;
        bodyHeight: number;
        drawerWidth: number;
        drawerHeight: number;
      },
    ) => {
      const body = bodyRef.current;
      const drawer = drawerRef.current;
      const bodyWidth =
        metrics?.bodyWidth || body?.getBoundingClientRect().width || 0;
      const bodyHeight =
        metrics?.bodyHeight || body?.getBoundingClientRect().height || 0;
      const drawerWidth =
        metrics?.drawerWidth || drawer?.getBoundingClientRect().width || 360;
      const drawerHeight =
        metrics?.drawerHeight || drawer?.getBoundingClientRect().height || 420;
      return {
        x: clampNumber(position.x, 8, Math.max(8, bodyWidth - drawerWidth - 8)),
        y: clampNumber(
          position.y,
          8,
          Math.max(8, bodyHeight - drawerHeight - 8),
        ),
      };
    },
    [],
  );

  const startDrawerDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    const body = bodyRef.current;
    const drawer = drawerRef.current;
    if (!body || !drawer) return;
    const bodyRect = body.getBoundingClientRect();
    const drawerRect = drawer.getBoundingClientRect();
    const startPosition = getClampedDrawerPosition(
      layout.drawerPosition || {
        x: drawerRect.left - bodyRect.left,
        y: drawerRect.top - bodyRect.top,
      },
      {
        bodyWidth: bodyRect.width,
        bodyHeight: bodyRect.height,
        drawerWidth: drawerRect.width,
        drawerHeight: drawerRect.height,
      },
    );
    drawerDragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      startPosition,
      latestPosition: startPosition,
      bodyWidth: bodyRect.width,
      bodyHeight: bodyRect.height,
      drawerWidth: drawerRect.width,
      drawerHeight: drawerRect.height,
      raf: null,
    };
    drawer.style.left = `${startPosition.x}px`;
    drawer.style.top = `${startPosition.y}px`;
    drawer.style.right = "auto";
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  useEffect(() => {
    if (!isSettingsOpen) return undefined;
    const closeSettings = (event: PointerEvent) => {
      if (settingsRef.current?.contains(event.target as Node)) return;
      setSettingsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSettingsOpen(false);
    };
    window.addEventListener("pointerdown", closeSettings);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closeSettings);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isSettingsOpen]);

  useEffect(() => {
    if (!isPreferencesOpen) return undefined;
    const closePreferences = (event: PointerEvent) => {
      if (preferencesRef.current?.contains(event.target as Node)) return;
      setPreferencesOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreferencesOpen(false);
    };
    window.addEventListener("pointerdown", closePreferences);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closePreferences);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isPreferencesOpen]);

  useEffect(() => {
    if (!isImagePickerOpen) return undefined;
    const closePicker = (event: PointerEvent) => {
      if (imagePickerRef.current?.contains(event.target as Node)) return;
      setImagePickerOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setImagePickerOpen(false);
    };
    window.addEventListener("pointerdown", closePicker);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("pointerdown", closePicker);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isImagePickerOpen]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const dragState = drawerDragRef.current;
      const drawer = drawerRef.current;
      if (!dragState || !drawer) return;
      const nextPosition = getClampedDrawerPosition(
        {
          x: dragState.startPosition.x + event.clientX - dragState.startX,
          y: dragState.startPosition.y + event.clientY - dragState.startY,
        },
        dragState,
      );
      dragState.latestPosition = nextPosition;
      if (dragState.raf !== null) return;
      dragState.raf = window.requestAnimationFrame(() => {
        drawer.style.left = `${dragState.latestPosition.x}px`;
        drawer.style.top = `${dragState.latestPosition.y}px`;
        drawer.style.right = "auto";
        dragState.raf = null;
      });
    };
    const handlePointerUp = () => {
      const dragState = drawerDragRef.current;
      if (!dragState) return;
      if (dragState.raf !== null) {
        window.cancelAnimationFrame(dragState.raf);
      }
      drawerDragRef.current = null;
      setLayout((current) => ({
        ...current,
        drawerPosition: dragState.latestPosition,
      }));
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [getClampedDrawerPosition]);

  useEffect(() => {
    if (pendingUploadedAttachmentRef.current && attachments.length) {
      const latestAttachment = sortImageAttachmentsByRecent(attachments)[0];
      if (latestAttachment) {
        pendingUploadedAttachmentRef.current = false;
        void loadAttachmentImage(latestAttachment);
        return;
      }
    }
    const source = layout.imageSource;
    if (source?.type === "attachment") {
      const attachment = attachments.find((item) => item.id === source.id);
      if (attachment) {
        void loadAttachmentImage(attachment, false);
        return;
      }
    }
    if (!imageElement && attachments[0]) {
      void loadAttachmentImage(attachments[0]);
    }
  }, [attachments, imageElement, layout.imageSource, loadAttachmentImage]);

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    [],
  );

  const updateSelectedFields = (nextFields: string[]) => {
    const availableIds = new Set(fieldOptions.map((field) => field.id));
    setLayout((current) => ({
      ...current,
      selectedFieldIds: Array.from(new Set(nextFields)).filter((id) =>
        availableIds.has(id),
      ),
    }));
  };

  const toggleField = (fieldId: string) => {
    const exists = layout.selectedFieldIds.includes(fieldId);
    updateSelectedFields(
      exists
        ? layout.selectedFieldIds.filter((id) => id !== fieldId)
        : [...layout.selectedFieldIds, fieldId],
    );
  };

  const openImageSelectionOrUpload = () => {
    setSettingsOpen(false);
    setPreferencesOpen(false);
    if (attachments.length) {
      setImagePickerOpen(true);
      return;
    }
    uploadInputRef.current?.click();
  };

  const chooseAttachmentImage = (attachment: QuotationAttachment) => {
    void loadAttachmentImage(attachment);
  };

  const handleUploadImage = async (file?: File) => {
    if (!file) return;
    loadedImageSourceRef.current = `uploaded:${file.name}:${file.lastModified}`;
    loadImageFromBlob(file, true);
    setLayout((current) => ({
      ...current,
      imageSource: { type: "uploaded", name: file.name },
    }));
    pendingUploadedAttachmentRef.current = Boolean(quotation);
    try {
      await onUploadImage(file);
    } catch {
      pendingUploadedAttachmentRef.current = false;
      uiToast.error(t("quotations.exportDesigner.status.imageFailed"));
    }
  };

  const savePreference = () => {
    const now = new Date().toISOString();
    const nextPreference: QuotationExportPreference = {
      id: createLocalId("quotation-export-preference"),
      name: `${t("quotations.exportDesigner.preferences.defaultName")} ${
        preferencesState.preferences.length + 1
      }`,
      settings: getExportGlobalSettingsFromLayout(layout),
      createdAt: now,
      updatedAt: now,
    };
    setPreferencesState((current) => ({
      ...current,
      activePreferenceId: nextPreference.id,
      recentSettings: nextPreference.settings,
      preferences: [...current.preferences, nextPreference],
    }));
  };

  const applyPreference = (preference: QuotationExportPreference) => {
    const settings = sanitizeExportGlobalSettings(preference.settings);
    setLayout((current) => applyExportGlobalSettings(current, settings));
    setPreferencesState((current) => ({
      ...current,
      activePreferenceId: preference.id,
      recentSettings: settings,
    }));
    setPreferencesOpen(false);
  };

  const renamePreference = (preferenceId: string, name: string) => {
    const updatedAt = new Date().toISOString();
    setPreferencesState((current) => ({
      ...current,
      preferences: current.preferences.map((preference) =>
        preference.id === preferenceId
          ? { ...preference, name, updatedAt }
          : preference,
      ),
    }));
  };

  const deletePreference = (preferenceId: string) => {
    setPreferencesState((current) => ({
      ...current,
      activePreferenceId:
        current.activePreferenceId === preferenceId
          ? null
          : current.activePreferenceId,
      preferences: current.preferences.filter(
        (preference) => preference.id !== preferenceId,
      ),
    }));
  };

  const getPointer = (stage: Konva.Stage) => {
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    return {
      x: pointer.x / previewScale,
      y: pointer.y / previewScale,
    };
  };

  const isInsideImageArea = (point: { x: number; y: number }) =>
    point.x >= imageArea.x &&
    point.x <= imageArea.x + imageArea.width &&
    point.y >= imageArea.y &&
    point.y <= imageArea.y + imageArea.height;

  const setPreviewCursor = (cursor: string) => {
    const container = stageRef.current?.container();
    if (container) container.style.cursor = cursor;
  };

  const handleStageMove = (event: KonvaEventObject<globalThis.MouseEvent>) => {
    const dragState = dragRef.current;
    const stage = event.target.getStage();
    if (!dragState || !stage) return;
    const point = getPointer(stage);
    if (!point) return;
    if (dragState.type === "image" && dragState.startTransform) {
      setLayout((current) => ({
        ...current,
        imageTransform: {
          ...current.imageTransform,
          x: dragState.startTransform!.x + point.x - dragState.startX,
          y: dragState.startTransform!.y + point.y - dragState.startY,
        },
      }));
      return;
    }
    if (dragState.type === "divider" && dragState.startRatio !== undefined) {
      const delta =
        layout.side === "image-left"
          ? point.x - dragState.startX
          : dragState.startX - point.x;
      setLayout((current) => {
        const nextRatio = clampNumber(
          dragState.startRatio! + delta / EXPORT_IMAGE_WIDTH,
          EXPORT_IMAGE_MIN_RATIO,
          EXPORT_IMAGE_MAX_RATIO,
        );
        const previousArea = getImageAreaForRatio(
          current.side,
          current.imagePanelRatio,
        );
        const nextArea = getImageAreaForRatio(current.side, nextRatio);
        const widthRatio = nextArea.width / previousArea.width;
        return {
          ...current,
          imagePanelRatio: nextRatio,
          imageTransform: {
            scale: current.imageTransform.scale * widthRatio,
            x:
              nextArea.x +
              (current.imageTransform.x - previousArea.x) * widthRatio,
            y: current.imageTransform.y,
          },
        };
      });
    }
  };

  const stopDrag = () => {
    dragRef.current = null;
  };

  const startImageDrag = (event: KonvaEventObject<globalThis.MouseEvent>) => {
    if (event.evt.button !== 1) return;
    const stage = event.target.getStage();
    if (!stage) return;
    const point = getPointer(stage);
    if (!point || !isInsideImageArea(point)) return;
    event.evt.preventDefault();
    const clickAt = window.performance.now();
    if (imageElement && clickAt - lastMiddleClickAtRef.current < 360) {
      lastMiddleClickAtRef.current = 0;
      fitImage(imageElement);
      dragRef.current = null;
      return;
    }
    lastMiddleClickAtRef.current = clickAt;
    dragRef.current = {
      type: "image",
      startX: point.x,
      startY: point.y,
      startTransform: layout.imageTransform,
    };
  };

  const handleWheel = (event: KonvaEventObject<WheelEvent>) => {
    const stage = event.target.getStage();
    if (!stage || !imageElement) return;
    const point = getPointer(stage);
    if (!point || !isInsideImageArea(point)) return;
    event.evt.preventDefault();
    const current = layout.imageTransform;
    const nextScale = clampNumber(
      current.scale * (event.evt.deltaY > 0 ? 0.92 : 1.08),
      0.08,
      8,
    );
    const ratio = nextScale / current.scale;
    setLayout((previous) => ({
      ...previous,
      imageTransform: {
        scale: nextScale,
        x: point.x - (point.x - current.x) * ratio,
        y: point.y - (point.y - current.y) * ratio,
      },
    }));
  };

  const copyImage = async () => {
    const stage = stageRef.current;
    if (!stage) return;
    const canvas = stage.toCanvas({ pixelRatio: 1 / previewScale });
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const fileName = `${form.quotation_number || "quotation"}-export.png`;
      try {
        if (navigator.clipboard && "ClipboardItem" in window) {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
          uiToast.success(t("quotations.exportDesigner.status.copied"));
          return;
        }
        throw new Error("Clipboard image write is unavailable");
      } catch {
        downloadBlob(blob, fileName);
        uiToast.success(t("quotations.exportDesigner.status.downloaded"));
      }
    }, "image/png");
  };

  const renderInfoBlock = (
    field: QuotationExportField,
    index: number,
    area: typeof infoArea,
  ) => {
    const width = Math.max(260, area.width - infoContentInsetX * 2);
    const defaultX = area.x + infoContentInsetX;
    const defaultY = area.y + getInfoBlockY(selectedFields, index);
    const horizontalPadding = Math.max(
      14,
      Math.round(22 * infoFontScale * Math.max(0.78, infoDensity)),
    );
    const labelFont = Math.max(
      10,
      Math.round(16 * infoFontScale * Math.max(0.72, infoDensity)),
    );
    const valueFont = Math.max(
      field.emphasis === "money" ? 17 : 15,
      Math.round(
        (field.emphasis === "money" ? 32 : 25) *
          infoFontScale *
          Math.max(0.62, infoDensity),
      ),
    );
    const labelY = Math.max(5, Math.round(10 * infoFontScale * infoDensity));
    const valueY = layout.showLabels
      ? Math.max(16, Math.round(28 * infoFontScale * infoDensity))
      : Math.max(9, Math.round(15 * infoFontScale * infoDensity));
    const blockHeight = getInfoBlockHeight(field);
    const cornerRadius = Math.max(
      10,
      Math.round(15 * infoFontScale * infoDensity),
    );
    return (
      <Group
        key={field.id}
        x={defaultX}
        y={defaultY}
        draggable
        dragBoundFunc={(pos) => {
          const nextY = clampNumber(
            pos.y / previewScale,
            area.y + infoBlockMinY,
            area.y +
              area.height -
              blockHeight -
              (layout.showWatermark ? 72 : 24),
          );
          return { x: defaultX * previewScale, y: nextY * previewScale };
        }}
        onDragEnd={(event) => {
          const draggedCenter = event.target.y() + blockHeight / 2;
          const centers = selectedFields.map((item, itemIndex) => ({
            id: item.id,
            center:
              area.y +
              getInfoBlockY(selectedFields, itemIndex) +
              getInfoBlockHeight(item) / 2,
          }));
          const targetIndex = centers.findIndex(
            (item) => item.center > draggedCenter,
          );
          const currentIndex = selectedFields.findIndex(
            (item) => item.id === field.id,
          );
          const resolvedIndex =
            targetIndex === -1 ? selectedFields.length - 1 : targetIndex;
          event.target.position({ x: defaultX, y: defaultY });
          if (currentIndex === -1 || currentIndex === resolvedIndex) return;
          setLayout((current) => ({
            ...current,
            selectedFieldIds: moveArrayItem(
              current.selectedFieldIds,
              field.id,
              resolvedIndex,
            ),
          }));
        }}
      >
        <Rect
          width={width}
          height={blockHeight}
          cornerRadius={cornerRadius}
          fill={palette.panel}
          opacity={layout.background === "dark" ? 0.12 : 0.86}
          stroke={palette.line}
          strokeWidth={1}
        />
        {layout.showLabels ? (
          <Text
            x={horizontalPadding}
            y={labelY}
            text={field.label}
            width={width - horizontalPadding * 2}
            fill={palette.secondary}
            fontSize={labelFont}
            fontStyle="600"
          />
        ) : null}
        <Text
          x={horizontalPadding}
          y={valueY}
          text={field.value}
          width={width - horizontalPadding * 2}
          height={
            blockHeight - valueY - Math.round(6 * infoFontScale * infoDensity)
          }
          fill={field.emphasis ? palette.primary : palette.primary}
          fontSize={valueFont}
          fontStyle={field.emphasis ? "700" : "600"}
          lineHeight={1.08}
          wrap="word"
          ellipsis
        />
      </Group>
    );
  };

  return (
    <div className="quotation-export-designer">
      <div className="quotation-export-designer__header">
        <div className="quotation-export-designer__toolbar">
          <div
            className="quotation-export-designer__settings"
            ref={settingsRef}
          >
            <UiButton
              isIconOnly
              size="sm"
              radius="full"
              aria-label={t("quotations.exportDesigner.controls.display")}
              title={t("quotations.exportDesigner.controls.display")}
              onPress={() => {
                setPreferencesOpen(false);
                setImagePickerOpen(false);
                setSettingsOpen((current) => !current);
              }}
            >
              <ToolOutlined />
            </UiButton>
            {isSettingsOpen && !isImagePickerOpen ? (
              <div className="quotation-export-designer__settings-menu">
                <label>
                  <span>
                    {t("quotations.exportDesigner.controls.background")}
                  </span>
                  <select
                    value={layout.background}
                    onChange={(event) =>
                      setLayout((current) => ({
                        ...current,
                        background: event.target
                          .value as QuotationExportBackground,
                      }))
                    }
                  >
                    <option value="clean">
                      {t("quotations.exportDesigner.background.clean")}
                    </option>
                    <option value="soft">
                      {t("quotations.exportDesigner.background.soft")}
                    </option>
                    <option value="dark">
                      {t("quotations.exportDesigner.background.dark")}
                    </option>
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={layout.showTitle}
                    onChange={(event) =>
                      setLayout((current) => ({
                        ...current,
                        showTitle: event.target.checked,
                      }))
                    }
                  />
                  {t("quotations.exportDesigner.controls.title")}
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={layout.showLabels}
                    onChange={(event) =>
                      setLayout((current) => ({
                        ...current,
                        showLabels: event.target.checked,
                      }))
                    }
                  />
                  {t("quotations.exportDesigner.controls.labels")}
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={layout.showWatermark}
                    onChange={(event) =>
                      setLayout((current) => ({
                        ...current,
                        showWatermark: event.target.checked,
                      }))
                    }
                  />
                  {t("quotations.exportDesigner.controls.watermark")}
                </label>
                <div className="quotation-export-designer__font-controls">
                  <span>
                    {t("quotations.exportDesigner.controls.fontSize")}
                  </span>
                  <button
                    type="button"
                    aria-label={t("quotations.exportDesigner.controls.smaller")}
                    disabled={infoFontScale <= 0.72}
                    onClick={() =>
                      setLayout((current) => ({
                        ...current,
                        fontScale: clampNumber(
                          Number(current.fontScale ?? 0.88) - 0.08,
                          0.72,
                          1.18,
                        ),
                      }))
                    }
                  >
                    -
                  </button>
                  <strong>{Math.round(infoFontScale * 100)}%</strong>
                  <button
                    type="button"
                    aria-label={t("quotations.exportDesigner.controls.larger")}
                    disabled={infoFontScale >= 1.18}
                    onClick={() =>
                      setLayout((current) => ({
                        ...current,
                        fontScale: clampNumber(
                          Number(current.fontScale ?? 0.88) + 0.08,
                          0.72,
                          1.18,
                        ),
                      }))
                    }
                  >
                    +
                  </button>
                </div>
                <div className="quotation-export-designer__settings-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      openImageSelectionOrUpload();
                    }}
                  >
                    {t("quotations.exportDesigner.actions.replaceImage")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLayout((current) => {
                        const nextSide =
                          current.side === "image-left"
                            ? "image-right"
                            : "image-left";
                        const nextArea = getImageAreaForRatio(
                          nextSide,
                          current.imagePanelRatio,
                        );
                        return {
                          ...current,
                          side: nextSide,
                          imageTransform: imageElement
                            ? fitImageToArea(imageElement, nextArea)
                            : current.imageTransform,
                        };
                      });
                    }}
                  >
                    {layout.side === "image-left"
                      ? t("quotations.exportDesigner.actions.imageLeft")
                      : t("quotations.exportDesigner.actions.imageRight")}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <div
            className="quotation-export-designer__preferences"
            ref={preferencesRef}
          >
            <UiButton
              size="sm"
              radius="full"
              onPress={() => {
                setSettingsOpen(false);
                setImagePickerOpen(false);
                setPreferencesOpen((current) => !current);
              }}
            >
              {t("quotations.exportDesigner.preferences.label")}
            </UiButton>
            {isPreferencesOpen && !isImagePickerOpen ? (
              <div className="quotation-export-designer__preferences-menu">
                <button
                  type="button"
                  className="quotation-export-designer__preference-save"
                  onClick={savePreference}
                >
                  {t("quotations.exportDesigner.preferences.save")}
                </button>
                {preferencesState.preferences.length ? (
                  <div className="quotation-export-designer__preference-list">
                    {preferencesState.preferences.map((preference) => (
                      <div
                        key={preference.id}
                        className="quotation-export-designer__preference-row"
                      >
                        <input
                          aria-label={t(
                            "quotations.exportDesigner.preferences.name",
                          )}
                          value={preference.name}
                          onChange={(event) =>
                            renamePreference(preference.id, event.target.value)
                          }
                        />
                        <button
                          type="button"
                          aria-pressed={
                            preferencesState.activePreferenceId ===
                            preference.id
                          }
                          onClick={() => applyPreference(preference)}
                        >
                          {t("quotations.exportDesigner.preferences.apply")}
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePreference(preference.id)}
                        >
                          {t("common.actions.delete")}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="quotation-export-designer__preference-empty">
                    {t("quotations.exportDesigner.preferences.empty")}
                  </span>
                )}
              </div>
            ) : null}
          </div>
          <UiButton
            size="sm"
            radius="full"
            onPress={() => {
              setSettingsOpen(false);
              setPreferencesOpen(false);
              setImagePickerOpen(false);
              setDrawerOpen(true);
            }}
          >
            {t("quotations.exportDesigner.actions.addInfo")}
          </UiButton>
          <div
            className="quotation-export-designer__image-picker-anchor"
            ref={imagePickerRef}
          >
            {isImagePickerOpen ? (
              <div className="quotation-export-designer__image-picker">
                <strong>
                  {t("quotations.exportDesigner.imagePicker.title")}
                </strong>
                {attachments.length ? (
                  <div className="quotation-export-designer__image-picker-list">
                    {sortImageAttachmentsByRecent(attachments).map(
                      (attachment) => (
                        <button
                          key={attachment.id}
                          type="button"
                          aria-label={attachment.file_name}
                          aria-pressed={
                            layout.imageSource?.type === "attachment" &&
                            layout.imageSource.id === attachment.id
                          }
                          onClick={() => chooseAttachmentImage(attachment)}
                        >
                          <img
                            src={buildImageSrc({
                              img: { url: attachment.file_url },
                            })}
                            alt={attachment.file_name}
                          />
                        </button>
                      ),
                    )}
                  </div>
                ) : (
                  <span className="quotation-export-designer__image-picker-empty">
                    {t("quotations.exportDesigner.imagePicker.empty")}
                  </span>
                )}
                <button
                  type="button"
                  className="quotation-export-designer__image-picker-upload"
                  onClick={() => {
                    setImagePickerOpen(false);
                    uploadInputRef.current?.click();
                  }}
                >
                  {t("quotations.exportDesigner.imagePicker.upload")}
                </button>
              </div>
            ) : null}
          </div>
          <UiButton
            size="sm"
            radius="full"
            variant="solid"
            className="quotation-button quotation-button--primary"
            onPress={() => void copyImage()}
          >
            {t("quotations.exportDesigner.actions.copyImage")}
          </UiButton>
          <input
            ref={uploadInputRef}
            className="quotation-export-designer__file"
            type="file"
            accept="image/*"
            onChange={(event) => {
              void handleUploadImage(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
      </div>

      <div
        className="quotation-export-designer__body"
        ref={bodyRef}
        onAuxClick={(event) => event.preventDefault()}
      >
        <div className="quotation-export-designer__preview" ref={previewRef}>
          <Stage
            ref={stageRef}
            width={EXPORT_IMAGE_WIDTH * previewScale}
            height={EXPORT_IMAGE_HEIGHT * previewScale}
            scaleX={previewScale}
            scaleY={previewScale}
            onMouseMove={handleStageMove}
            onMouseUp={stopDrag}
            onMouseLeave={stopDrag}
            onWheel={handleWheel}
          >
            <Layer>
              <Rect
                x={0}
                y={0}
                width={EXPORT_IMAGE_WIDTH}
                height={EXPORT_IMAGE_HEIGHT}
                fill={palette.background}
              />
              <Group
                x={imageArea.x}
                y={imageArea.y}
                clipX={0}
                clipY={0}
                clipWidth={imageArea.width}
                clipHeight={imageArea.height}
                onMouseDown={startImageDrag}
              >
                <Rect
                  width={imageArea.width}
                  height={imageArea.height}
                  fill={palette.panel}
                  opacity={layout.background === "dark" ? 0.1 : 0.7}
                />
                {imageElement ? (
                  <KonvaImage
                    image={imageElement}
                    x={layout.imageTransform.x - imageArea.x}
                    y={layout.imageTransform.y - imageArea.y}
                    scaleX={layout.imageTransform.scale}
                    scaleY={layout.imageTransform.scale}
                  />
                ) : (
                  <Group
                    x={imageArea.width / 2 - 210}
                    y={imageArea.height / 2 - 62}
                    onClick={openImageSelectionOrUpload}
                    onTap={openImageSelectionOrUpload}
                    onMouseEnter={() => setPreviewCursor("pointer")}
                    onMouseLeave={() => setPreviewCursor("")}
                  >
                    <Rect
                      width={420}
                      height={124}
                      cornerRadius={28}
                      stroke={palette.line}
                      dash={[12, 10]}
                    />
                    <Text
                      x={0}
                      y={0}
                      width={420}
                      height={124}
                      align="center"
                      verticalAlign="middle"
                      fill={palette.secondary}
                      fontSize={28}
                      fontStyle="600"
                      text={t("quotations.exportDesigner.emptyImage")}
                    />
                  </Group>
                )}
              </Group>

              <Rect
                x={infoArea.x}
                y={infoArea.y}
                width={infoArea.width}
                height={infoArea.height}
                fill={palette.background}
                opacity={layout.background === "dark" ? 0.94 : 0.98}
              />
              <Line
                points={[dividerX, 0, dividerX, EXPORT_IMAGE_HEIGHT]}
                stroke={palette.line}
                strokeWidth={1}
                opacity={hoverDivider ? 0.72 : 0.36}
                hitStrokeWidth={34}
                onMouseEnter={() => {
                  setHoverDivider(true);
                  setPreviewCursor("col-resize");
                }}
                onMouseLeave={() => {
                  setHoverDivider(false);
                  setPreviewCursor("");
                }}
                onMouseDown={(event) => {
                  const stage = event.target.getStage();
                  if (!stage) return;
                  const point = getPointer(stage);
                  if (!point) return;
                  dragRef.current = {
                    type: "divider",
                    startX: point.x,
                    startY: point.y,
                    startRatio: layout.imagePanelRatio,
                  };
                }}
              />
              {layout.showTitle ? (
                <Group x={infoArea.x + infoContentInsetX} y={infoTitleY}>
                  <Text
                    text={
                      form.title ||
                      quotation?.title ||
                      t("quotations.export.title")
                    }
                    width={infoArea.width - infoContentInsetX * 2}
                    fill={palette.primary}
                    height={infoTitleHeight}
                    fontSize={36}
                    fontStyle="700"
                    lineHeight={1.12}
                    wrap="word"
                    ellipsis
                  />
                </Group>
              ) : null}
              {selectedFields.length ? (
                selectedFields.map((field, index) =>
                  renderInfoBlock(field, index, infoArea),
                )
              ) : (
                <Group
                  x={emptyInfoX}
                  y={emptyInfoY}
                  onClick={() => setDrawerOpen(true)}
                  onTap={() => setDrawerOpen(true)}
                  onMouseEnter={() => setPreviewCursor("pointer")}
                  onMouseLeave={() => setPreviewCursor("")}
                >
                  <Rect
                    width={emptyInfoWidth}
                    height={emptyInfoHeight}
                    cornerRadius={26}
                    stroke={palette.line}
                    dash={[10, 10]}
                  />
                  <Text
                    x={28}
                    y={0}
                    width={Math.max(220, emptyInfoWidth - 56)}
                    height={emptyInfoHeight}
                    align="center"
                    verticalAlign="middle"
                    fill={palette.secondary}
                    fontSize={24}
                    fontStyle="600"
                    lineHeight={1.25}
                    text={t("quotations.exportDesigner.emptyInfo")}
                    wrap="word"
                  />
                </Group>
              )}
              {layout.showWatermark ? (
                <Text
                  x={infoArea.x + 56}
                  y={EXPORT_IMAGE_HEIGHT - 78}
                  width={infoArea.width - 112}
                  fill={palette.muted}
                  fontSize={18}
                  align="right"
                  text={`${form.quotation_number || quotation?.quotation_number || "-"} · ${new Date().toLocaleDateString()}`}
                />
              ) : null}
            </Layer>
          </Stage>
        </div>

        <aside
          ref={drawerRef}
          className={`quotation-export-designer__drawer ${
            isDrawerOpen ? "quotation-export-designer__drawer--open" : ""
          }`}
          style={
            layout.drawerPosition
              ? {
                  left: layout.drawerPosition.x,
                  top: layout.drawerPosition.y,
                  right: "auto",
                }
              : undefined
          }
        >
          <div
            className="quotation-export-designer__drawer-header"
            onPointerDown={startDrawerDrag}
          >
            <div>
              <h4>{t("quotations.exportDesigner.drawer.title")}</h4>
            </div>
            <button
              type="button"
              className="quotation-export-designer__drawer-close"
              aria-label={t("common.actions.close")}
              title={t("common.actions.close")}
              onClick={() => setDrawerOpen(false)}
            >
              <CloseOutlined aria-hidden="true" />
            </button>
          </div>
          <div className="quotation-export-designer__presets">
            {fieldGroups.map((group) => {
              const isActive = activeFieldGroup === group.group;
              return (
                <button
                  key={group.key}
                  aria-pressed={isActive}
                  className={
                    isActive
                      ? "quotation-export-designer__preset--active"
                      : undefined
                  }
                  type="button"
                  onClick={() =>
                    setActiveFieldGroup((current) =>
                      current === group.group ? null : group.group,
                    )
                  }
                >
                  {group.label}
                </button>
              );
            })}
          </div>
          <div className="quotation-export-designer__field-list">
            {visibleFieldOptions.map((field) => (
              <label key={field.id}>
                <input
                  type="checkbox"
                  checked={layout.selectedFieldIds.includes(field.id)}
                  onChange={() => toggleField(field.id)}
                />
                <span>
                  <strong>{field.label}</strong>
                </span>
              </label>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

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
  amountUnitOptions,
  isReadonly,
  onAddBasicField,
  onUpdateBasicField,
  onRemoveBasicField,
  onAddField,
  onUpdateField,
  onRemoveField,
  onAddFormula,
  onUpdateFormula,
  onRemoveFormula,
}: {
  t: Translation;
  schema: QuotationTemplateSchema;
  amountUnitOptions: Array<{ value: QuotationAmountUnit; label: string }>;
  isReadonly: boolean;
  onAddBasicField: () => void;
  onUpdateBasicField: (
    index: number,
    patch: Partial<QuotationTemplateBasicField>,
  ) => void;
  onRemoveBasicField: (index: number) => void;
  onAddField: () => void;
  onUpdateField: (
    index: number,
    patch: Partial<QuotationTemplateField>,
  ) => void;
  onRemoveField: (index: number) => void;
  onAddFormula: () => void;
  onUpdateFormula: (index: number, patch: Partial<QuotationFormula>) => void;
  onRemoveFormula: (index: number) => void;
}) {
  const quotationTypeOptions = getQuotationTypeOptions(t);
  const basicBindingOptions = [
    "title",
    "quotation_number",
    "customer_id",
    "currency",
    "quotation_type",
    "plastic_type",
    "steel_type",
    "runner_type",
    "machine_tonnage",
    "mold_cavity_count",
    "product_name",
    "product_size",
    "product_weight",
    "delivery_date",
    "terms_and_conditions",
    "notes",
  ].map((value) => ({ value, label: value }));
  const basicFields = schema.basic_fields || buildDefaultBasicFields(t);
  return (
    <div className="quotation-template-builder">
      <section className="quotation-template-editor-section">
        <div className="quotation-section-toolbar">
          <strong>{t("quotations.template.basicFields")}</strong>
          {!isReadonly ? (
            <UiButton
              size="sm"
              radius="full"
              className="quotation-button quotation-button--row"
              onPress={onAddBasicField}
            >
              {t("quotations.template.addBasicField")}
            </UiButton>
          ) : null}
        </div>
        <div className="quotation-template-grid quotation-template-grid--basic-fields">
          <div className="quotation-template-grid__header">
            <span>{t("quotations.template.fieldId")}</span>
            <span>{t("quotations.template.fieldLabel")}</span>
            <span>{t("quotations.template.fieldType")}</span>
            <span>{t("quotations.template.group")}</span>
            <span>{t("quotations.template.bindingPath")}</span>
            <span>{t("quotations.template.unit")}</span>
            <span>{t("quotations.template.options")}</span>
            <span>{t("quotations.template.defaultValue")}</span>
            <span>{t("quotations.template.sortOrder")}</span>
            <span>{t("quotations.columns.actions")}</span>
          </div>
          {basicFields.map((field, index) => (
            <div
              key={`${field.id}-${index}`}
              className="quotation-template-row quotation-template-row--basic"
            >
              <UiInput
                value={field.id}
                onValueChange={(value) =>
                  onUpdateBasicField(index, { id: value })
                }
                aria-label={t("quotations.template.fieldId")}
                placeholder={t("quotations.template.fieldId")}
                isDisabled={isReadonly}
              />
              <UiInput
                value={field.label}
                onValueChange={(value) =>
                  onUpdateBasicField(index, { label: value })
                }
                aria-label={t("quotations.template.fieldLabel")}
                placeholder={t("quotations.template.fieldLabel")}
                isDisabled={isReadonly}
              />
              <UiSelect
                value={field.type}
                onChange={(value) =>
                  onUpdateBasicField(index, {
                    type: value as QuotationTemplateBasicField["type"],
                  })
                }
                ariaLabel={t("quotations.template.fieldType")}
                placeholder={t("quotations.template.fieldType")}
                isDisabled={isReadonly}
                options={[
                  "text",
                  "number",
                  "select",
                  "textarea",
                  "readonly",
                  "date",
                ].map((value) => ({ value, label: value }))}
              />
              <UiInput
                value={field.group || ""}
                onValueChange={(value) =>
                  onUpdateBasicField(index, { group: value })
                }
                aria-label={t("quotations.template.group")}
                placeholder={t("quotations.template.group")}
                isDisabled={isReadonly}
              />
              <UiAutocomplete
                value={field.binding_path || ""}
                onChange={(value) =>
                  onUpdateBasicField(index, {
                    binding_path:
                      value as QuotationTemplateBasicField["binding_path"],
                  })
                }
                ariaLabel={t("quotations.template.bindingPath")}
                placeholder="custom.field_id"
                isDisabled={isReadonly}
                options={basicBindingOptions}
              />
              <UiInput
                value={field.unit || ""}
                onValueChange={(value) =>
                  onUpdateBasicField(index, { unit: value })
                }
                aria-label={t("quotations.template.unit")}
                placeholder={t("quotations.template.unit")}
                isDisabled={isReadonly}
              />
              <UiInput
                value={serializeTemplateOptions(field.options)}
                onValueChange={(value) =>
                  onUpdateBasicField(index, {
                    options: parseTemplateOptions(value),
                  })
                }
                aria-label={t("quotations.template.options")}
                placeholder="标签:值, 标签:值"
                isDisabled={isReadonly}
              />
              {field.binding_path === "quotation_type" ? (
                <UiAutocomplete
                  value={normalizeQuotationTypeValue(field.default_value, t)}
                  onChange={(value) =>
                    onUpdateBasicField(index, { default_value: value })
                  }
                  ariaLabel={t("quotations.template.defaultValue")}
                  placeholder={t("quotations.template.defaultValue")}
                  isDisabled={isReadonly}
                  options={quotationTypeOptions}
                />
              ) : (
                <UiInput
                  type={field.type === "number" ? "number" : "text"}
                  value={String(field.default_value ?? "")}
                  onValueChange={(value) =>
                    onUpdateBasicField(index, {
                      default_value:
                        field.type === "number" ? Number(value || 0) : value,
                    })
                  }
                  aria-label={t("quotations.template.defaultValue")}
                  placeholder={t("quotations.template.defaultValue")}
                  isDisabled={isReadonly}
                />
              )}
              <UiInput
                type="number"
                value={String(field.sort_order ?? "")}
                onValueChange={(value) =>
                  onUpdateBasicField(index, {
                    sort_order: value ? Number(value) : undefined,
                  })
                }
                aria-label={t("quotations.template.sortOrder")}
                placeholder={t("quotations.template.sortOrder")}
                isDisabled={isReadonly}
              />
              {!isReadonly ? (
                <UiButton
                  size="sm"
                  radius="full"
                  className="quotation-button quotation-button--row"
                  onPress={() => onRemoveBasicField(index)}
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
            <span>{t("quotations.template.amountUnit")}</span>
            <span>{t("quotations.template.options")}</span>
            <span>{t("quotations.template.defaultValue")}</span>
            <span>{t("quotations.columns.actions")}</span>
          </div>
          {schema.fields.map((field, index) => (
            <div
              key={`${field.id}-${index}`}
              className="quotation-template-row"
            >
              <UiInput
                value={field.id}
                onValueChange={(value) => onUpdateField(index, { id: value })}
                aria-label={t("quotations.template.fieldId")}
                placeholder={t("quotations.template.fieldId")}
                isDisabled={isReadonly}
              />
              <UiInput
                value={field.label}
                onValueChange={(value) =>
                  onUpdateField(index, { label: value })
                }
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
                options={[
                  "text",
                  "number",
                  "select",
                  "textarea",
                  "readonly",
                ].map((value) => ({ value, label: value }))}
              />
              <UiInput
                value={field.group || ""}
                onValueChange={(value) =>
                  onUpdateField(index, { group: value })
                }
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
              <select
                aria-label={t("quotations.template.amountUnit")}
                className="quotation-template-native-select"
                disabled={isReadonly}
                value={field.amount_unit || ""}
                onChange={(event) =>
                  onUpdateField(index, {
                    amount_unit:
                      event.target.value === ""
                        ? undefined
                        : (event.target.value as QuotationAmountUnit),
                  })
                }
              >
                <option value="">
                  {t("quotations.template.noAmountUnit")}
                </option>
                {amountUnitOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <UiInput
                value={serializeTemplateOptions(field.options)}
                onValueChange={(value) =>
                  onUpdateField(index, { options: parseTemplateOptions(value) })
                }
                aria-label={t("quotations.template.options")}
                placeholder="标签:值, 标签:值"
                isDisabled={isReadonly}
              />
              <UiInput
                type={field.type === "number" ? "number" : "text"}
                value={String(field.default_value ?? "")}
                onValueChange={(value) =>
                  onUpdateField(index, {
                    default_value: readTemplateDefaultValue(field, value),
                  })
                }
                aria-label={t("quotations.template.defaultValue")}
                placeholder={t("quotations.template.defaultValue")}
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
