import { Router, Request, Response } from "express";
import config from "../../../config";
import { MoldModificationService } from "../services/moldModificationService";
import {
  MoldModificationCreate,
  MoldModificationQuery,
  MoldModificationUpdate,
  AssigneeCreate,
  AssigneeUpdate,
} from "../models/moldModification";
import { AuthMiddleware } from "../middleware/authMiddleware";

const apiPaths = config.apiPaths;

export class MoldModificationRoutes {
  private router: Router;
  private service: MoldModificationService;
  private authMiddleware: AuthMiddleware;

  constructor(
    service: MoldModificationService,
    authMiddleware: AuthMiddleware,
  ) {
    this.router = Router();
    this.service = service;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    // All routes require authentication
    const moldModificationsBasePath = apiPaths.moldModification.getAll;
    this.router.use(
      moldModificationsBasePath,
      this.authMiddleware.authenticateToken,
    );
    this.router.use(
      moldModificationsBasePath,
      this.authMiddleware.requireLicensedModule("mold_management"),
    );

    // CRUD endpoints
    this.router.get(apiPaths.moldModification.getAll, this.list.bind(this));
    this.router.get(
      apiPaths.moldModification.getOne.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.moldModification.create, this.create.bind(this));
    this.router.put(
      apiPaths.moldModification.update.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.moldModification.delete.replace("{id}", ":id"),
      this.remove.bind(this),
    );

    // Statuses, reason types, and role types endpoints
    this.router.get(
      "/api/v1/mold-modifications/statuses",
      this.getStatuses.bind(this),
    );
    this.router.get(
      "/api/v1/mold-modifications/reason-types",
      this.getReasonTypes.bind(this),
    );
    this.router.get(
      "/api/v1/mold-modifications/role-types",
      this.getRoleTypes.bind(this),
    );

    // Assignee management endpoints
    this.router.post(
      "/api/v1/mold-modifications/:id/assignees",
      this.addAssignee.bind(this),
    );
    this.router.put(
      "/api/v1/mold-modifications/:id/assignees/:assigneeId",
      this.updateAssignee.bind(this),
    );
    this.router.delete(
      "/api/v1/mold-modifications/:id/assignees/:assigneeId",
      this.removeAssignee.bind(this),
    );
  }

  private async list(req: Request, res: Response) {
    try {
      const params: MoldModificationQuery = {
        skip: req.query.skip ? parseInt(String(req.query.skip)) : undefined,
        limit: req.query.limit ? parseInt(String(req.query.limit)) : undefined,
        keyword: (req.query.keyword as string) || undefined,
        mold_id: (req.query.mold_id as string) || undefined,
        development_id: (req.query.development_id as string) || undefined,
        reason_type: (req.query.reason_type as string) || undefined,
        status: (req.query.status as string) || undefined,
        start_date: (req.query.start_date as string) || undefined,
        end_date: (req.query.end_date as string) || undefined,
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List mold modifications error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);
      if (!data) return res.status(404).json({ error: "not found" });
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: MoldModificationCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create mold modification error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: MoldModificationUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update mold modification error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete mold modification error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      const data = await this.service.getStatuses();
      res.json(data);
    } catch (e: any) {
      console.error("Get modification statuses error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getReasonTypes(_: Request, res: Response) {
    try {
      const data = await this.service.getReasonTypes();
      res.json(data);
    } catch (e: any) {
      console.error("Get modification reason types error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getRoleTypes(_: Request, res: Response) {
    try {
      const data = await this.service.getRoleTypes();
      res.json(data);
    } catch (e: any) {
      console.error("Get modification role types error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async addAssignee(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: AssigneeCreate = req.body;
      const data = await this.service.addAssignee(id, body);
      res.json(data);
    } catch (e: any) {
      console.error("Add assignee error:", e);
      res.status(400).json({ error: e.message || "add assignee failed" });
    }
  }

  private async updateAssignee(req: Request, res: Response) {
    try {
      const { id, assigneeId } = req.params;
      const body: AssigneeUpdate = req.body;
      const data = await this.service.updateAssignee(id, assigneeId, body);
      res.json(data);
    } catch (e: any) {
      console.error("Update assignee error:", e);
      res.status(400).json({ error: e.message || "update assignee failed" });
    }
  }

  private async removeAssignee(req: Request, res: Response) {
    try {
      const { id, assigneeId } = req.params;
      const data = await this.service.removeAssignee(id, assigneeId);
      res.json(data);
    } catch (e: any) {
      console.error("Remove assignee error:", e);
      res.status(400).json({ error: e.message || "remove assignee failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
