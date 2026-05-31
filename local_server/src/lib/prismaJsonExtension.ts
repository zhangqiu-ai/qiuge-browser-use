import { Prisma } from "@prisma/client";

// List of fields that are defined as String in schema but should be treated as JSON at runtime
const jsonFields: Record<string, string[]> = {
  "user": [
    "permissions"
  ],
  "workspace_membership_cache": [
    "permissions",
    "subscription",
    "offline_payload"
  ],
  "lan_workspace_audit_log": [
    "metadata"
  ],
  "role": [
    "permissions"
  ],
  "module_definition": [
    "route_keys",
    "permission_codes"
  ],
  "invitation_activation": [
    "granted_modules"
  ],
  "positiontype": [
    "attributes"
  ],
  "job_task": [
    "images"
  ],
  "job_task_log": [
    "images"
  ],
  "job_task_card_board": [
    "board_state"
  ],
  "task_template": [
    "template_data"
  ],
  "mold": [
    "design_files",
    "attributes",
    "images"
  ],
  "steel": [
    "attributes"
  ],
  "plastic": [
    "attributes"
  ],
  "supplier": [
    "attributes"
  ],
  "product": [
    "images",
    "specifications",
    "technical_parameters",
    "packaging_info",
    "design_files",
    "attributes"
  ],
  "project": [
    "product_ids",
    "mold_ids",
    "attributes"
  ],
  "mold_development": [
    "issues",
    "attachments",
    "attributes"
  ],
  "mold_modification": [
    "modification_details",
    "verification_result",
    "attachments",
    "attributes"
  ],
  "mold_development_history": [
    "details"
  ],
  "mold_modification_history": [
    "details"
  ],
  "customer": [
    "attributes"
  ],
  "quotation": [
    "items",
    "attributes"
  ],
  "quotation_history": [
    "details"
  ],
  "quotation_export": [
    "snapshot"
  ],
  "product_assembly": [
    "attributes"
  ],
  "product_style": [
    "images",
    "attributes"
  ],
  "product_style_item": [
    "versions"
  ],
  "user_setting": [
    "setting_value"
  ],
  "ai_conversation": [
    "metadata"
  ],
  "ai_message": [
    "metadata"
  ],
  "ai_asset": [
    "metadata"
  ],
  "ai_usage": [
    "metadata"
  ],
  "ai_tool_call": [
    "input",
    "output",
    "metadata"
  ],
  "ai_skill_run": [
    "input",
    "output",
    "metadata"
  ],
  "ai_mcp_server": [
    "config",
    "metadata"
  ],
  "ai_agent_run": [
    "budget",
    "input",
    "output",
    "plan",
    "metadata"
  ],
  "ai_agent_step": [
    "input",
    "output",
    "metadata"
  ],
  "ai_agent_approval": [
    "metadata"
  ],
  "ai_business_edit_draft": [
    "required_permissions",
    "input",
    "normalized_payload",
    "field_diff",
    "validation_result",
    "base_snapshot",
    "apply_result",
    "metadata"
  ],
  "ai_business_edit_change": [
    "metadata"
  ],
  "ai_business_edit_apply_log": [
    "metadata"
  ],
  "ai_agent_workflow": [
    "trigger_config",
    "input_template",
    "tool_scope",
    "execution_budget",
    "approval_policy",
    "notification_policy",
    "metadata"
  ],
  "ai_agent_workflow_run": [
    "trigger_payload",
    "metadata"
  ],
  "ai_memory_entry": [
    "structured_value",
    "tags",
    "metadata"
  ],
  "translation_record": [
    "metadata"
  ],
  "translation_cache": [
    "metadata"
  ],
  "chat_message": [
    "read_by"
  ],
  "recurring_task": [
    "recurrence_days",
    "reminder_user_ids"
  ],
  "mold_version": [
    "changed_fields",
    "snapshot_data",
    "images"
  ],
  "product_version": [
    "changed_fields",
    "snapshot_data",
    "images"
  ]
};

// Helper to safe parse JSON
const safeParse = (val: any) => {
  if (val === null || val === undefined) return val;
  if (typeof val !== "string") return val;
  try {
    return JSON.parse(val);
  } catch {
    return val; // Return original string if parse fails (fallback)
  }
};

