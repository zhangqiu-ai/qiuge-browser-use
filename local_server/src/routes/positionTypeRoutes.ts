import { Request, Response, Router } from "express";
import { randomUUID } from "crypto";
import config from "../../../config";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

type PositionTypeItem = {
  id: string;
  code: string;
  name: string;
  category: string;
  description?: string;
  is_system: boolean;
  is_active: boolean;
  sort_order: number;
  parent_id?: string;
  attributes?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

const nowIso = () => new Date().toISOString();

const defaultTypes = (): PositionTypeItem[] => [
  {
    id: "pt-dev",
    code: "DEV",
    name: "开发",
    category: "engineering",
    description: "研发与开发岗位",
    is_system: true,
    is_active: true,
    sort_order: 1,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: "pt-mgr",
    code: "MGR",
    name: "管理",
    category: "management",
    description: "管理岗位",
    is_system: true,
    is_active: true,
    sort_order: 2,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
];

export class PositionTypeRoutes {
  private router: Router;
  private items: PositionTypeItem[];
  private authMiddleware: AuthMiddleware;

  constructor(authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.items = defaultTypes();
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const positionTypesBasePath = apiPaths.positionType.getAll;
    const getOnePath = apiPaths.positionType.getOne.replace("{id}", ":id");
    const updatePath = apiPaths.positionType.update.replace("{id}", ":id");
    const deletePath = apiPaths.positionType.delete.replace("{id}", ":id");
    this.router.use(
      positionTypesBasePath,
      this.authMiddleware.authenticateToken,
    );
    this.router.use(
      positionTypesBasePath,
      this.authMiddleware.requireLicensedModule("position_types_management"),
    );
    this.router.get(apiPaths.positionType.getAll, this.getAll.bind(this));
    this.router.get(getOnePath, this.getOne.bind(this));
    this.router.post(apiPaths.positionType.create, this.create.bind(this));
    this.router.put(updatePath, this.update.bind(this));
    this.router.delete(deletePath, this.remove.bind(this));
    this.router.post(
      `${apiPaths.positionType.getAll}/initialize`,
      this.initialize.bind(this),
    );
  }

  private async getAll(req: Request, res: Response) {
    const skip = Number(req.query.skip || 0);
    const limit = Number(req.query.limit || 100);
    const data = this.items.slice(skip, skip + limit);
    res.json({
      message: "success",
      data,
      count: this.items.length,
    });
  }

  private async getOne(req: Request, res: Response) {
    const item = this.items.find((it) => it.id === req.params.id);
    if (!item) {
      return res.status(404).json({ error: "职务类型不存在" });
    }
    res.json(item);
  }

  private async create(req: Request, res: Response) {
    const body = req.body || {};
    const item: PositionTypeItem = {
      id: randomUUID(),
      code: body.code || "CUSTOM",
      name: body.name || "未命名类型",
      category: body.category || "general",
      description: body.description || undefined,
      is_system: Boolean(body.is_system),
      is_active: body.is_active !== false,
      sort_order: Number(body.sort_order || 999),
      parent_id: body.parent_id || undefined,
      attributes: body.attributes || {},
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    this.items.push(item);
    res.status(201).json(item);
  }

  private async update(req: Request, res: Response) {
    const index = this.items.findIndex((it) => it.id === req.params.id);
    if (index < 0) {
      return res.status(404).json({ error: "职务类型不存在" });
    }
    const current = this.items[index];
    this.items[index] = {
      ...current,
      ...req.body,
      updated_at: nowIso(),
    };
    res.json(this.items[index]);
  }

  private async remove(req: Request, res: Response) {
    const index = this.items.findIndex((it) => it.id === req.params.id);
    if (index < 0) {
      return res.status(404).json({ error: "职务类型不存在" });
    }
    this.items.splice(index, 1);
    res.json({ message: "删除成功" });
  }

  private async initialize(_req: Request, res: Response) {
    this.items = defaultTypes();
    res.json({ message: "初始化成功" });
  }

  getRouter(): Router {
    return this.router;
  }
}
