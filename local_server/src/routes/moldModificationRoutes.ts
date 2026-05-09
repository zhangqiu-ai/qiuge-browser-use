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
import { getServiceErrorPayload } from "../utils/serviceError";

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
    const basePath = apiPaths.moldModification.getAll;
    this.router.use(
      basePath,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("mold_modifications"),
    );

    this.router.get(
      apiPaths.moldModification.getAll,
      this.authMiddleware.requirePermission("mold:modification:read"),
      this.list.bind(this),
    );
    this.router.get(
      apiPaths.moldModification.getStatuses,
      this.authMiddleware.requirePermission("mold:modification:read"),
      this.getStatuses.bind(this),
    );
    this.router.get(
      apiPaths.moldModification.getReasonTypes,
      this.authMiddleware.requirePermission("mold:modification:read"),
      this.getReasonTypes.bind(this),
    );
    this.router.get(
      apiPaths.moldModification.getRoleTypes,
      this.authMiddleware.requirePermission("mold:modification:read"),
      this.getRoleTypes.bind(this),
    );
    this.router.get(
      apiPaths.moldModification.getOne.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:modification:read"),
      this.getOne.bind(this),
    );
    this.router.post(
      apiPaths.moldModification.create,
      this.authMiddleware.requirePermission("mold:modification:create"),
      this.create.bind(this),
    );
    this.router.put(
      apiPaths.moldModification.update.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:modification:update"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.moldModification.delete.replace("{id}", ":id"),
      this.authMiddleware.requirePermission("mold:modification:delete"),
      this.remove.bind(this),
    );

    this.router.post(
      "/api/v1/mold-modifications/:id/assignees",
      this.authMiddleware.requirePermission("mold:modification:update"),
      this.addAssignee.bind(this),
    );
    this.router.put(
      "/api/v1/mold-modifications/:id/assignees/:assigneeId",
      this.authMiddleware.requirePermission("mold:modification:update"),
      this.updateAssignee.bind(this),
    );
    this.router.delete(
      "/api/v1/mold-modifications/:id/assignees/:assigneeId",
      this.authMiddleware.requirePermission("mold:modification:update"),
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
        priority: req.query.priority
          ? parseInt(String(req.query.priority), 10)
          : undefined,
        assigned_to_id: (req.query.assigned_to_id as string) || undefined,
        start_date: (req.query.start_date as string) || undefined,
        end_date: (req.query.end_date as string) || undefined,
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List mold modifications error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);
      if (!data) {
        res.status(404).json({ error: "记录不存在", message: "记录不存在" });
        return;
      }
      res.json(data);
    } catch (e: any) {
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: MoldModificationCreate = req.body;
      const data = await this.service.create(body, req.user?.sub);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create mold modification error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: MoldModificationUpdate = req.body;
      const data = await this.service.update(id, body, req.user?.sub);
      res.json(data);
    } catch (e: any) {
      console.error("Update mold modification error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id, req.user?.sub);
      res.status(204).send();
    } catch (e: any) {
      console.error("Delete mold modification error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      const data = await this.service.getStatuses();
      res.json(data);
    } catch (e: any) {
      console.error("Get modification statuses error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getReasonTypes(_: Request, res: Response) {
    try {
      const data = await this.service.getReasonTypes();
      res.json(data);
    } catch (e: any) {
      console.error("Get modification reason types error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async getRoleTypes(_: Request, res: Response) {
    try {
      const data = await this.service.getRoleTypes();
      res.json(data);
    } catch (e: any) {
      console.error("Get modification role types error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async addAssignee(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: AssigneeCreate = req.body;
      const data = await this.service.addAssignee(id, body, req.user?.sub);
      res.json(data);
    } catch (e: any) {
      console.error("Add assignee error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async updateAssignee(req: Request, res: Response) {
    try {
      const { id, assigneeId } = req.params;
      const body: AssigneeUpdate = req.body;
      const data = await this.service.updateAssignee(
        id,
        assigneeId,
        body,
        req.user?.sub,
      );
      res.json(data);
    } catch (e: any) {
      console.error("Update assignee error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  private async removeAssignee(req: Request, res: Response) {
    try {
      const { id, assigneeId } = req.params;
      const data = await this.service.removeAssignee(
        id,
        assigneeId,
        req.user?.sub,
      );
      res.json(data);
    } catch (e: any) {
      console.error("Remove assignee error:", e);
      const { statusCode, payload } = getServiceErrorPayload(e);
      res.status(statusCode).json(payload);
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
