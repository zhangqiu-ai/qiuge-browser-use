import crypto from "crypto";

type PrismaLike = any;

export class LanWorkspaceAccessError extends Error {
  code: string;
  status: number;
  requestId?: string;

  constructor(code: string, message: string, status = 403, requestId?: string) {
    super(message);
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}

interface JoinContext {
  accountId?: string | null;
  userId?: string | null;
  email?: string | null;
  username?: string | null;
  displayName?: string | null;
  deviceKey?: string | null;
  deviceName?: string | null;
  platform?: string | null;
}

const WORKSPACE_ID_PREFIX = "lan_";
const FINGERPRINT_PREFIX = "fp_";

export class LanWorkspaceService {
  constructor(private prisma: PrismaLike) {}

  async ensureWorkspaceIdentity() {
    const existing = await this.prisma.lan_workspace_identity.findFirst();
    if (existing) return existing;

    return this.prisma.lan_workspace_identity.create({
      data: {
        workspace_instance_id:
          WORKSPACE_ID_PREFIX + crypto.randomBytes(16).toString("hex"),
        name: "默认工作台",
        fingerprint:
          FINGERPRINT_PREFIX + crypto.randomBytes(32).toString("hex"),
        join_policy: "invite_approval",
        offline_policy: "invite_approval",
      },
    });
  }

  async getPublicIdentity() {
    const identity = await this.ensureWorkspaceIdentity();
    return {
      workspaceInstanceId: identity.workspace_instance_id,
      name: identity.name,
      fingerprint: identity.fingerprint,
      joinPolicy: identity.join_policy,
      offlinePolicy: identity.offline_policy,
      invitationConfigured: Boolean(identity.invitation_code_hash),
    };
  }

  async updateSettings(input: { name?: string; offlinePolicy?: string }) {
    const identity = await this.ensureWorkspaceIdentity();
    return this.prisma.lan_workspace_identity.update({
      where: { id: identity.id },
      data: {
        name:
          typeof input.name === "string" && input.name.trim()
            ? input.name.trim()
            : identity.name,
        offline_policy:
          input.offlinePolicy === "disabled"
            ? "disabled"
            : input.offlinePolicy === "invite_approval"
              ? "invite_approval"
              : identity.offline_policy,
      },
    });
  }

  async rotateInvitation(actorUserId?: string) {
    const identity = await this.ensureWorkspaceIdentity();
    const invitationCode = crypto.randomBytes(6).toString("hex").toUpperCase();
    await this.prisma.lan_workspace_identity.update({
      where: { id: identity.id },
      data: {
        invitation_code_hash: this.hashInvitationCode(invitationCode),
        invitation_rotated_at: new Date(),
      },
    });
    await this.writeAudit({
      actorUserId,
      action: "lan_workspace.invitation.rotate",
      targetType: "workspace",
      targetId: identity.workspace_instance_id,
    });
    return { invitationCode };
  }

