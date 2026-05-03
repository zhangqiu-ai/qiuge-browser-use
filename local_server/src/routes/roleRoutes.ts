// 角色 API 路由模块

import { Router, Request, Response } from "express";
import { RoleService } from "../services/roleService";
import { RoleCreate, RoleUpdate } from "../models/role";
import { AuthMiddleware } from "../middleware/authMiddleware";
import config from "../../../config/index";

const apiPaths = config.apiPaths;
export class RoleRoutes {
  private router: Router;
  private roleService: RoleService;
  private authMiddleware: AuthMiddleware;

  constructor(roleService: RoleService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.roleService = roleService;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const rolesBasePath = apiPaths.role.getAll;
    const roleGetOnePath = apiPaths.role.getOne.replace("{id}", ":id");
    const roleGetByNamePath = apiPaths.role.getByName.replace(
      "{name}",
      ":name",
    );
    const roleUpdatePath = apiPaths.role.update.replace("{id}", ":id");
    const roleDeletePath = apiPaths.role.delete.replace("{id}", ":id");
    const roleSyncUsersPath = apiPaths.role.syncUsers.replace("{id}", ":id");
    const roleAddPermissionPath = apiPaths.role.addPermission.replace(
      "{id}",
      ":id",
    );
    const roleRemovePermissionPath = apiPaths.role.removePermission.replace(
      "{id}",
      ":id",
    );
    const roleSetPermissionsPath = apiPaths.role.setPermissions.replace(
      "{id}",
      ":id",
    );

    this.router.use(rolesBasePath, this.authMiddleware.authenticateToken);
    this.router.use(
      rolesBasePath,
      this.authMiddleware.requireLicensedModule("roles_management"),
    );

    // 获取所有角色
    this.router.get(apiPaths.role.getAll, this.getAllRoles.bind(this));

    // 根据ID获取角色
    this.router.get(roleGetOnePath, this.getRoleById.bind(this));

    // 根据名称获取角色
    this.router.get(roleGetByNamePath, this.getRoleByName.bind(this));

    // 创建角色
    this.router.post(apiPaths.role.create, this.createRole.bind(this));

    // 更新角色
    this.router.put(roleUpdatePath, this.updateRole.bind(this));

    // 删除角色
    this.router.delete(roleDeletePath, this.deleteRole.bind(this));

    // 创建默认角色
    this.router.post(
      apiPaths.role.createDefault,
      this.createDefaultRoles.bind(this),
    );

    // 同步默认角色权限
    this.router.post(
      apiPaths.role.syncDefault,
      this.syncDefaultRoles.bind(this),
    );

    // 同步角色权限到用户
    this.router.post(
      roleSyncUsersPath,
      this.propagatePermissionsToUsers.bind(this),
    );

    // 添加权限到角色
    this.router.post(roleAddPermissionPath, this.addPermission.bind(this));

    // 移除角色权限
    this.router.delete(
      roleRemovePermissionPath,
      this.removePermission.bind(this),
    );

    // 设置角色权限
    this.router.put(roleSetPermissionsPath, this.setPermissions.bind(this));

    // 获取有效权限列表
    this.router.get(
      apiPaths.role.getValidPermissions,
      this.getValidPermissions.bind(this),
    );

    // 获取权限列表
    this.router.get(
      apiPaths.role.getPermissions,
      this.getPermissionsList.bind(this),
    );
  }