// Helper to safe stringify JSON
const safeStringify = (val: any) => {
  if (val === null || val === undefined) return val;
  if (typeof val === "string") return val; // Already string
  return JSON.stringify(val);
};

export const jsonExtension = Prisma.defineExtension((client) => {
  return client.$extends({
    name: "json-extension",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const fields = jsonFields[model?.toLowerCase() || ""];
          if (!fields || fields.length === 0) {
            return query(args);
          }

          // Helper to process input data (create, update)
          const processInput = (data: any) => {
            if (!data) return;
            for (const field of fields) {
              if (data[field] !== undefined) {
                data[field] = safeStringify(data[field]);
              }
            }
          };

          // Handle 'data' in create/update/upsert
          if ((args as any).data) {
            if (Array.isArray((args as any).data)) {
              (args as any).data.forEach(processInput); // createMany
            } else {
              processInput((args as any).data);
            }
          }

          // Handle 'create'/'update' in upsert
          if (operation === "upsert") {
            if (args.create) processInput(args.create);
            if (args.update) processInput(args.update);
          }

          return query(args);
        },
      },
    },
    // Result extension to automatically parse JSON strings back to objects
    result: {
      user: {
        permissions: {
          needs: { permissions: true },
          compute(user) {
            return safeParse(user.permissions);
          },
        },
      },
      role: {
        permissions: {
          needs: { permissions: true },
          compute(role) {
            return safeParse(role.permissions);
          },
        },
      },
      module_definition: {
        route_keys: {
          needs: { route_keys: true },
          compute(moduleDefinition) {
            return safeParse(moduleDefinition.route_keys);
          },
        },
        permission_codes: {
          needs: { permission_codes: true },
          compute(moduleDefinition) {
            return safeParse(moduleDefinition.permission_codes);
          },
        },
      },
      invitation_activation: {
        granted_modules: {
          needs: { granted_modules: true },
          compute(activation) {
            return safeParse(activation.granted_modules);
          },
        },
      },
      job_task: {
        images: {
          needs: { images: true },
          compute(task) {
            return safeParse(task.images);
          },
        },
      },
      job_task_log: {
        images: {
          needs: { images: true },
          compute(log) {
            return safeParse(log.images);
          },
        },
      },
      job_task_card_board: {
        board_state: {
          needs: { board_state: true },
          compute(board) {
            return safeParse(board.board_state);
          },
        },
      },
      task_template: {
        template_data: {
          needs: { template_data: true },
          compute(t) {
            return safeParse(t.template_data);
          },
        },
      },
      mold: {
        design_files: {
          needs: { design_files: true },
          compute(m) {
            return safeParse(m.design_files);
          },
        },
        attributes: {
          needs: { attributes: true },
          compute(m) {
            return safeParse(m.attributes);
          },
        },
        images: {
          needs: { images: true },
          compute(m) {
            return safeParse(m.images);
          },
        },
      },
      steel: {
        attributes: {
          needs: { attributes: true },
          compute(s) {
            return safeParse(s.attributes);
          },
        },
      },
      plastic: {
        attributes: {
          needs: { attributes: true },
          compute(p) {
            return safeParse(p.attributes);
          },
        },
      },
      supplier: {
        attributes: {
          needs: { attributes: true },
          compute(s) {
            return safeParse(s.attributes);
          },
        },
      },
      product: {
        images: {
          needs: { images: true },
          compute(p) {
            return safeParse(p.images);
          },
        },
        specifications: {
          needs: { specifications: true },
          compute(p) {
            return safeParse(p.specifications);
          },
        },
        technical_parameters: {
          needs: { technical_parameters: true },
          compute(p) {
            return safeParse(p.technical_parameters);
          },
        },
        packaging_info: {
          needs: { packaging_info: true },
          compute(p) {
            return safeParse(p.packaging_info);
          },
        },
        design_files: {
          needs: { design_files: true },
          compute(p) {
            return safeParse(p.design_files);
          },
        },
        attributes: {
          needs: { attributes: true },
          compute(p) {
            return safeParse(p.attributes);
          },
        },
      },
      project: {
        product_ids: {
          needs: { product_ids: true },
          compute(p) {
            return safeParse(p.product_ids);
          },
        },
        mold_ids: {
          needs: { mold_ids: true },
          compute(p) {
            return safeParse(p.mold_ids);
          },
        },
        attributes: {
          needs: { attributes: true },
          compute(p) {
            return safeParse(p.attributes);
          },
        },
      },
      mold_development: {
        issues: {
          needs: { issues: true },
          compute(m) {
            return safeParse(m.issues);
          },
        },
        attachments: {
          needs: { attachments: true },
          compute(m) {
            return safeParse(m.attachments);
          },
        },
        attributes: {
          needs: { attributes: true },
          compute(m) {
            return safeParse(m.attributes);
          },
        },
      },
      mold_modification: {
        modification_details: {
          needs: { modification_details: true },
          compute(m) {
            return safeParse(m.modification_details);
          },
        },
        verification_result: {
          needs: { verification_result: true },
          compute(m) {
            return safeParse(m.verification_result);
          },
        },
        attachments: {
          needs: { attachments: true },
          compute(m) {
            return safeParse(m.attachments);
          },
        },
        attributes: {
          needs: { attributes: true },
          compute(m) {
            return safeParse(m.attributes);
          },
        },
      },
      mold_development_history: {
        details: {
          needs: { details: true },
          compute(history) {
            return safeParse(history.details);
          },
        },
      },
      mold_modification_history: {
        details: {
          needs: { details: true },
          compute(history) {
            return safeParse(history.details);
          },
        },
      },
      customer: {
        attributes: {
          needs: { attributes: true },
          compute(c) {
            return safeParse(c.attributes);
          },
        },
      },
      quotation: {
        items: {
          needs: { items: true },
          compute(q) {
            return safeParse(q.items);
          },
        },
        attributes: {
          needs: { attributes: true },
          compute(q) {
            return safeParse(q.attributes);
          },
        },
      },
      product_assembly: {
        attributes: {
          needs: { attributes: true },
          compute(p) {
            return safeParse(p.attributes);
          },
        },
      },
      user_setting: {
        setting_value: {
          needs: { setting_value: true },
          compute(u) {
            return safeParse(u.setting_value);
          },
        },
      },
      ai_conversation: {
        metadata: {
          needs: { metadata: true },
          compute(item) {
            return safeParse(item.metadata);
          },
        },
      },
      ai_message: {
        metadata: {
          needs: { metadata: true },
          compute(item) {
            return safeParse(item.metadata);
          },
        },
      },
      ai_asset: {
        metadata: {
          needs: { metadata: true },
          compute(item) {
            return safeParse(item.metadata);
          },
        },
      },
      ai_usage: {
        metadata: {
          needs: { metadata: true },
          compute(item) {
            return safeParse(item.metadata);
          },
        },
      },
      ai_tool_call: {
        input: {
          needs: { input: true },
          compute(item) {
            return safeParse(item.input);
          },
        },
        output: {
          needs: { output: true },
          compute(item) {
            return safeParse(item.output);
          },
        },
        metadata: {
          needs: { metadata: true },
          compute(item) {
            return safeParse(item.metadata);
          },
        },
      },
      ai_skill_run: {
        input: {
          needs: { input: true },
          compute(item) {
            return safeParse(item.input);
          },
        },
        output: {
          needs: { output: true },
          compute(item) {
            return safeParse(item.output);
          },
        },
        metadata: {
          needs: { metadata: true },
          compute(item) {
            return safeParse(item.metadata);
          },
        },
      },
      ai_mcp_server: {
        config: {
          needs: { config: true },
          compute(item) {
            return safeParse(item.config);
          },
        },
        metadata: {
          needs: { metadata: true },
          compute(item) {
            return safeParse(item.metadata);
          },
        },
      },
      translation_record: {
        metadata: {
          needs: { metadata: true },
          compute(item) {
            return safeParse(item.metadata);
          },
        },
      },
      translation_cache: {
        metadata: {
          needs: { metadata: true },
          compute(item) {
            return safeParse(item.metadata);
          },
        },
      },
    },
  });
});
