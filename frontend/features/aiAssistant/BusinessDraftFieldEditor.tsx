import { useCallback, useEffect, useMemo, useState } from "react";

import { aiApi } from "../../api";
import {
  UiButton,
  UiInput,
  UiSelect,
  UiSwitch,
  UiTextarea,
} from "../../components/ui";
import type {
  AiBusinessEditActionDefinition,
  AiBusinessEditDraftSummary,
  AiBusinessEditFieldDefinition,
} from "../../types";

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

const parseLooseScalar = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric)) return numeric;
  }
  return trimmed;
};

const serializeObjectPairs = (value: unknown) => {
  const record = asRecord(value);
  return Object.entries(record)
    .map(([key, item]) => `${key}: ${String(item ?? "")}`)
    .join("\n");
};

const serializeJsonField = (value: unknown) => {
  if (Array.isArray(value)) {
    return JSON.stringify(value, null, 2);
  }
  return serializeObjectPairs(value);
};

const parseJsonField = (raw: string) => {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed);
    if (
      !parsed ||
      typeof parsed !== "object" ||
      (!Array.isArray(parsed) &&
        Object.prototype.toString.call(parsed) !== "[object Object]")
    ) {
      throw new Error("扩展属性必须是对象或数组");
    }
    return parsed as Record<string, unknown> | Record<string, unknown>[];
  }

  const next: Record<string, unknown> = {};
  const lines = trimmed.split(/\n+/);
  for (const line of lines) {
    const row = line.trim();
    if (!row) continue;
    const separatorIndex = row.search(/[:=]/);
    if (separatorIndex <= 0) {
      throw new Error("扩展属性请按每行 key: value 的格式填写");
    }
    const key = row.slice(0, separatorIndex).trim();
    const value = row.slice(separatorIndex + 1).trim();
    if (!key) {
      throw new Error("扩展属性键名不能为空");
    }
    next[key] = parseLooseScalar(value);
  }
  return next;
};

const readResolvedRelationDisplay = (
  draft: Record<string, any>,
  fieldPath: string,
) => {
  const relation = asRecord(asRecord(draft.metadata).resolvedRelations)[
    fieldPath
  ];
  return typeof relation?.displayName === "string" ? relation.displayName : "";
};

const buildVisibleFields = (
  action: AiBusinessEditActionDefinition,
  draft: AiBusinessEditDraftSummary & Record<string, any>,
) => {
  const editableFields = asRecord(getDraftEditableFields(draft));
  const issueFieldPaths = (
    Array.isArray(draft.validation_result?.issues)
      ? draft.validation_result.issues
      : Array.isArray(draft.validationResult?.issues)
        ? draft.validationResult.issues
        : []
  )
    .map((issue: Record<string, any>) =>
      typeof issue.fieldPath === "string" ? issue.fieldPath : null,
    )
    .filter((value: string | null): value is string => value !== null);

  const visible = new Set<string>([
    ...Object.keys(editableFields),
    ...issueFieldPaths,
    ...(action.operation === "create"
      ? action.fields
          .filter((field) => field.requiredForCreate)
          .map((field) => field.path)
      : []),
  ]);

  const ordered = action.fields.filter(
    (field) =>
      !field.blocked &&
      !field.readonly &&
      (visible.has(field.path) ||
        action.fieldPolicy.editableFields.includes(field.path)),
  );
  return ordered.filter((field, index) => {
    if (visible.has(field.path)) return true;
    return index < 8 && Object.keys(editableFields).length === 0;
  });
};

const buildInitialFormValues = (
  action: AiBusinessEditActionDefinition,
  draft: AiBusinessEditDraftSummary & Record<string, any>,
) => {
  const editableFields = asRecord(getDraftEditableFields(draft));
  const next: Record<string, string | boolean> = {};

  action.fields.forEach((field) => {
    if (field.blocked || field.readonly) return;
    const rawValue = editableFields[field.path];
    if (field.valueType === "boolean") {
      next[field.path] = rawValue === undefined ? false : Boolean(rawValue);
      return;
    }
    if (field.valueType === "relation") {
      next[field.path] =
        readResolvedRelationDisplay(draft, field.path) ||
        (typeof rawValue === "string" ? rawValue : "");
      return;
    }
    if (field.valueType === "json") {
      next[field.path] = serializeJsonField(rawValue);
      return;
    }
    next[field.path] =
      rawValue === null || rawValue === undefined ? "" : String(rawValue);
  });

  return next;
};

const isLongTextField = (field: AiBusinessEditFieldDefinition) =>
  field.valueType === "string" &&
  (field.maxLength !== undefined && field.maxLength > 240
    ? true
    : /notes|requirements|description|shared_info|technical_requirements/i.test(
        field.path,
      ));

