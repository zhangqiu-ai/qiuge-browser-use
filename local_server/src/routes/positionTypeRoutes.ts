import { Request, Response, Router } from "express";
import config from "../../../config";
import { AuthMiddleware } from "../middleware/authMiddleware";
import { prisma } from "../lib/prisma";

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

const defaultTypes = (): Array<Omit<PositionTypeItem, "created_at" | "updated_at">> => [
  {
    id: "pt-dev",
    code: "DEV",
    name: "开发",
    category: "engineering",
    description: "研发与开发岗位",
    is_system: true,
    is_active: true,
    sort_order: 1,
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
  },
];

const serializeAttributes = (value: unknown) =>
  typeof value === "string" ? value : JSON.stringify(value || {});

export class PositionTypeRoutes {
  private router: Router;
  private authMiddleware: AuthMiddleware;

  constructor(authMiddleware: AuthMiddleware) {
    this.router = Router();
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

  private async ensureDefaultTypes() {
    await Promise.all(
      defaultTypes().map((item) =>
        prisma.positionType.upsert({
          where: { code: item.code },
          update: {
            name: item.name,
            category: item.category,
            description: item.description || null,
            is_system: item.is_system,
            is_active: item.is_active,
            sort_order: item.sort_order,
            parent_id: item.parent_id || null,
            attributes: serializeAttributes(item.attributes),
          },
          create: {
            id: item.id,
            code: item.code,
            name: item.name,
            category: item.category,
            description: item.description || null,
            is_system: item.is_system,
            is_active: item.is_active,
            sort_order: item.sort_order,
            parent_id: item.parent_id || null,
            attributes: serializeAttributes(item.attributes),
          },
        }),
      ),
    );
  }

  private async getAll(req: Request, res: Response) {
    await this.ensureDefaultTypes();
    const skip = Math.max(Number(req.query.skip || 0), 0);
    const limit = Math.min(Math.max(Number(req.query.limit || 100), 1), 200);
    const where = {
      ...(req.query.code
        ? { code: { contains: String(req.query.code) } }
        : {}),
      ...(req.query.name
        ? { name: { contains: String(req.query.name) } }
        : {}),
      ...(req.query.category ? { category: String(req.query.category) } : {}),
      ...(req.query.parent_id ? { parent_id: String(req.query.parent_id) } : {}),
      ...(req.query.is_system !== undefined
        ? { is_system: String(req.query.is_system) === "true" }
        : {}),
      ...(req.query.is_active !== undefined
        ? { is_active: String(req.query.is_active) === "true" }
        : {}),
    };
    const [data, count] = await Promise.all([
      prisma.positionType.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ sort_order: "asc" }, { created_at: "asc" }],
      }),
      prisma.positionType.count({ where }),
    ]);
    res.json({
      message: "success",
      data,
      count,
    });
  }

  private async getOne(req: Request, res: Response) {
    await this.ensureDefaultTypes();
    const item = await prisma.positionType.findUnique({
      where: { id: req.params.id },
    });
    if (!item) {
      return res.status(404).json({ error: "职务类型不存在" });
    }
    res.json(item);
  }

  private async create(req: Request, res: Response) {
    const body = req.body || {};
    const item = await prisma.positionType.create({
      data: {
      code: body.code || "CUSTOM",
      name: body.name || "未命名类型",
      category: body.category || "general",
        description: body.description || null,
      is_system: Boolean(body.is_system),
      is_active: body.is_active !== false,
      sort_order: Number(body.sort_order || 999),
        parent_id: body.parent_id || null,
        attributes: serializeAttributes(body.attributes),
      },
    });
    res.status(201).json(item);
  }

  private async update(req: Request, res: Response) {
    const current = await prisma.positionType.findUnique({
      where: { id: req.params.id },
    });
    if (!current) {
      return res.status(404).json({ error: "职务类型不存在" });
    }
    const body = req.body || {};
    const item = await prisma.positionType.update({
      where: { id: req.params.id },
      data: {
        ...(body.code !== undefined ? { code: body.code } : {}),
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.category !== undefined ? { category: body.category } : {}),
        ...(body.description !== undefined
          ? { description: body.description || null }
          : {}),
        ...(body.is_system !== undefined
          ? { is_system: Boolean(body.is_system) }
          : {}),
        ...(body.is_active !== undefined
          ? { is_active: body.is_active !== false }
          : {}),
        ...(body.sort_order !== undefined
          ? { sort_order: Number(body.sort_order) }
          : {}),
        ...(body.parent_id !== undefined
          ? { parent_id: body.parent_id || null }
          : {}),
        ...(body.attributes !== undefined
          ? { attributes: serializeAttributes(body.attributes) }
          : {}),
      },
    });
    res.json(item);
  }

  private async remove(req: Request, res: Response) {
    const current = await prisma.positionType.findUnique({
      where: { id: req.params.id },
    });
    if (!current) {
      return res.status(404).json({ error: "职务类型不存在" });
    }
    await prisma.positionType.delete({ where: { id: req.params.id } });
    res.json({ message: "删除成功" });
  }

  private async initialize(_req: Request, res: Response) {
    await prisma.positionType.deleteMany({ where: { is_system: false } });
    await this.ensureDefaultTypes();
    res.json({ message: "初始化成功" });
  }

  getRouter(): Router {
    return this.router;
  }
}
