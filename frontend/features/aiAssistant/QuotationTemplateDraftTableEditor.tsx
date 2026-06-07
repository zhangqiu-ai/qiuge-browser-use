import { useEffect, useMemo, useState } from "react";

import { UiButton, UiInput, UiSelect, UiTextarea } from "../../components/ui";
import type {
  QuotationAmountUnit,
  QuotationFormula,
  QuotationTemplateBasicField,
  QuotationTemplateField,
  QuotationTemplateSchema,
} from "../../api/slice/quotation/types";
import type { AiBusinessEditDraftSummary } from "../../types";

const asRecord = (value: unknown): Record<string, any> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};

const getDraftEditableFields = (draft: Record<string, any>) => {
  const input =
    draft.input && typeof draft.input === "object" ? draft.input : {};
  const fields =
    input.fields && typeof input.fields === "object" ? input.fields : null;
  if (fields) return fields;
  return draft.normalized_payload &&
    typeof draft.normalized_payload === "object"
    ? draft.normalized_payload
    : draft.normalizedPayload && typeof draft.normalizedPayload === "object"
      ? draft.normalizedPayload
      : {};
};

const emptySchema = (): QuotationTemplateSchema => ({
  name: "AI 报价模板",
  version: 1,
  total_field_id: "final_quote",
  basic_fields: [],
  fields: [],
  formulas: [],
});

type TemplateOption = { label: string; value: string };

const serializeOptions = (options?: TemplateOption[]) =>
  (options || []).map((option) => `${option.label}:${option.value}`).join(", ");

const parseOptions = (raw: string): TemplateOption[] =>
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
    .filter((option) => option.label && option.value);

type Props = {
  draft: AiBusinessEditDraftSummary & Record<string, any>;
  isSaving?: boolean;
  errorMessage?: string | null;
  saveLabel: string;
  onCancel?: () => void;
  onSave: (fields: Record<string, unknown>) => Promise<void> | void;
  t: (key: string) => string;
};

