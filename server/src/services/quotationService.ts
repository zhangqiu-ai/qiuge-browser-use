import { PrismaClient } from "@prisma/client";
import {
  QuotationCreate,
  QuotationQuery,
  QuotationUpdate,
  QuotationStatus,
} from "../models/quotation";

export class QuotationService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async list(params: QuotationQuery) {
    try {
      const skip = params.skip ?? 0;
      const limit = params.limit ?? 100;

      const where: any = {};

      // Apply filters
      if (params.customer_id) {
        where.customer_id = params.customer_id;
      }
      if (params.status) {
        where.status = params.status;
      }
      // Keyword search (search in title)
      if (params.keyword) {
        where.title = { contains: params.keyword };
      }
      // Date range filter
      if (params.start_date || params.end_date) {
        where.created_at = {};
        if (params.start_date) {
          where.created_at.gte = new Date(params.start_date);
        }
        if (params.end_date) {
          where.created_at.lte = new Date(params.end_date);
        }
      }

      const [items, count] = await Promise.all([
        (this.prisma as any).quotation.findMany({
          where,
          skip,
          take: limit,
          orderBy: { created_at: "desc" },
        }),
        (this.prisma as any).quotation.count({ where }),
      ]);

      return { data: items, count };
    } catch {
      return { data: [], count: 0 };
    }
  }

  async getById(id: string) {
    try {
      return await (this.prisma as any).quotation.findUnique({
        where: { id },
      });
    } catch {
      return null;
    }
  }

  async getStatuses() {
    return QuotationStatus;
  }

  async create(data: QuotationCreate) {
    const now = new Date();

    try {
      // Generate quotation_number if not provided
      let quotationNumber = data.quotation_number;
      if (!quotationNumber) {
        // Generate a simple quotation number (you may want to implement a better numbering system)
        const timestamp = now.getTime().toString().slice(-8);
        quotationNumber = `QT-${timestamp}`;
      }

      return await (this.prisma as any).quotation.create({
        data: {
          quotation_number: quotationNumber,
          title: data.title,
          status: data.status || QuotationStatus.DRAFT,
          currency: data.currency || "CNY",
          quotation_type: data.quotation_type || null,
          plastic_type: data.plastic_type || null,
          steel_type: data.steel_type || null,
          total: data.total,
          notes: data.notes || null,
          terms_and_conditions: data.terms_and_conditions || null,
          items: data.items || [],
          attributes: data.attributes || {},
          customer_id: data.customer_id,
          mold_type: data.mold_type || null,
          requirement_level: data.requirement_level || null,
          mold_life_shots: data.mold_life_shots || null,
          runner_type: data.runner_type || null,
          gate_type: data.gate_type || null,
          gate_count: data.gate_count || null,
          hot_runner_type: data.hot_runner_type || null,
          created_at: now,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error creating quotation: ${e.message}`);
    }
  }

  async update(id: string, data: QuotationUpdate) {
    const now = new Date();

    // Check if quotation exists
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("报价单不存在");
    }

    const updateData: any = {};
    if ("title" in data) updateData.title = data.title;
    if ("status" in data) updateData.status = data.status;
    if ("currency" in data) updateData.currency = data.currency;
    if ("quotation_type" in data)
      updateData.quotation_type = data.quotation_type ?? null;
    if ("plastic_type" in data)
      updateData.plastic_type = data.plastic_type ?? null;
    if ("steel_type" in data) updateData.steel_type = data.steel_type ?? null;
    if ("total" in data) updateData.total = data.total;
    if ("notes" in data) updateData.notes = data.notes ?? null;
    if ("terms_and_conditions" in data)
      updateData.terms_and_conditions = data.terms_and_conditions ?? null;
    if ("items" in data) updateData.items = data.items ?? [];
    if ("attributes" in data) updateData.attributes = data.attributes ?? {};
    if ("mold_type" in data) updateData.mold_type = data.mold_type ?? null;
    if ("requirement_level" in data)
      updateData.requirement_level = data.requirement_level ?? null;
    if ("mold_life_shots" in data)
      updateData.mold_life_shots = data.mold_life_shots ?? null;
    if ("runner_type" in data)
      updateData.runner_type = data.runner_type ?? null;
    if ("gate_type" in data) updateData.gate_type = data.gate_type ?? null;
    if ("gate_count" in data) updateData.gate_count = data.gate_count ?? null;
    if ("hot_runner_type" in data)
      updateData.hot_runner_type = data.hot_runner_type ?? null;

    updateData.updated_at = now;

    try {
      return await (this.prisma as any).quotation.update({
        where: { id },
        data: updateData,
      });
    } catch (e: any) {
      throw new Error(`Error updating quotation: ${e.message}`);
    }
  }

  async remove(id: string) {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error("报价单不存在");
    }

    // TODO: Check if quotation has associated molds, projects, or products
    // For now, we'll just delete it
    // In the future, you may want to check:
    // - If there are associated molds
    // - If there are associated projects
    // - If there are associated products

    try {
      await (this.prisma as any).quotation.delete({ where: { id } });
      return { message: "报价单删除成功" };
    } catch (e: any) {
      throw new Error(`Error deleting quotation: ${e.message}`);
    }
  }

  async approve(id: string) {
    const quotation = await this.getById(id);
    if (!quotation) {
      throw new Error("报价单不存在");
    }

    if (quotation.status !== QuotationStatus.PENDING) {
      throw new Error("只有待审核状态的报价单才能被审核通过");
    }

    const now = new Date();

    try {
      return await (this.prisma as any).quotation.update({
        where: { id },
        data: {
          status: QuotationStatus.APPROVED,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error approving quotation: ${e.message}`);
    }
  }

  async reject(id: string, reason: string) {
    const quotation = await this.getById(id);
    if (!quotation) {
      throw new Error("报价单不存在");
    }

    if (quotation.status !== QuotationStatus.PENDING) {
      throw new Error("只有待审核状态的报价单才能被拒绝");
    }

    const now = new Date();
    const rejectionNote = `拒绝原因: ${reason}`;

    try {
      return await (this.prisma as any).quotation.update({
        where: { id },
        data: {
          status: QuotationStatus.REJECTED,
          notes: quotation.notes
            ? `${quotation.notes}\n${rejectionNote}`
            : rejectionNote,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error rejecting quotation: ${e.message}`);
    }
  }

  async accept(id: string) {
    const quotation = await this.getById(id);
    if (!quotation) {
      throw new Error("报价单不存在");
    }

    if (quotation.status !== QuotationStatus.APPROVED) {
      throw new Error("只有已审核状态的报价单才能被客户接受");
    }

    const now = new Date();

    try {
      return await (this.prisma as any).quotation.update({
        where: { id },
        data: {
          status: QuotationStatus.ACCEPTED,
          updated_at: now,
        },
      });
    } catch (e: any) {
      throw new Error(`Error accepting quotation: ${e.message}`);
    }
  }
}
