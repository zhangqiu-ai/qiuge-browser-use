import type { ProductStyle } from "../../api/slice/product-style/types";
import type { Mold } from "../../api/slice/mold/types";
import type { Product } from "../../api/slice/product/types";
import type { Quotation } from "../../api/slice/quotation/types";

export type BusinessWorkspaceEntity = "style" | "mold" | "product" | "quotation";

export type BusinessWorkspaceMode = "create" | "view" | "edit";

export type BusinessWorkspaceRelationIntent =
  | "refreshCandidates"
  | "selectCreatedMold"
  | "addCreatedProductToStyle";

export type BusinessWorkspaceRecord =
  | ProductStyle
  | Mold
  | Product
  | Quotation
  | null;

export interface BusinessWorkspaceTaskRequest {
  entity: BusinessWorkspaceEntity;
  mode: BusinessWorkspaceMode;
  entityId?: string;
  sourceTabId?: string;
  relationIntent?: BusinessWorkspaceRelationIntent;
  initialValues?: Record<string, unknown>;
  title?: string;
  subtitle?: string;
}

export interface BusinessWorkspaceTab extends BusinessWorkspaceTaskRequest {
  id: string;
  dirty: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface BusinessWorkspaceCompletion {
  seq: number;
  tabId: string;
  entity: BusinessWorkspaceEntity;
  modeBeforeSave: BusinessWorkspaceMode;
  entityId: string;
  record: BusinessWorkspaceRecord;
  sourceTabId?: string;
  relationIntent?: BusinessWorkspaceRelationIntent;
}