export function QuotationTemplateDraftTableEditor({
  draft,
  isSaving = false,
  errorMessage,
  saveLabel,
  onCancel,
  onSave,
  t,
}: Props) {
  const [activeTab, setActiveTab] = useState<"basic" | "calculation">("basic");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState<"tenant_shared" | "user_only">(
    "user_only",
  );
  const [schema, setSchema] = useState<QuotationTemplateSchema>(emptySchema);

  useEffect(() => {
    const fields = asRecord(getDraftEditableFields(draft));
    const nextSchema = asRecord(fields.schema) as QuotationTemplateSchema;
    setName(String(fields.name || nextSchema.name || ""));
    setDescription(String(fields.description || ""));
    setScope(fields.scope === "tenant_shared" ? "tenant_shared" : "user_only");
    setSchema({
      ...emptySchema(),
      ...nextSchema,
      basic_fields: Array.isArray(nextSchema.basic_fields)
        ? nextSchema.basic_fields
        : [],
      fields: Array.isArray(nextSchema.fields) ? nextSchema.fields : [],
      formulas: Array.isArray(nextSchema.formulas) ? nextSchema.formulas : [],
    });
  }, [draft]);

  const fieldTypeOptions = useMemo(
    () =>
      ["text", "number", "select", "textarea", "readonly"].map((value) => ({
        value,
        label: value,
      })),
    [],
  );

  const basicFieldTypeOptions = useMemo(
    () => [...fieldTypeOptions, { value: "date", label: "date" }],
    [fieldTypeOptions],
  );

  const amountUnitOptions = useMemo(
    () =>
      ["", "yuan", "hundred", "thousand", "ten_thousand"].map((value) => ({
        value,
        label: value || t("quotations.template.noAmountUnit"),
      })),
    [t],
  );

  const updateSchema = (patch: Partial<QuotationTemplateSchema>) =>
    setSchema((current) => ({ ...current, ...patch }));

  const updateBasicField = (
    index: number,
    patch: Partial<QuotationTemplateBasicField>,
  ) => {
    const basicFields = [...(schema.basic_fields || [])];
    basicFields[index] = { ...basicFields[index], ...patch };
    updateSchema({ basic_fields: basicFields });
  };

  const updateField = (
    index: number,
    patch: Partial<QuotationTemplateField>,
  ) => {
    const fields = [...schema.fields];
    fields[index] = { ...fields[index], ...patch };
    updateSchema({ fields });
  };

  const updateFormula = (index: number, patch: Partial<QuotationFormula>) => {
    const formulas = [...schema.formulas];
    formulas[index] = { ...formulas[index], ...patch };
    updateSchema({ formulas });
  };

  return (
    <div className="ai-template-draft-editor">
      <div className="ai-template-draft-editor__meta">
        <UiInput
          value={name}
          onValueChange={setName}
          label={t("quotations.template.name")}
        />
        <UiSelect
          value={scope}
          onChange={(value) =>
            setScope(value === "tenant_shared" ? "tenant_shared" : "user_only")
          }
          ariaLabel={t("quotations.template.scope")}
          placeholder={t("quotations.template.scope")}
          options={[
            { value: "user_only", label: t("quotations.template.private") },
            { value: "tenant_shared", label: t("quotations.template.shared") },
          ]}
        />
        <UiInput
          value={schema.total_field_id}
          onValueChange={(value) => updateSchema({ total_field_id: value })}
          label={t("quotations.template.totalField")}
        />
        <UiTextarea
          value={description}
          onValueChange={setDescription}
          label={t("quotations.template.description")}
          minRows={1}
          maxRows={2}
        />
      </div>

      <div className="ai-template-draft-editor__tabs">
        <button
          type="button"
          className={activeTab === "basic" ? "is-active" : undefined}
          onClick={() => setActiveTab("basic")}
        >
          {t("quotations.template.basicFields")}
        </button>
        <button
          type="button"
          className={activeTab === "calculation" ? "is-active" : undefined}
          onClick={() => setActiveTab("calculation")}
        >
          {t("quotations.workspace.calculation")}
        </button>
      </div>

      {activeTab === "basic" ? (
        <div className="ai-template-draft-editor__table">
          <div className="ai-template-draft-editor__row ai-template-draft-editor__row--head">
            <span>{t("quotations.template.fieldId")}</span>
            <span>{t("quotations.template.fieldLabel")}</span>
            <span>{t("quotations.template.fieldType")}</span>
            <span>{t("quotations.template.group")}</span>
            <span>{t("quotations.template.bindingPath")}</span>
            <span>{t("quotations.template.options")}</span>
            <span>{t("quotations.template.defaultValue")}</span>
            <span>{t("quotations.columns.actions")}</span>
          </div>
          {(schema.basic_fields || []).map((field, index) => (
            <div
              key={`${field.id}-${index}`}
              className="ai-template-draft-editor__row"
            >
              <UiInput
                value={field.id}
                onValueChange={(value) => updateBasicField(index, { id: value })}
                aria-label={t("quotations.template.fieldId")}
              />
              <UiInput
                value={field.label}
                onValueChange={(value) =>
                  updateBasicField(index, { label: value })
                }
                aria-label={t("quotations.template.fieldLabel")}
              />
              <UiSelect
                value={field.type}
                onChange={(value) =>
                  updateBasicField(index, {
                    type: value as QuotationTemplateBasicField["type"],
                  })
                }
                ariaLabel={t("quotations.template.fieldType")}
                options={basicFieldTypeOptions}
              />
              <UiInput
                value={field.group || ""}
                onValueChange={(value) =>
                  updateBasicField(index, { group: value })
                }
                aria-label={t("quotations.template.group")}
              />
              <UiInput
                value={field.binding_path || ""}
                onValueChange={(value) =>
                  updateBasicField(index, {
                    binding_path:
                      value as QuotationTemplateBasicField["binding_path"],
                  })
                }
                aria-label={t("quotations.template.bindingPath")}
              />
              <UiInput
                value={serializeOptions(field.options)}
                onValueChange={(value) =>
                  updateBasicField(index, { options: parseOptions(value) })
                }
                aria-label={t("quotations.template.options")}
              />
              <UiInput
                value={String(field.default_value ?? "")}
                onValueChange={(value) =>
                  updateBasicField(index, { default_value: value })
                }
                aria-label={t("quotations.template.defaultValue")}
              />
              <button
                type="button"
                onClick={() =>
                  updateSchema({
                    basic_fields: (schema.basic_fields || []).filter(
                      (_, itemIndex) => itemIndex !== index,
                    ),
                  })
                }
              >
                {t("common.actions.delete")}
              </button>
            </div>
          ))}
          <UiButton
            size="sm"
            radius="full"
            className="quotation-button quotation-button--row"
            onPress={() => {
              const nextIndex = (schema.basic_fields || []).length + 1;
              updateSchema({
                basic_fields: [
                  ...(schema.basic_fields || []),
                  {
                    id: `basic_${nextIndex}`,
                    label: "",
                    type: "text",
                    group: t("quotations.basicSections.product"),
                    binding_path: `custom.basic_${nextIndex}`,
                    sort_order: nextIndex * 10,
                  },
                ],
              });
            }}
          >
            {t("quotations.template.addBasicField")}
          </UiButton>
        </div>
      ) : (
        <div className="ai-template-draft-editor__stack">
          <div className="ai-template-draft-editor__table">
            <div className="ai-template-draft-editor__row ai-template-draft-editor__row--head">
              <span>{t("quotations.template.fieldId")}</span>
              <span>{t("quotations.template.fieldLabel")}</span>
              <span>{t("quotations.template.fieldType")}</span>
              <span>{t("quotations.template.group")}</span>
              <span>{t("quotations.template.amountUnit")}</span>
              <span>{t("quotations.template.options")}</span>
              <span>{t("quotations.template.defaultValue")}</span>
              <span>{t("quotations.columns.actions")}</span>
            </div>
            {schema.fields.map((field, index) => (
              <div
                key={`${field.id}-${index}`}
                className="ai-template-draft-editor__row"
              >
                <UiInput
                  value={field.id}
                  onValueChange={(value) => updateField(index, { id: value })}
                  aria-label={t("quotations.template.fieldId")}
                />
                <UiInput
                  value={field.label}
                  onValueChange={(value) =>
                    updateField(index, { label: value })
                  }
                  aria-label={t("quotations.template.fieldLabel")}
                />
                <UiSelect
                  value={field.type}
                  onChange={(value) =>
                    updateField(index, {
                      type: value as QuotationTemplateField["type"],
                    })
                  }
                  ariaLabel={t("quotations.template.fieldType")}
                  options={fieldTypeOptions}
                />
                <UiInput
                  value={field.group || ""}
                  onValueChange={(value) => updateField(index, { group: value })}
                  aria-label={t("quotations.template.group")}
                />
                <UiSelect
                  value={field.amount_unit || ""}
                  onChange={(value) =>
                    updateField(index, {
                      amount_unit:
                        value === "" ? undefined : (value as QuotationAmountUnit),
                    })
                  }
                  ariaLabel={t("quotations.template.amountUnit")}
                  options={amountUnitOptions}
                />
                <UiInput
                  value={serializeOptions(field.options)}
                  onValueChange={(value) =>
                    updateField(index, { options: parseOptions(value) })
                  }
                  aria-label={t("quotations.template.options")}
                />
                <UiInput
                  value={String(field.default_value ?? "")}
                  onValueChange={(value) =>
                    updateField(index, {
                      default_value:
                        field.type === "number" ? Number(value || 0) : value,
                    })
                  }
                  aria-label={t("quotations.template.defaultValue")}
                />
                <button
                  type="button"
                  onClick={() =>
                    updateSchema({
                      fields: schema.fields.filter(
                        (_, itemIndex) => itemIndex !== index,
                      ),
                    })
                  }
                >
                  {t("common.actions.delete")}
                </button>
              </div>
            ))}
            <UiButton
              size="sm"
              radius="full"
              className="quotation-button quotation-button--row"
              onPress={() => {
                const nextIndex = schema.fields.length + 1;
                updateSchema({
                  fields: [
                    ...schema.fields,
                    {
                      id: `field_${nextIndex}`,
                      label: "",
                      type: "number",
                      amount_unit: "yuan",
                      default_value: 0,
                    },
                  ],
                });
              }}
            >
              {t("quotations.template.addField")}
            </UiButton>
          </div>

          <div className="ai-template-draft-editor__table">
            <div className="ai-template-draft-editor__row ai-template-draft-editor__row--formula ai-template-draft-editor__row--head">
              <span>{t("quotations.template.formulaId")}</span>
              <span>{t("quotations.template.targetField")}</span>
              <span>{t("quotations.template.targetLabel")}</span>
              <span>{t("quotations.template.expression")}</span>
              <span>{t("quotations.columns.actions")}</span>
            </div>
            {schema.formulas.map((formula, index) => (
              <div
                key={`${formula.id}-${index}`}
                className="ai-template-draft-editor__row ai-template-draft-editor__row--formula"
              >
                <UiInput
                  value={formula.id}
                  onValueChange={(value) => updateFormula(index, { id: value })}
                  aria-label={t("quotations.template.formulaId")}
                />
                <UiInput
                  value={formula.target_field_id}
                  onValueChange={(value) =>
                    updateFormula(index, { target_field_id: value })
                  }
                  aria-label={t("quotations.template.targetField")}
                />
                <UiInput
                  value={formula.target_label || ""}
                  onValueChange={(value) =>
                    updateFormula(index, { target_label: value })
                  }
                  aria-label={t("quotations.template.targetLabel")}
                />
                <UiInput
                  value={formula.expression}
                  onValueChange={(value) =>
                    updateFormula(index, { expression: value })
                  }
                  aria-label={t("quotations.template.expression")}
                />
                <button
                  type="button"
                  onClick={() =>
                    updateSchema({
                      formulas: schema.formulas.filter(
                        (_, itemIndex) => itemIndex !== index,
                      ),
                    })
                  }
                >
                  {t("common.actions.delete")}
                </button>
              </div>
            ))}
            <UiButton
              size="sm"
              radius="full"
              className="quotation-button quotation-button--row"
              onPress={() => {
                const nextIndex = schema.formulas.length + 1;
                updateSchema({
                  formulas: [
                    ...schema.formulas,
                    {
                      id: `formula_${nextIndex}`,
                      target_field_id: "",
                      target_label: "",
                      expression: "",
                      precision: 2,
                    },
                  ],
                });
              }}
            >
              {t("quotations.template.addFormula")}
            </UiButton>
          </div>
        </div>
      )}

      {errorMessage ? (
        <p className="ai-assistant-business-draft__error">{errorMessage}</p>
      ) : null}
      <div className="ai-assistant-business-draft__actions">
        {onCancel ? (
          <button type="button" onClick={onCancel} disabled={isSaving}>
            {t("common.actions.cancel")}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() =>
            void onSave({
              name,
              description,
              scope,
              schema: {
                ...schema,
                name: schema.name || name,
                version: schema.version || 1,
                basic_fields: schema.basic_fields || [],
              },
            })
          }
          disabled={isSaving}
        >
          {saveLabel}
        </button>
      </div>
    </div>
  );
}

export default QuotationTemplateDraftTableEditor;