type BusinessDraftFieldEditorProps = {
  draft: AiBusinessEditDraftSummary & Record<string, any>;
  isSaving?: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onSave: (fields: Record<string, unknown>) => Promise<void> | void;
  saveLabel: string;
};

export const BusinessDraftFieldEditor = ({
  draft,
  isSaving = false,
  errorMessage,
  onCancel,
  onSave,
  saveLabel,
}: BusinessDraftFieldEditorProps) => {
  const [action, setAction] = useState<AiBusinessEditActionDefinition | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [schemaError, setSchemaError] = useState("");
  const [formError, setFormError] = useState("");
  const [formValues, setFormValues] = useState<
    Record<string, string | boolean>
  >({});

  const actionId = String(draft.action_id || draft.actionId || "");

  useEffect(() => {
    let disposed = false;
    setIsLoading(true);
    setSchemaError("");
    setFormError("");

    const load = async () => {
      try {
        const schema = await aiApi.getBusinessEditSchema(actionId);
        if (disposed) return;
        setAction(schema.action);
        setFormValues(buildInitialFormValues(schema.action, draft));
      } catch (error: any) {
        if (disposed) return;
        setSchemaError(error?.message || "加载草稿字段失败");
      } finally {
        if (!disposed) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => {
      disposed = true;
    };
  }, [actionId, draft]);

  const visibleFields = useMemo(
    () => (action ? buildVisibleFields(action, draft) : []),
    [action, draft],
  );

  const setFieldValue = useCallback(
    (fieldPath: string, value: string | boolean) => {
      setFormValues((current) => ({
        ...current,
        [fieldPath]: value,
      }));
      setFormError("");
    },
    [],
  );

  const buildSubmitPayload = useCallback(async () => {
    if (!action) {
      throw new Error("草稿字段尚未加载完成");
    }

    const nextFields: Record<string, unknown> = {};
    const requiredMissing: string[] = [];
    const editableFields = asRecord(getDraftEditableFields(draft));

    for (const field of visibleFields) {
      const currentValue = formValues[field.path];
      const rawText =
        typeof currentValue === "string" ? currentValue.trim() : "";

      if (
        field.requiredForCreate &&
        action.operation === "create" &&
        rawText === "" &&
        field.valueType !== "boolean"
      ) {
        requiredMissing.push(field.label);
        continue;
      }

      if (field.valueType === "boolean") {
        nextFields[field.path] = Boolean(currentValue);
        continue;
      }

      if (field.valueType === "integer") {
        if (rawText === "") {
          nextFields[field.path] = field.nullable ? null : "";
          continue;
        }
        const numeric = Number(rawText);
        if (!Number.isFinite(numeric)) {
          throw new Error(`${field.label}必须是整数`);
        }
        nextFields[field.path] = Math.trunc(numeric);
        continue;
      }

      if (field.valueType === "number") {
        if (rawText === "") {
          nextFields[field.path] = field.nullable ? null : "";
          continue;
        }
        const numeric = Number(rawText);
        if (!Number.isFinite(numeric)) {
          throw new Error(`${field.label}必须是数字`);
        }
        nextFields[field.path] = numeric;
        continue;
      }

      if (field.valueType === "enum") {
        if (rawText === "") {
          nextFields[field.path] = field.nullable ? null : "";
          continue;
        }
        const matched = field.enumValues?.find(
          (item) => String(item.value) === rawText,
        );
        nextFields[field.path] = matched ? matched.value : rawText;
        continue;
      }

      if (field.valueType === "json") {
        nextFields[field.path] = parseJsonField(String(rawText || ""));
        continue;
      }

      if (field.valueType === "relation") {
        if (rawText === "") {
          nextFields[field.path] = field.nullable ? null : "";
          continue;
        }
        const existingId =
          typeof editableFields[field.path] === "string"
            ? String(editableFields[field.path])
            : "";
        const existingDisplay = readResolvedRelationDisplay(draft, field.path);
        if (
          existingId &&
          (rawText === existingId || rawText === existingDisplay)
        ) {
          nextFields[field.path] = existingId;
          continue;
        }

        const resolved = await aiApi.resolveBusinessEntity({
          entityType: String(field.relation?.entityType || ""),
          keyword: rawText,
          limit: 5,
        });
        const candidates = Array.isArray(resolved?.candidates)
          ? resolved.candidates
          : [];
        if (!candidates.length) {
          throw new Error(`${field.label}未找到匹配记录，请输入更准确的名称`);
        }
        if (candidates.length > 1) {
          const preview = candidates
            .slice(0, 3)
            .map((item: Record<string, any>) => item.displayName || item.id)
            .join("、");
          throw new Error(`${field.label}匹配到多个记录：${preview}`);
        }
        nextFields[field.path] = String(candidates[0].id);
        continue;
      }

      nextFields[field.path] =
        rawText === "" && field.nullable ? null : rawText;
    }

    if (requiredMissing.length) {
      throw new Error(`请先补全必填字段：${requiredMissing.join("、")}`);
    }

    return nextFields;
  }, [action, draft, formValues, visibleFields]);

  const handleSubmit = useCallback(async () => {
    setFormError("");
    try {
      const nextFields = await buildSubmitPayload();
      await onSave(nextFields);
    } catch (error: any) {
      setFormError(error?.message || "保存草稿失败");
    }
  }, [buildSubmitPayload, onSave]);

  if (isLoading) {
    return (
      <div className="ai-business-draft-form__loading">
        正在加载可编辑字段...
      </div>
    );
  }

  if (schemaError) {
    return <small>{schemaError}</small>;
  }

  return (
    <div className="ai-business-draft-form">
      <div className="ai-business-draft-form__grid">
        {visibleFields.map((field) => {
          const value = formValues[field.path];
          const relationDisplay =
            field.valueType === "relation"
              ? readResolvedRelationDisplay(draft, field.path)
              : "";
          const metaLabels = [
            field.requiredForCreate && action?.operation === "create"
              ? "必填"
              : null,
            field.highRisk ? "高风险" : null,
          ].filter(Boolean);

          return (
            <label
              key={field.path}
              className={`ai-business-draft-form__field${
                isLongTextField(field) || field.valueType === "json"
                  ? " ai-business-draft-form__field--full"
                  : ""
              }`}
            >
              <span className="ai-business-draft-form__label">
                <span>{field.label}</span>
                {metaLabels.length ? (
                  <span className="ai-business-draft-form__badges">
                    {metaLabels.map((item) => (
                      <span
                        key={`${field.path}:${item}`}
                        className="ai-business-draft-form__badge"
                      >
                        {item}
                      </span>
                    ))}
                  </span>
                ) : null}
              </span>

              {field.valueType === "enum" ? (
                <UiSelect
                  value={typeof value === "string" ? value : ""}
                  onChange={(nextValue) => setFieldValue(field.path, nextValue)}
                  options={(field.enumValues || []).map((item) => ({
                    label: item.label,
                    value: String(item.value),
                  }))}
                  placeholder={`选择${field.label}`}
                  ariaLabel={field.label}
                />
              ) : field.valueType === "boolean" ? (
                <div className="ai-business-draft-form__switch">
                  <UiSwitch
                    checked={value === true}
                    onChange={(checked) => setFieldValue(field.path, checked)}
                    isDisabled={isSaving}
                  />
                  <span>{value === true ? "已开启" : "已关闭"}</span>
                </div>
              ) : field.valueType === "json" ? (
                <UiTextarea
                  value={typeof value === "string" ? value : ""}
                  onChange={(event) =>
                    setFieldValue(field.path, event.target.value)
                  }
                  minRows={4}
                  isDisabled={isSaving}
                  placeholder="每行一个 key: value"
                />
              ) : isLongTextField(field) ? (
                <UiTextarea
                  value={typeof value === "string" ? value : ""}
                  onChange={(event) =>
                    setFieldValue(field.path, event.target.value)
                  }
                  minRows={4}
                  isDisabled={isSaving}
                />
              ) : (
                <UiInput
                  value={typeof value === "string" ? value : ""}
                  onChange={(event) =>
                    setFieldValue(field.path, event.target.value)
                  }
                  isDisabled={isSaving}
                  type={
                    field.valueType === "integer" ||
                    field.valueType === "number"
                      ? "number"
                      : "text"
                  }
                  placeholder={
                    field.valueType === "relation"
                      ? `输入${field.label}名称`
                      : undefined
                  }
                />
              )}

              {field.valueType === "relation" ? (
                <small>
                  {relationDisplay
                    ? `当前匹配：${relationDisplay}`
                    : `按名称搜索并自动匹配${field.label}`}
                </small>
              ) : field.valueType === "json" ? (
                <small>用于少量附加属性，不需要写完整 JSON。</small>
              ) : null}
            </label>
          );
        })}
      </div>

      {formError || errorMessage ? (
        <small>{formError || errorMessage}</small>
      ) : null}

      <div className="ai-assistant-business-draft__actions">
        <UiButton variant="light" onPress={onCancel} isDisabled={isSaving}>
          取消
        </UiButton>
        <UiButton
          color="primary"
          onPress={() => void handleSubmit()}
          isLoading={isSaving}
        >
          {saveLabel}
        </UiButton>
      </div>
    </div>
  );
};

export default BusinessDraftFieldEditor;