  // 获取所有角色
  private async getAllRoles(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = await this.roleService.getAllRoles(limit, offset);
      res.json({
        message: "success",
        data: result.data,
        count: result.count,
        pagination: {
          limit,
          offset,
          total: result.count,
        },
      });
    } catch (error) {
      console.error("获取角色列表错误:", error);
      res.status(500).json({ error: "获取角色列表失败" });
    }
  }

  // 根据ID获取角色
  private async getRoleById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const role = await this.roleService.getRoleReadById(id);

      if (!role) {
        return res.status(404).json({ error: "角色不存在" });
      }

      res.json({
        message: "success",
        data: role,
      });
    } catch (error) {
      console.error("获取角色错误:", error);
      res.status(500).json({ error: "获取角色失败" });
    }
  }

  // 根据名称获取角色
  private async getRoleByName(req: Request, res: Response) {
    try {
      const { name } = req.params;
      const role = await this.roleService.getRoleReadByName(name);

      if (!role) {
        return res.status(404).json({ error: "角色不存在" });
      }

      res.json({
        message: "success",
        data: role,
      });
    } catch (error) {
      console.error("获取角色错误:", error);
      res.status(500).json({ error: "获取角色失败" });
    }
  }

  // 创建角色
  private async createRole(req: Request, res: Response) {
    try {
      const roleData: RoleCreate = req.body;

      // 验证必填字段
      if (!roleData.name) {
        return res.status(400).json({ error: "角色名称是必填字段" });
      }

      // 验证权限列表
      if (
        roleData.permissions &&
        !(await this.roleService.validatePermissions(roleData.permissions))
      ) {
        return res.status(400).json({ error: "包含无效的权限" });
      }

      // 检查角色名称是否已存在
      const existingRole = await this.roleService.getRoleByName(roleData.name);
      if (existingRole) {
        return res.status(400).json({ error: "角色名称已存在" });
      }

      const role = await this.roleService.createRole(roleData);
      res.status(201).json({
        message: "角色创建成功",
        data: role,
      });
    } catch (error) {
      console.error("创建角色错误:", error);
      res.status(500).json({ error: "创建角色失败" });
    }
  }

  // 更新角色
  private async updateRole(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const roleData: RoleUpdate = req.body;

      // 验证权限列表
      if (
        roleData.permissions &&
        !(await this.roleService.validatePermissions(roleData.permissions))
      ) {
        return res.status(400).json({ error: "包含无效的权限" });
      }

      const role = await this.roleService.updateRole(id, roleData);
      if (!role) {
        return res.status(404).json({ error: "角色不存在" });
      }

      res.json({
        message: "角色更新成功",
        data: role,
      });
    } catch (error) {
      console.error("更新角色错误:", error);
      res.status(500).json({ error: "更新角色失败" });
    }
  }

  // 删除角色
  private async deleteRole(req: Request, res: Response) {
    try {
      const { id } = req.params;

      const success = await this.roleService.deleteRole(id);
      if (!success) {
        return res.status(404).json({ error: "角色不存在" });
      }

      res.json({
        message: "角色删除成功",
      });
    } catch (error) {
      console.error("删除角色错误:", error);
      if (
        error instanceof Error &&
        error.message.includes("仍有用户使用此角色")
      ) {
        return res.status(400).json({ error: error.message });
      }
      res.status(500).json({ error: "删除角色失败" });
    }
  }

  // 创建默认角色
  private async createDefaultRoles(_req: Request, res: Response) {
    try {
      await this.roleService.createDefaultRoles();
      res.json({
        message: "默认角色创建成功",
      });
    } catch (error) {
      console.error("创建默认角色错误:", error);
      res.status(500).json({ error: "创建默认角色失败" });
    }
  }

  // 同步默认角色权限
  private async syncDefaultRoles(req: Request, res: Response) {
    try {
      const { strict = true } = req.body;
      await this.roleService.syncDefaultRoles(strict);
      res.json({
        message: "默认角色权限同步成功",
      });
    } catch (error) {
      console.error("同步默认角色权限错误:", error);
      res.status(500).json({ error: "同步默认角色权限失败" });
    }
  }

  // 同步角色权限到用户
  private async propagatePermissionsToUsers(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await this.roleService.propagatePermissionsToUsers(id);
      res.json({
        message: "角色权限已同步到用户",
      });
    } catch (error) {
      console.error("同步角色权限到用户错误:", error);
      res.status(500).json({ error: "同步角色权限到用户失败" });
    }
  }

  // 添加权限到角色
  private async addPermission(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { permission } = req.body;

      if (!permission) {
        return res.status(400).json({ error: "权限是必填字段" });
      }

      const success = await this.roleService.addPermission(id, permission);
      if (!success) {
        return res.status(404).json({ error: "角色不存在" });
      }

      res.json({
        message: "权限添加成功",
      });
    } catch (error) {
      console.error("添加权限错误:", error);
      res.status(500).json({ error: "添加权限失败" });
    }
  }

  // 移除角色权限
  private async removePermission(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { permission } = req.body;

      if (!permission) {
        return res.status(400).json({ error: "权限是必填字段" });
      }

      const success = await this.roleService.removePermission(id, permission);
      if (!success) {
        return res.status(404).json({ error: "角色不存在" });
      }

      res.json({
        message: "权限移除成功",
      });
    } catch (error) {
      console.error("移除权限错误:", error);
      res.status(500).json({ error: "移除权限失败" });
    }
  }

  // 设置角色权限
  private async setPermissions(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { permissions } = req.body;

      if (!Array.isArray(permissions)) {
        return res.status(400).json({ error: "权限必须是数组格式" });
      }

      if (!(await this.roleService.validatePermissions(permissions))) {
        return res.status(400).json({ error: "包含无效的权限" });
      }

      const success = await this.roleService.setPermissions(id, permissions);
      if (!success) {
        return res.status(404).json({ error: "角色不存在" });
      }

      res.json({
        message: "角色权限设置成功",
      });
    } catch (error) {
      console.error("设置角色权限错误:", error);
      res.status(500).json({ error: "设置角色权限失败" });
    }
  }

  // 获取有效权限列表
  private async getValidPermissions(_req: Request, res: Response) {
    try {
      const permissions = this.roleService.getValidPermissions();
      const resolved = await permissions;
      res.json({
        message: "success",
        data: resolved,
      });
    } catch (error) {
      console.error("获取有效权限列表错误:", error);
      res.status(500).json({ error: "获取有效权限列表失败" });
    }
  }

  // 获取权限列表
  private async getPermissionsList(_req: Request, res: Response) {
    try {
      const permissions = await this.roleService.getPermissionDefinitions();
      res.json({
        message: "success",
        data: permissions,
      });
    } catch (error) {
      console.error("获取权限列表错误:", error);
      res.status(500).json({ error: "获取权限列表失败" });
    }
  }

  // 获取路由实例
  getRouter(): Router {
    return this.router;
  }
}
