import { PrismaClient } from "@prisma/client";
import {
  GateType,
  HotRunnerType,
  MoldCreate,
  MoldQuery,
  MoldRequirementLevel,
  MoldStatus,
  MoldUpdate,
  RunnerType,
} from "../models/mold";

export class MoldService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  // Enum endpoints
  getStatuses(): string[] {
    return [
      MoldStatus.PLANNING,
      MoldStatus.IN_PROGRESS,
      MoldStatus.COMPLETED,
      MoldStatus.DELIVERED,
      MoldStatus.SCRAPPED,
    ];
  }

  getRequirementLevels(): string[] {
    return [
      MoldRequirementLevel.HIGH,
      MoldRequirementLevel.MEDIUM,
      MoldRequirementLevel.LOW,
    ];
  }

  getRunnerTypes(): string[] {
    return [RunnerType.COLD_RUNNER, RunnerType.HOT_RUNNER];
  }

  getGateTypes(): string[] {
    return [
      GateType.SPRUE_GATE,
      GateType.PIN_POINT_GATE,
      GateType.SUBMARINE_GATE,
      GateType.EDGE_GATE,
      GateType.FAN_GATE,
      GateType.OTHER,
    ];
  }

  getHotRunnerTypes(): string[] {
    return [
      HotRunnerType.VALVE,
      HotRunnerType.SEQUENCE,
      HotRunnerType.PIN_POINT,
      HotRunnerType.OPEN,
      HotRunnerType.OTHER,
    ];
  }

  async list(params: MoldQuery) {
    try {
      const page = params.page ?? 1;
      const size = params.size ?? 100;
      const skip = (page - 1) * size;

      const where: any = {};

      // Search filter (mold_number or mold_name)
      const search = params.search || params.q;
      if (search) {
        where.OR = [
          { mold_number: { contains: search } },
          { mold_name: { contains: search } },
        ];
      }

      if (params.status) where.status = params.status;
      if (params.customer_id) where.customer_id = params.customer_id;
      if (params.quotation_id) where.quotation_id = params.quotation_id;
      if (params.steel_id) where.steel_id = params.steel_id;
      if (params.plastic_id) where.plastic_id = params.plastic_id;
      if (params.requirement_level)
        where.requirement_level = params.requirement_level;

      if (params.start_date) {
        where.created_at = { gte: new Date(params.start_date) };
      }
      if (params.end_date) {
        where.created_at = {
          ...where.created_at,
          lte: new Date(params.end_date),
        };
      }

      const [items, count] = await Promise.all([
        (this.prisma as any).mold.findMany({
          where,
          skip,
          take: size,
          orderBy: { created_at: "desc" },
        }),
        (this.prisma as any).mold.count({ where }),
      ]);

      return { data: items, count };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async getById(id: string) {
    try {
      return await (this.prisma as any).mold.findUnique({ where: { id } });
    } catch {
      return null;
    }
  }

  async create(data: MoldCreate) {
    const now = new Date();

    // Validate customer exists (if customer table exists)
    if (data.customer_id) {
      try {
        const customer = await (this.prisma as any).customer.findUnique({
          where: { id: data.customer_id },
        });
        if (!customer) {
          throw new Error("Customer not found");
        }
      } catch (e: any) {
        if (e.message === "Customer not found") throw e;
        // Table might not exist yet, continue
      }
    }

    // Check if mold_number already exists
    try {
      const existing = await (this.prisma as any).mold.findFirst({
        where: { mold_number: data.mold_number },
      });
      if (existing) {
        throw new Error("Mold with this number already exists");
      }
    } catch (e: any) {
      if (e.message === "Mold with this number already exists") throw e;
    }

    try {
      return await (this.prisma as any).mold.create({
        data: {
          mold_number: data.mold_number,
          mold_name: data.mold_name,
          mold_year: data.mold_year ?? new Date().getFullYear(),
          mold_type: data.mold_type || null,
          requirement_level: data.requirement_level || null,
          customer_id: data.customer_id,
          quotation_id: data.quotation_id || null,
          steel_id: data.steel_id || null,
          plastic_id: data.plastic_id || null,
          project_start_date: data.project_start_date
            ? new Date(data.project_start_date)
            : null,
          planned_delivery_date: data.planned_delivery_date
            ? new Date(data.planned_delivery_date)
            : null,
          actual_delivery_date: data.actual_delivery_date
            ? new Date(data.actual_delivery_date)
            : null,
          mold_transfer_date: data.mold_transfer_date
            ? new Date(data.mold_transfer_date)
            : null,
          cavity_number: data.cavity_number || null,
          mold_size: data.mold_size || null,
          mold_material: data.mold_material || null,
          mold_life_shots: data.mold_life_shots || null,
          runner_type: data.runner_type || null,
          gate_type: data.gate_type || null,
          gate_count: data.gate_count || null,
          hot_runner_type: data.hot_runner_type || null,
          status: data.status || MoldStatus.PLANNING,
          location: data.location || null,
          maintenance_cycle: data.maintenance_cycle || null,
          last_maintenance_date: data.last_maintenance_date
            ? new Date(data.last_maintenance_date)
            : null,
          technical_requirements: data.technical_requirements || null,
          design_files: data.design_files || [],
          estimated_cost: data.estimated_cost || null,
          actual_cost: data.actual_cost || null,
          notes: data.notes || null,
          is_active: data.is_active ?? true,
          attributes: data.attributes || {},
          image_data: data.image_data || null,
          created_at: now,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error creating mold: ${e.message}`);
    }
  }

  async update(id: string, data: MoldUpdate) {
    const now = new Date();

    // Check if mold exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("Mold not found");
    }

    // Check mold_number uniqueness if changed
    if (data.mold_number && data.mold_number !== existing.mold_number) {
      const duplicate = await (this.prisma as any).mold.findFirst({
        where: { mold_number: data.mold_number, id: { not: id } },
      });
      if (duplicate) {
        throw new Error("Mold with this number already exists");
      }
    }

    const updateData: any = {};
    if ("mold_name" in data) updateData.mold_name = data.mold_name;
    if ("mold_number" in data) updateData.mold_number = data.mold_number;
    if ("mold_year" in data) updateData.mold_year = data.mold_year;
    if ("mold_type" in data) updateData.mold_type = data.mold_type || null;
    if ("requirement_level" in data)
      updateData.requirement_level = data.requirement_level || null;
    if ("customer_id" in data) updateData.customer_id = data.customer_id;
    if ("quotation_id" in data)
      updateData.quotation_id = data.quotation_id || null;
    if ("steel_id" in data) updateData.steel_id = data.steel_id || null;
    if ("plastic_id" in data) updateData.plastic_id = data.plastic_id || null;
    if ("project_start_date" in data)
      updateData.project_start_date = data.project_start_date
        ? new Date(data.project_start_date)
        : null;
    if ("planned_delivery_date" in data)
      updateData.planned_delivery_date = data.planned_delivery_date
        ? new Date(data.planned_delivery_date)
        : null;
    if ("actual_delivery_date" in data)
      updateData.actual_delivery_date = data.actual_delivery_date
        ? new Date(data.actual_delivery_date)
        : null;
    if ("mold_transfer_date" in data)
      updateData.mold_transfer_date = data.mold_transfer_date
        ? new Date(data.mold_transfer_date)
        : null;
    if ("cavity_number" in data)
      updateData.cavity_number = data.cavity_number || null;
    if ("mold_size" in data) updateData.mold_size = data.mold_size || null;
    if ("mold_material" in data)
      updateData.mold_material = data.mold_material || null;
    if ("mold_life_shots" in data)
      updateData.mold_life_shots = data.mold_life_shots || null;
    if ("runner_type" in data)
      updateData.runner_type = data.runner_type || null;
    if ("gate_type" in data) updateData.gate_type = data.gate_type || null;
    if ("gate_count" in data) updateData.gate_count = data.gate_count || null;
    if ("hot_runner_type" in data)
      updateData.hot_runner_type = data.hot_runner_type || null;
    if ("status" in data) updateData.status = data.status;
    if ("location" in data) updateData.location = data.location || null;
    if ("maintenance_cycle" in data)
      updateData.maintenance_cycle = data.maintenance_cycle || null;
    if ("last_maintenance_date" in data)
      updateData.last_maintenance_date = data.last_maintenance_date
        ? new Date(data.last_maintenance_date)
        : null;
    if ("technical_requirements" in data)
      updateData.technical_requirements = data.technical_requirements || null;
    if ("design_files" in data)
      updateData.design_files = data.design_files || [];
    if ("estimated_cost" in data)
      updateData.estimated_cost = data.estimated_cost || null;
    if ("actual_cost" in data)
      updateData.actual_cost = data.actual_cost || null;
    if ("notes" in data) updateData.notes = data.notes || null;
    if ("is_active" in data) updateData.is_active = data.is_active ?? true;
    if ("attributes" in data) updateData.attributes = data.attributes || {};
    if ("image_data" in data) updateData.image_data = data.image_data || null;

    updateData.updated_at = now;

    try {
      return await (this.prisma as any).mold.update({
        where: { id },
        data: updateData,
      });
    } catch (e: any) {
      throw new Error(`Error updating mold: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("Mold not found");
    }

    try {
      await (this.prisma as any).mold.delete({ where: { id } });
      return { message: "Mold deleted successfully" };
    } catch (e: any) {
      throw new Error(`Error deleting mold: ${e.message}`);
    }
  }

  async getMoldProducts(moldId: string) {
    try {
      const mold = await this.getById(moldId);
      if (!mold) {
        throw new Error("Mold not found");
      }

      const products = await (this.prisma as any).product.findMany({
        where: { mold_id: moldId },
      });

      return {
        mold: {
          id: mold.id,
          mold_name: mold.mold_name,
          mold_number: mold.mold_number,
        },
        products,
        count: products.length,
      };
    } catch (e: any) {
      throw new Error(`Error getting mold products: ${e.message}`);
    }
  }
}