  async bootstrapExistingUsers() {
    await this.ensureWorkspaceIdentity();
    const users = await this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        username: true,
        nickname: true,
        is_active: true,
        is_admin: true,
        is_superuser: true,
        identity_source: true,
        account_id: true,
      },
    });

    for (const user of users) {
      const identitySource = user.identity_source || "local";
      const accountId =
        user.account_id ||
        (identitySource === "offline" ? "legacy-offline" : user.id);
      if (!accountId) continue;
      await this.prisma.lan_workspace_member.upsert({
        where: {
          identity_source_account_id: {
            identity_source: identitySource,
            account_id: accountId,
          },
        },
        update: {
          user_id: user.id,
          email: user.email,
          username: user.username || null,
          display_name: user.nickname || user.username || user.email,
          status: user.is_active ? "active" : "disabled",
        },
        create: {
          user_id: user.id,
          identity_source: identitySource,
          account_id: accountId,
          email: user.email,
          username: user.username || null,
          display_name: user.nickname || user.username || user.email,
          role_key: this.resolveBootstrappedRoleKey(
            identitySource,
            accountId,
            user.is_admin || user.is_superuser,
          ),
          status: user.is_active ? "active" : "disabled",
          approved_at: new Date(),
          last_seen_at: new Date(),
        },
      });
    }
  }

  async assertCloudAccess(
    context: JoinContext,
    joinCode?: string,
    options?: { allowStandalone?: boolean },
  ): Promise<void> {
    if (!context.accountId) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUIRED",
        "缺少平台账号标识，无法加入当前工作台",
      );
    }

    const hasJoinCode = Boolean(String(joinCode || "").trim());
    const member = await this.findMember("cloud", context.accountId);
    if (member?.status === "active") {
      if (options?.allowStandalone && !hasJoinCode) {
        await this.ensureCloudAdminRole(member, context);
      } else {
        await this.touchMember(member.id, context);
      }
      return;
    }
    if (member?.status === "disabled") {
      throw new LanWorkspaceAccessError(
        "MEMBER_DISABLED",
        "当前账号已被此工作台禁用",
      );
    }

    if (options?.allowStandalone && !hasJoinCode) {
      await this.createStandaloneCloudMember(context, { roleKey: "admin" });
      return;
    }

    if (hasJoinCode) {
      await this.createInvitedCloudMember(context, joinCode);
      return;
    }

    throw new LanWorkspaceAccessError(
      "JOIN_REQUIRED",
      "需要输入有效的工作台邀请码",
    );
  }

  async assertOfflineAccess(
    context: JoinContext,
    joinCode?: string,
    options?: { allowStandalone?: boolean },
  ): Promise<any> {
    const deviceKey = String(context.deviceKey || "").trim();
    if (!deviceKey) {
      throw new LanWorkspaceAccessError(
        "DEVICE_KEY_REQUIRED",
        "离线加入工作台需要设备标识",
        400,
      );
    }

    const identity = await this.ensureWorkspaceIdentity();
    if (identity.offline_policy === "disabled") {
      throw new LanWorkspaceAccessError(
        "OFFLINE_DISABLED",
        "当前工作台未开放离线加入",
      );
    }

    const accountId = this.getOfflineAccountId(deviceKey);
    const hasJoinCode = Boolean(String(joinCode || "").trim());
    const member = await this.findMember("offline", accountId);
    if (member?.status === "active") {
      if (options?.allowStandalone && !hasJoinCode) {
        return this.ensureOfflineAdminRole(member, { ...context, accountId });
      } else {
        await this.touchMember(member.id, { ...context, accountId });
      }
      return member;
    }
    if (member?.status === "disabled") {
      throw new LanWorkspaceAccessError(
        "MEMBER_DISABLED",
        "当前离线设备已被此工作台禁用",
      );
    }

    const offlineContext = {
      ...context,
      accountId,
      email: `offline+${this.normalizeDeviceKey(deviceKey)}@qiuge.local`,
      username: `offline-${this.normalizeDeviceKey(deviceKey).slice(0, 12)}`,
      displayName: context.displayName || context.deviceName || "离线用户",
    };

    if (options?.allowStandalone && !hasJoinCode) {
      return this.createStandaloneOfflineMember(offlineContext, {
        roleKey: "admin",
      });
    }

    if (hasJoinCode) {
      return this.createInvitedOfflineMember(offlineContext, joinCode);
    }

    await this.ensureJoinRequest("offline", offlineContext, joinCode);
  }

  async bindCloudUserToMember(user: any, context: JoinContext) {
    if (!context.accountId) return;
    const member = await this.findMember("cloud", context.accountId);
    if (!member) return;
    await this.prisma.lan_workspace_member.update({
      where: { id: member.id },
      data: {
        user_id: user.id,
        email: user.email,
        username: user.username || context.username || null,
        display_name: user.nickname || context.displayName || null,
        last_seen_at: new Date(),
      },
    });
  }

  async getMember(identitySource: string, accountId: string) {
    return this.findMember(identitySource, accountId);
  }

  async bindOfflineUserToMember(user: any, context: JoinContext) {
    const deviceKey = String(context.deviceKey || "").trim();
    if (!deviceKey) return;
    const accountId = this.getOfflineAccountId(deviceKey);
    const member = await this.findMember("offline", accountId);
    if (!member) return;
    await this.prisma.lan_workspace_member.update({
      where: { id: member.id },
      data: {
        user_id: user.id,
        email: user.email,
        username: user.username || context.username || null,
        display_name: user.nickname || context.displayName || null,
        last_seen_at: new Date(),
      },
    });
    await this.upsertDevice(member.id, user.id, context);
  }

  async listMembers() {
    return this.prisma.lan_workspace_member.findMany({
      orderBy: [{ status: "asc" }, { updated_at: "desc" }],
      include: { devices: true },
    });
  }

  async listJoinRequests() {
    return this.prisma.lan_workspace_join_request.findMany({
      where: { status: "pending" },
      orderBy: { requested_at: "desc" },
    });
  }

  async approveJoinRequest(id: string, actorUserId?: string) {
    const request = await this.prisma.lan_workspace_join_request.findUnique({
      where: { id },
    });
    if (!request) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUEST_NOT_FOUND",
        "加入申请不存在",
        404,
      );
    }

    const accountId =
      request.account_id ||
      (request.identity_source === "offline" && request.device_key
        ? this.getOfflineAccountId(request.device_key)
        : null);
    if (!accountId) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUEST_INVALID",
        "加入申请缺少成员标识",
        400,
      );
    }

    const member = await this.prisma.lan_workspace_member.upsert({
      where: {
        identity_source_account_id: {
          identity_source: request.identity_source,
          account_id: accountId,
        },
      },
      update: {
        status: "active",
        email: request.email,
        username: request.username,
        display_name: request.display_name,
        role_key: "member",
        approved_by: actorUserId || null,
        approved_at: new Date(),
      },
      create: {
        identity_source: request.identity_source,
        account_id: accountId,
        user_id: request.user_id,
        email: request.email,
        username: request.username,
        display_name: request.display_name,
        role_key: "member",
        status: "active",
        approved_by: actorUserId || null,
        approved_at: new Date(),
      },
    });

    if (request.device_key) {
      await this.upsertDevice(member.id, request.user_id, {
        deviceKey: request.device_key,
        deviceName: request.device_name,
        platform: request.platform,
      });
    }

    await this.prisma.lan_workspace_join_request.update({
      where: { id },
      data: {
        status: "approved",
        decided_at: new Date(),
        decided_by: actorUserId || null,
      },
    });
    await this.writeAudit({
      actorUserId,
      action: "lan_workspace.join.approve",
      targetType: "join_request",
      targetId: id,
      metadata: { memberId: member.id },
    });
    return member;
  }

  async rejectJoinRequest(id: string, actorUserId?: string, note?: string) {
    const request = await this.prisma.lan_workspace_join_request.findUnique({
      where: { id },
    });
    if (!request) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUEST_NOT_FOUND",
        "加入申请不存在",
        404,
      );
    }
    await this.prisma.lan_workspace_join_request.update({
      where: { id },
      data: {
        status: "rejected",
        decided_at: new Date(),
        decided_by: actorUserId || null,
        decision_note: note || null,
      },
    });
    await this.writeAudit({
      actorUserId,
      action: "lan_workspace.join.reject",
      targetType: "join_request",
      targetId: id,
    });
  }

  async updateMember(
    id: string,
    input: { status?: string; roleKey?: string },
    actorUserId?: string,
  ) {
    const data: Record<string, string> = {};
    if (input.status === "active" || input.status === "disabled") {
      data.status = input.status;
    }
    if (["owner", "admin", "member"].includes(String(input.roleKey))) {
      data.role_key = String(input.roleKey);
    }
    const member = await this.prisma.lan_workspace_member.update({
      where: { id },
      data,
    });
    await this.writeAudit({
      actorUserId,
      action: "lan_workspace.member.update",
      targetType: "member",
      targetId: id,
      metadata: data,
    });
    return member;
  }

  getOfflineAccountId(deviceKey: string): string {
    return `offline:${this.normalizeDeviceKey(deviceKey)}`;
  }

  normalizeDeviceKey(deviceKey: string): string {
    return String(deviceKey || "")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64);
  }

  private async ensureJoinRequest(
    identitySource: "cloud" | "offline",
    context: JoinContext,
    joinCode?: string,
  ): Promise<never> {
    const invitationOk = await this.verifyInvitationCode(joinCode);
    if (!invitationOk) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUIRED",
        "需要输入有效的工作台邀请码并等待管理员审批",
      );
    }

    const existing = await this.prisma.lan_workspace_join_request.findFirst({
      where: {
        identity_source: identitySource,
        status: "pending",
        OR: [
          context.accountId ? { account_id: context.accountId } : undefined,
          context.deviceKey ? { device_key: context.deviceKey } : undefined,
        ].filter(Boolean),
      },
    });
    if (existing) {
      throw new LanWorkspaceAccessError(
        "JOIN_PENDING",
        "加入申请已提交，等待管理员审批",
        403,
        existing.id,
      );
    }

    const request = await this.prisma.lan_workspace_join_request.create({
      data: {
        identity_source: identitySource,
        account_id: context.accountId || null,
        user_id: context.userId || null,
        email: context.email || null,
        username: context.username || null,
        display_name: context.displayName || null,
        device_key: context.deviceKey || null,
        device_name: context.deviceName || null,
        platform: context.platform || null,
        status: "pending",
      },
    });
    await this.writeAudit({
      action: "lan_workspace.join.request",
      targetType: "join_request",
      targetId: request.id,
      metadata: {
        identitySource,
        accountId: context.accountId,
        email: context.email,
        deviceKey: context.deviceKey,
      },
    });
    throw new LanWorkspaceAccessError(
      "JOIN_PENDING",
      "加入申请已提交，等待管理员审批",
      403,
      request.id,
    );
  }

  private async findMember(identitySource: string, accountId: string) {
    return this.prisma.lan_workspace_member.findUnique({
      where: {
        identity_source_account_id: {
          identity_source: identitySource,
          account_id: accountId,
        },
      },
    });
  }

  private async touchMember(memberId: string, context: JoinContext) {
    await this.prisma.lan_workspace_member.update({
      where: { id: memberId },
      data: { last_seen_at: new Date() },
    });
    if (context.deviceKey) {
      await this.upsertDevice(memberId, context.userId, context);
    }
  }

  private resolveBootstrappedRoleKey(
    identitySource: string,
    accountId: string,
    isPrivileged: boolean,
  ) {
    if (identitySource === "offline" && accountId === "legacy-offline") {
      return "member";
    }
    return isPrivileged ? "admin" : "member";
  }

  private async createStandaloneOfflineMember(
    context: JoinContext,
    options?: { roleKey?: "admin" | "member" },
  ) {
    if (!context.accountId) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUEST_INVALID",
        "离线成员缺少设备身份",
        400,
      );
    }

    const now = new Date();
    const roleKey = options?.roleKey || "member";
    const member = await this.prisma.lan_workspace_member.upsert({
      where: {
        identity_source_account_id: {
          identity_source: "offline",
          account_id: context.accountId,
        },
      },
      update: {
        email: context.email || null,
        username: context.username || null,
        display_name: context.displayName || context.deviceName || "离线用户",
        role_key: roleKey,
        status: "active",
        last_seen_at: now,
      },
      create: {
        identity_source: "offline",
        account_id: context.accountId,
        email: context.email || null,
        username: context.username || null,
        display_name: context.displayName || context.deviceName || "离线用户",
        role_key: roleKey,
        status: "active",
        approved_at: now,
        last_seen_at: now,
      },
    });

    await this.upsertDevice(member.id, context.userId, context);
    await this.writeAudit({
      action: "lan_workspace.offline.standalone",
      targetType: "member",
      targetId: member.id,
      metadata: {
        accountId: context.accountId,
        deviceKey: context.deviceKey,
        roleKey,
      },
    });
    return member;
  }

  private async createInvitedOfflineMember(
    context: JoinContext,
    joinCode?: string,
  ) {
    const invitationOk = await this.verifyInvitationCode(joinCode);
    if (!invitationOk) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUIRED",
        "需要输入有效的工作台邀请码",
      );
    }
    if (!context.accountId) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUEST_INVALID",
        "离线成员缺少设备身份",
        400,
      );
    }

    const now = new Date();
    const member = await this.prisma.lan_workspace_member.upsert({
      where: {
        identity_source_account_id: {
          identity_source: "offline",
          account_id: context.accountId,
        },
      },
      update: {
        email: context.email || null,
        username: context.username || null,
        display_name: context.displayName || context.deviceName || "离线用户",
        role_key: "member",
        status: "active",
        approved_at: now,
        last_seen_at: now,
      },
      create: {
        identity_source: "offline",
        account_id: context.accountId,
        email: context.email || null,
        username: context.username || null,
        display_name: context.displayName || context.deviceName || "离线用户",
        role_key: "member",
        status: "active",
        approved_at: now,
        last_seen_at: now,
      },
    });

    await this.upsertDevice(member.id, context.userId, context);
    await this.prisma.lan_workspace_join_request.updateMany({
      where: {
        identity_source: "offline",
        status: "pending",
        OR: [
          { account_id: context.accountId },
          context.deviceKey ? { device_key: context.deviceKey } : undefined,
        ].filter(Boolean),
      },
      data: {
        status: "approved",
        decided_at: now,
      },
    });
    await this.writeAudit({
      action: "lan_workspace.offline.invite_join",
      targetType: "member",
      targetId: member.id,
      metadata: {
        accountId: context.accountId,
        deviceKey: context.deviceKey,
      },
    });
    return member;
  }

  private async ensureOfflineAdminRole(member: any, context: JoinContext) {
    if (member.role_key === "owner" || member.role_key === "admin") {
      await this.touchMember(member.id, context);
      return member;
    }

    const updatedMember = await this.prisma.lan_workspace_member.update({
      where: { id: member.id },
      data: {
        role_key: "admin",
        status: "active",
        last_seen_at: new Date(),
      },
    });
    await this.upsertDevice(member.id, context.userId, context);
    await this.writeAudit({
      action: "lan_workspace.offline.local_admin",
      targetType: "member",
      targetId: member.id,
      metadata: {
        accountId: context.accountId,
        deviceKey: context.deviceKey,
      },
    });
    return updatedMember;
  }

  private async ensureCloudAdminRole(member: any, context: JoinContext) {
    if (member.role_key === "owner" || member.role_key === "admin") {
      await this.touchMember(member.id, context);
      return;
    }

    await this.prisma.lan_workspace_member.update({
      where: { id: member.id },
      data: {
        role_key: "admin",
        status: "active",
        last_seen_at: new Date(),
      },
    });
    await this.upsertDevice(member.id, context.userId, context);
    await this.writeAudit({
      action: "lan_workspace.cloud.local_admin",
      targetType: "member",
      targetId: member.id,
      metadata: {
        accountId: context.accountId,
        email: context.email,
        deviceKey: context.deviceKey,
      },
    });
  }

  private async createInvitedCloudMember(
    context: JoinContext,
    joinCode?: string,
  ) {
    const invitationOk = await this.verifyInvitationCode(joinCode);
    if (!invitationOk) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUIRED",
        "需要输入有效的工作台邀请码",
      );
    }
    if (!context.accountId) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUEST_INVALID",
        "在线成员缺少账号身份",
        400,
      );
    }

    const now = new Date();
    const member = await this.prisma.lan_workspace_member.upsert({
      where: {
        identity_source_account_id: {
          identity_source: "cloud",
          account_id: context.accountId,
        },
      },
      update: {
        email: context.email || null,
        username: context.username || null,
        display_name:
          context.displayName ||
          context.username ||
          context.email ||
          "在线用户",
        role_key: "member",
        status: "active",
        approved_at: now,
        last_seen_at: now,
      },
      create: {
        identity_source: "cloud",
        account_id: context.accountId,
        email: context.email || null,
        username: context.username || null,
        display_name:
          context.displayName ||
          context.username ||
          context.email ||
          "在线用户",
        role_key: "member",
        status: "active",
        approved_at: now,
        last_seen_at: now,
      },
    });

    if (context.deviceKey) {
      await this.upsertDevice(member.id, context.userId, context);
    }

    await this.prisma.lan_workspace_join_request.updateMany({
      where: {
        identity_source: "cloud",
        status: "pending",
        OR: [
          { account_id: context.accountId },
          context.deviceKey ? { device_key: context.deviceKey } : undefined,
        ].filter(Boolean),
      },
      data: {
        status: "approved",
        decided_at: now,
      },
    });
    await this.writeAudit({
      action: "lan_workspace.cloud.invite_join",
      targetType: "member",
      targetId: member.id,
      metadata: {
        accountId: context.accountId,
        email: context.email,
        deviceKey: context.deviceKey,
      },
    });
    return member;
  }

  private async createStandaloneCloudMember(
    context: JoinContext,
    options?: { roleKey?: "admin" | "member" },
  ) {
    if (!context.accountId) {
      throw new LanWorkspaceAccessError(
        "JOIN_REQUEST_INVALID",
        "在线成员缺少账号身份",
        400,
      );
    }

    const now = new Date();
    const roleKey = options?.roleKey || "member";
    const member = await this.prisma.lan_workspace_member.upsert({
      where: {
        identity_source_account_id: {
          identity_source: "cloud",
          account_id: context.accountId,
        },
      },
      update: {
        email: context.email || null,
        username: context.username || null,
        display_name:
          context.displayName ||
          context.username ||
          context.email ||
          "在线用户",
        role_key: roleKey,
        status: "active",
        last_seen_at: now,
      },
      create: {
        identity_source: "cloud",
        account_id: context.accountId,
        email: context.email || null,
        username: context.username || null,
        display_name:
          context.displayName ||
          context.username ||
          context.email ||
          "在线用户",
        role_key: roleKey,
        status: "active",
        approved_at: now,
        last_seen_at: now,
      },
    });

    await this.upsertDevice(member.id, context.userId, context);
    await this.writeAudit({
      action: "lan_workspace.cloud.standalone",
      targetType: "member",
      targetId: member.id,
      metadata: {
        accountId: context.accountId,
        email: context.email,
        deviceKey: context.deviceKey,
        roleKey,
      },
    });
    return member;
  }

  private async upsertDevice(
    memberId: string,
    userId: string | null | undefined,
    context: JoinContext,
  ) {
    const deviceKey = String(context.deviceKey || "").trim();
    if (!deviceKey) return;
    await this.prisma.lan_workspace_member_device.upsert({
      where: { device_key: deviceKey },
      update: {
        member_id: memberId,
        user_id: userId || null,
        device_name: context.deviceName || null,
        platform: context.platform || null,
        last_seen_at: new Date(),
      },
      create: {
        member_id: memberId,
        user_id: userId || null,
        device_key: deviceKey,
        device_name: context.deviceName || null,
        platform: context.platform || null,
        trusted_at: new Date(),
      },
    });
  }

  private async verifyInvitationCode(joinCode?: string): Promise<boolean> {
    const code = String(joinCode || "").trim();
    if (!code) return false;
    const identity = await this.ensureWorkspaceIdentity();
    if (!identity.invitation_code_hash) return false;
    return identity.invitation_code_hash === this.hashInvitationCode(code);
  }

  private hashInvitationCode(code: string): string {
    return crypto
      .createHash("sha256")
      .update(`qiuge-lan-workspace:${code.trim().toUpperCase()}`)
      .digest("hex");
  }

  private async writeAudit(input: {
    actorUserId?: string | null;
    action: string;
    targetType?: string | null;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
  }) {
    await this.prisma.lan_workspace_audit_log.create({
      data: {
        actor_user_id: input.actorUserId || null,
        action: input.action,
        target_type: input.targetType || null,
        target_id: input.targetId || null,
        metadata: JSON.stringify(input.metadata || {}),
      },
    });
  }
}
