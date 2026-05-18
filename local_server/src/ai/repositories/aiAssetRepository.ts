import type { AiAssetCreate } from "../../models/ai";

export class AiAssetRepository {
  constructor(private prisma: any) {}

  async listByUser(
    userId: string,
    options: {
      assetType?: string;
      source?: "generated" | "uploaded";
      limit?: number;
    } = {},
  ) {
    const where: Record<string, any> = {
      user_id: userId,
      asset_type: options.assetType || "image",
    };

    if (options.source === "generated") {
      where.message = { is: { role: "assistant" } };
    } else if (options.source === "uploaded") {
      where.message = { is: { role: "user" } };
    }

    const take = Math.min(Math.max(options.limit || 30, 1), 100);
    const items = await this.prisma.ai_asset.findMany({
      where,
      orderBy: { created_at: "desc" },
      take,
    });

    return { data: items, count: items.length };
  }

  async create(userId: string, input: AiAssetCreate) {
    return await this.prisma.ai_asset.create({
      data: {
        conversation_id: input.conversation_id,
        message_id: input.message_id || null,
        user_id: userId,
        asset_type: input.asset_type || "image",
        mime_type: input.mime_type,
        file_name: input.file_name,
        relative_path: input.relative_path,
        prompt: input.prompt || null,
        provider_id: input.provider_id || null,
        model: input.model || null,
        metadata: input.metadata || {},
      },
    });
  }

  async getByUser(userId: string, assetId: string) {
    const asset = await this.prisma.ai_asset.findFirst({
      where: { id: assetId, user_id: userId },
    });
    if (!asset) {
      throw new Error("asset not found");
    }
    return asset;
  }

  async deleteById(assetId: string) {
    return await this.prisma.ai_asset.delete({
      where: { id: assetId },
    });
  }
}
