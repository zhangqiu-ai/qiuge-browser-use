import { Request, Response, Router } from "express";
import config from "../../../config";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

type PositionApiItem = {
  id: string;
  name: string;
  type_id: string;
  department?: string;
  description?: string;
  responsibilities: string[];
  requirements: string[];
  is_active: boolean;
  notes?: string;
  attributes?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export class PositionRoutes {
  private router: Router;
  private prisma: any;
  private authMiddleware: AuthMiddleware;

  constructor(prisma: any, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.prisma = prisma;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const positionsBasePath = apiPaths.position.getAll;
    const getOnePath = apiPaths.position.getOne.replace("{id}", ":id");
    const updatePath = apiPaths.position.update.replace("{id}", ":id");
    const deletePath = apiPaths.position.delete.replace("{id}", ":id");
    this.router.use(positionsBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      positionsBasePath,
      this.authMiddleware.requireLicensedModule("positions_management"),
    );
    this.router.get(apiPaths.position.getAll, this.getAll.bind(this));
    this.router.get(getOnePath, this.getOne.bind(this));
    this.router.post(apiPaths.position.create, this.create.bind(this));
    this.router.put(updatePath, this.update.bind(this));
    this.router.delete(deletePath, this.remove.bind(this));
  }

  private toApiItem(row: any): PositionApiItem {
    return {
      id: row.id,
      name: row.name,
      type_id: row.type,
      department: row.department || undefined,
      description: undefined,
      responsibilities: [],
      requirements: [],
      is_active: row.end_date ? false : true,
      notes: undefined,
      attributes: {},
      created_at: row.created_at.toISOString(),
      updated_at: row.updated_at.toISOString(),
    };
  }

  private async getAll(req: Request, res: Response) {
    try {
      const skip = Number(req.query.skip || 0);
      const limit = Number(req.query.limit || 100);
      const [rows, count] = await Promise.all([
        this.prisma.position.findMany({
          skip,
          take: limit,
          orderBy: { created_at: "desc" },
        }),
        this.prisma.position.count(),
      ]);
      res.json({
        message: "success",
        data: rows.map((row: any) => this.toApiItem(row)),
        count,
      });
    } catch (error) {
      console.error("获取职务列表失败:", error);
      res.status(500).json({ error: "获取职务列表失败" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const row = await this.prisma.position.findUnique({
        where: { id: req.params.id },
      });
      if (!row) {
        return res.status(404).json({ error: "职务不存在" });
      }
      res.json(this.toApiItem(row));
    } catch (error) {
      console.error("获取职务详情失败:", error);
      res.status(500).json({ error: "获取职务详情失败" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body = req.body || {};
      const fallbackUser = await this.prisma.user.findFirst({
        orderBy: { created_at: "asc" },
        select: { id: true },
      });
      if (!fallbackUser) {
        return res
          .status(400)
          .json({ error: "当前无可绑定用户，无法创建职务" });
      }
      const created = await this.prisma.position.create({
        data: {
          user_id: body.user_id || fallbackUser.id,
          name: body.name || "未命名职务",
          type: body.type_id || "default",
          level: body.level || "L1",
          department: body.department || null,
          is_primary: false,
          start_date: new Date(),
          end_date: body.is_active === false ? new Date() : null,
        },
      });
      res.status(201).json(this.toApiItem(created));
    } catch (error) {
      console.error("创建职务失败:", error);
      res.status(500).json({ error: "创建职务失败" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const body = req.body || {};
      const updated = await this.prisma.position.update({
        where: { id: req.params.id },
        data: {
          name: body.name,
          type: body.type_id,
          department: body.department,
          end_date:
            body.is_active === undefined
              ? undefined
              : body.is_active
                ? null
                : new Date(),
        },
      });
      res.json(this.toApiItem(updated));
    } catch (error) {
      console.error("更新职务失败:", error);
      res.status(500).json({ error: "更新职务失败" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      await this.prisma.position.delete({
        where: { id: req.params.id },
      });
      res.json({ message: "删除成功" });
    } catch (error) {
      console.error("删除职务失败:", error);
      res.status(500).json({ error: "删除职务失败" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
