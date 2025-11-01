import { Router, Request, Response } from "express";
import config from "../../../config";
import { MoldService } from "../services/moldService";
import { MoldCreate, MoldQuery, MoldUpdate } from "../models/mold";

const apiPaths = config.apiPaths;

export class MoldRoutes {
  private router: Router;
  private service: MoldService;

  constructor(service: MoldService) {
    this.router = Router();
    this.service = service;
    this.setupRoutes();
  }

  private setupRoutes() {
    // Enum endpoints
    this.router.get(apiPaths.mold.getStatuses, this.getStatuses.bind(this));
    this.router.get(
      apiPaths.mold.getRequirementLevels,
      this.getRequirementLevels.bind(this),
    );
    this.router.get(
      apiPaths.mold.getRunnerTypes,
      this.getRunnerTypes.bind(this),
    );
    this.router.get(apiPaths.mold.getGateTypes, this.getGateTypes.bind(this));
    this.router.get(
      apiPaths.mold.getHotRunnerTypes,
      this.getHotRunnerTypes.bind(this),
    );

    // CRUD endpoints
    this.router.get(apiPaths.mold.getMolds, this.list.bind(this));
    this.router.get(
      apiPaths.mold.getMold.replace("{id}", ":id"),
      this.getOne.bind(this),
    );
    this.router.post(apiPaths.mold.createMold, this.create.bind(this));
    this.router.put(
      apiPaths.mold.updateMold.replace("{id}", ":id"),
      this.update.bind(this),
    );
    this.router.delete(
      apiPaths.mold.deleteMold.replace("{id}", ":id"),
      this.remove.bind(this),
    );

    // Related endpoints
    this.router.get(
      apiPaths.mold.getMoldProducts.replace("{id}", ":id"),
      this.getMoldProducts.bind(this),
    );
  }

  private async getStatuses(_: Request, res: Response) {
    try {
      res.json(this.service.getStatuses());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getRequirementLevels(_: Request, res: Response) {
    try {
      res.json(this.service.getRequirementLevels());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getRunnerTypes(_: Request, res: Response) {
    try {
      res.json(this.service.getRunnerTypes());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getGateTypes(_: Request, res: Response) {
    try {
      res.json(this.service.getGateTypes());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async getHotRunnerTypes(_: Request, res: Response) {
    try {
      res.json(this.service.getHotRunnerTypes());
    } catch (e) {
      res.status(500).json({ error: "failed" });
    }
  }

  private async list(req: Request, res: Response) {
    try {
      const params: MoldQuery = {
        page: req.query.page ? parseInt(String(req.query.page)) : undefined,
        size: req.query.size ? parseInt(String(req.query.size)) : undefined,
        q: (req.query.q as string) || undefined,
        search: (req.query.search as string) || undefined,
        customer_id: (req.query.customer_id as string) || undefined,
        quotation_id: (req.query.quotation_id as string) || undefined,
        steel_id: (req.query.steel_id as string) || undefined,
        plastic_id: (req.query.plastic_id as string) || undefined,
        status: (req.query.status as string) || undefined,
        start_date: (req.query.start_date as string) || undefined,
        end_date: (req.query.end_date as string) || undefined,
        requirement_level: (req.query.requirement_level as string) || undefined,
      };
      const result = await this.service.list(params);
      res.json(result);
    } catch (e: any) {
      console.error("List molds error:", e);
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async getOne(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const data = await this.service.getById(id);
      if (!data) return res.status(404).json({ error: "not found" });
      res.json({ data });
    } catch (e: any) {
      res.status(500).json({ error: e.message || "failed" });
    }
  }

  private async create(req: Request, res: Response) {
    try {
      const body: MoldCreate = req.body;
      const data = await this.service.create(body);
      res.status(201).json(data);
    } catch (e: any) {
      console.error("Create mold error:", e);
      res.status(400).json({ error: e.message || "create failed" });
    }
  }

  private async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const body: MoldUpdate = req.body;
      const data = await this.service.update(id, body);
      res.json({ data });
    } catch (e: any) {
      console.error("Update mold error:", e);
      res.status(400).json({ error: e.message || "update failed" });
    }
  }

  private async remove(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.service.remove(id);
      res.json({ data: null });
    } catch (e: any) {
      console.error("Delete mold error:", e);
      res.status(400).json({ error: e.message || "delete failed" });
    }
  }

  private async getMoldProducts(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const result = await this.service.getMoldProducts(id);
      res.json(result);
    } catch (e: any) {
      console.error("Get mold products error:", e);
      res.status(400).json({ error: e.message || "failed" });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}
