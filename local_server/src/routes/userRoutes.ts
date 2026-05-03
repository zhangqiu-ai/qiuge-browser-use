// 用户 API 路由模块

import { Router, Request, Response } from "express";
import { UserService } from "../services/userService";
import {
  UserCreate,
  UserUpdate,
  UserUpdateMe,
  UpdatePassword,
} from "../models/user";
import { AuthMiddleware } from "../middleware/authMiddleware";
import config from "../../../config/index";
const apiPaths = config.apiPaths;

export class UserRoutes {
  private router: Router;
  private userService: UserService;
  private authMiddleware: AuthMiddleware;

  constructor(userService: UserService, authMiddleware: AuthMiddleware) {
    this.router = Router();
    this.userService = userService;
    this.authMiddleware = authMiddleware;
    this.setupRoutes();
  }

  private setupRoutes() {
    const userGetOnePath = apiPaths.user.getOne.replace("{id}", ":id");
    const userUpdatePath = apiPaths.user.update.replace("{id}", ":id");
    const userDeletePath = apiPaths.user.delete.replace("{id}", ":id");
    const userUpdateMePath = apiPaths.user.updateMe.replace("{id}", ":id");
    const userUpdatePasswordPath = apiPaths.user.updatePassword.replace(
      "{id}",
      ":id",
    );
    const userRolePath = apiPaths.user.getUserRole.replace("{id}", ":id");
    const userPositionsPath = apiPaths.user.getUserPositions.replace(
      "{id}",
      ":id",
    );
    const userPermissionsPath = apiPaths.user.getPermissions.replace(
      "{id}",
      ":id",
    );
    const userPublicGetOnePath = apiPaths.user.getPublicUser.replace(
      "{id}",
      ":id",
    );
    const userAvatarPath = apiPaths.user.getUserAvatar.replace("{id}", ":id");

    // 获取所有用户
    this.router.get(
      apiPaths.user.getAll,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("users_management"),
      this.getAllUsers.bind(this),
    );

    // 获取用户基本信息列表
    this.router.get(
      apiPaths.user.getBasic,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("users_management"),
      this.getUsersBasic.bind(this),
    );

    // 公开端点（无需认证）需要放在动态 :id 路由之前，避免被 /users/:id 吞掉
    this.router.get(
      apiPaths.user.getPublicUsers,
      this.getPublicUsers.bind(this),
    );
    this.router.get(userPublicGetOnePath, this.getPublicUser.bind(this));
    this.router.get(userAvatarPath, this.getUserAvatar.bind(this));

    // 根据ID获取用户
    this.router.get(
      userGetOnePath,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("users_management"),
      this.getUserById.bind(this),
    );

    // 创建用户
    this.router.post(
      apiPaths.user.create,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("users_management"),
      this.createUser.bind(this),
    );

    // 更新用户
    this.router.put(
      userUpdatePath,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("users_management"),
      this.updateUser.bind(this),
    );

    // 更新当前用户信息
    this.router.put(userUpdateMePath, this.updateMe.bind(this));

    // 更新密码
    this.router.put(userUpdatePasswordPath, this.updatePassword.bind(this));

    // 删除用户
    this.router.delete(
      userDeletePath,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("users_management"),
      this.deleteUser.bind(this),
    );

    // 获取用户角色
    this.router.get(
      userRolePath,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("users_management"),
      this.getUserRole.bind(this),
    );

    // 获取用户职务
    this.router.get(
      userPositionsPath,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("positions_management"),
      this.getUserPositions.bind(this),
    );
    this.router.get(
      userPermissionsPath,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("users_management"),
      this.getUserPermissions.bind(this),
    );
    this.router.put(
      userPermissionsPath,
      this.authMiddleware.authenticateToken,
      this.authMiddleware.requireLicensedModule("users_management"),
      this.setUserPermissions.bind(this),
    );
  }

  // 获取所有用户
  private async getAllUsers(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = await this.userService.getAllUsers(limit, offset);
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
      console.error("获取用户列表错误:", error);
      res.status(500).json({ error: "获取用户列表失败" });
    }
  }

  // 获取用户基本信息列表
  private async getUsersBasic(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = await this.userService.getUsersBasic(limit, offset);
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
      console.error("获取用户基本信息列表错误:", error);
      res.status(500).json({ error: "获取用户基本信息列表失败" });
    }
  }

  // 根据ID获取用户
  private async getUserById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const user = await this.userService.getUserById(id);

      if (!user) {
        return res.status(404).json({ error: "用户不存在" });
      }

      res.json({
        message: "success",
        data: user,
      });
    } catch (error) {
      console.error("获取用户错误:", error);
      res.status(500).json({ error: "获取用户失败" });
    }
  }

  // 创建用户
  private async createUser(req: Request, res: Response) {
    try {
      const userData: UserCreate = req.body;
      const needPrivilegeCheck =
        Object.prototype.hasOwnProperty.call(userData, "is_admin") ||
        Object.prototype.hasOwnProperty.call(userData, "is_superuser");
      if (needPrivilegeCheck && !req.user?.is_superuser) {
        return res.status(403).json({
          error: "权限不足",
          message: "仅超级管理员可设置 is_admin 或 is_superuser",
        });
      }

      // 验证必填字段
      if (!userData.email || !userData.password) {
        return res.status(400).json({ error: "邮箱和密码是必填字段" });
      }

      // 检查邮箱是否已存在
      const existingUser = await this.userService.getUserByEmail(
        userData.email,
      );
      if (existingUser) {
        return res.status(400).json({ error: "邮箱已存在" });
      }

      const user = await this.userService.createUser(userData);
      res.status(201).json({
        message: "用户创建成功",
        data: user,
      });
    } catch (error) {
      console.error("创建用户错误:", error);
      res.status(500).json({ error: "创建用户失败" });
    }
  }

  // 更新用户
  private async updateUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const userData: UserUpdate = req.body;
      const needPrivilegeCheck =
        Object.prototype.hasOwnProperty.call(userData, "is_admin") ||
        Object.prototype.hasOwnProperty.call(userData, "is_superuser");
      if (needPrivilegeCheck && !req.user?.is_superuser) {
        return res.status(403).json({
          error: "权限不足",
          message: "仅超级管理员可修改 is_admin 或 is_superuser",
        });
      }

      // 检查邮箱唯一性（如果要更新邮箱）
      if (userData.email) {
        const isEmailAvailable = await this.userService.isEmailAvailable(
          userData.email,
          id,
        );
        if (!isEmailAvailable) {
          return res.status(400).json({
            error: "邮箱已被其他用户使用",
            field: "email",
          });
        }
      }

      // 检查用户名唯一性（如果要更新用户名）
      if (userData.username) {
        const isUsernameAvailable = await this.userService.isUsernameAvailable(
          userData.username,
          id,
        );
        if (!isUsernameAvailable) {
          return res.status(400).json({
            error: "用户名已被其他用户使用",
            field: "username",
          });
        }
      }

      const user = await this.userService.updateUser(id, userData);
      if (!user) {
        return res.status(404).json({ error: "用户不存在" });
      }

      res.json({
        message: "用户更新成功",
        data: user,
      });
    } catch (error) {
      console.error("更新用户错误:", error);
      res.status(500).json({ error: "更新用户失败" });
    }
  }

  // 更新当前用户信息
  private async updateMe(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const userData: UserUpdateMe = req.body;

      // 检查邮箱唯一性（如果要更新邮箱）
      if (userData.email) {
        const isEmailAvailable = await this.userService.isEmailAvailable(
          userData.email,
          id,
        );
        if (!isEmailAvailable) {
          return res.status(400).json({
            error: "邮箱已被其他用户使用",
            field: "email",
          });
        }
      }

      // 检查用户名唯一性（如果要更新用户名）
      if (userData.username) {
        const isUsernameAvailable = await this.userService.isUsernameAvailable(
          userData.username,
          id,
        );
        if (!isUsernameAvailable) {
          return res.status(400).json({
            error: "用户名已被其他用户使用",
            field: "username",
          });
        }
      }

      // 只允许更新特定字段
      const allowedFields: UserUpdateMe = {
        username: userData.username,
        email: userData.email,
        is_admin: userData.is_admin,
        avatar: userData.avatar,
        nickname: userData.nickname,
        employee_id: userData.employee_id,
      };

      const user = await this.userService.updateUser(id, allowedFields);
      if (!user) {
        return res.status(404).json({ error: "用户不存在" });
      }

      res.json({
        message: "用户信息更新成功",
        data: user,
      });
    } catch (error) {
      console.error("更新用户信息错误:", error);
      res.status(500).json({ error: "更新用户信息失败" });
    }
  }

  // 更新密码
  private async updatePassword(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { current_password, new_password }: UpdatePassword = req.body;

      if (!current_password || !new_password) {
        return res.status(400).json({ error: "当前密码和新密码是必填字段" });
      }

      const success = await this.userService.updatePassword(
        id,
        current_password,
        new_password,
      );
      if (!success) {
        return res.status(400).json({ error: "当前密码错误或用户不存在" });
      }

      res.json({
        message: "密码更新成功",
      });
    } catch (error) {
      console.error("更新密码错误:", error);
      res.status(500).json({ error: "更新密码失败" });
    }
  }

  // 删除用户
  private async deleteUser(req: Request, res: Response) {
    try {
      const { id } = req.params;

      const success = await this.userService.deleteUser(id);
      if (!success) {
        return res.status(404).json({ error: "用户不存在" });
      }

      res.json({
        message: "用户删除成功",
      });
    } catch (error) {
      console.error("删除用户错误:", error);
      res.status(500).json({ error: "删除用户失败" });
    }
  }

  // 获取用户角色
  private async getUserRole(req: Request, res: Response) {
    try {
      const { id } = req.params;

      const role = await this.userService.getUserRole(id);
      if (!role) {
        return res.status(404).json({ error: "用户角色不存在" });
      }

      res.json({
        message: "success",
        data: role,
      });
    } catch (error) {
      console.error("获取用户角色错误:", error);
      res.status(500).json({ error: "获取用户角色失败" });
    }
  }

  // 获取用户职务
  private async getUserPositions(req: Request, res: Response) {
    try {
      const { id } = req.params;

      const positions = await this.userService.getUserPositions(id);

      res.json({
        message: "success",
        data: positions,
      });
    } catch (error) {
      console.error("获取用户职务错误:", error);
      res.status(500).json({ error: "获取用户职务失败" });
    }
  }

  private async getUserPermissions(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const snapshot = await this.userService.getUserPermissionSnapshot(id);
      if (!snapshot) {
        return res.status(404).json({ error: "用户不存在" });
      }
      res.json({
        message: "success",
        data: snapshot,
      });
    } catch (error) {
      console.error("获取用户权限快照错误:", error);
      res.status(500).json({ error: "获取用户权限快照失败" });
    }
  }

  private async setUserPermissions(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const overrides = Array.isArray(req.body?.overrides)
        ? req.body.overrides
        : [];
      const invalid = overrides.find(
        (item: any) =>
          !item ||
          typeof item.permission_code !== "string" ||
          (item.effect !== "allow" && item.effect !== "deny"),
      );
      if (invalid) {
        return res.status(400).json({ error: "overrides 数据格式不正确" });
      }

      await this.userService.setUserPermissionOverrides(id, overrides);
      const snapshot = await this.userService.getUserPermissionSnapshot(id);
      res.json({
        message: "用户权限覆盖设置成功",
        data: snapshot,
      });
    } catch (error) {
      console.error("设置用户权限覆盖错误:", error);
      res.status(500).json({ error: "设置用户权限覆盖失败" });
    }
  }

  // 获取公开用户列表
  private async getPublicUsers(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;

      const result = await this.userService.getPublicUsers(limit, offset);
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
      console.error("获取公开用户列表错误:", error);
      res.status(500).json({ error: "获取公开用户列表失败" });
    }
  }

  // 获取公开用户信息
  private async getPublicUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const user = await this.userService.getPublicUser(id);

      if (!user) {
        return res.status(404).json({ error: "用户不存在" });
      }

      res.json({
        message: "success",
        data: user,
      });
    } catch (error) {
      console.error("获取公开用户错误:", error);
      res.status(500).json({ error: "获取公开用户失败" });
    }
  }

  // 获取用户头像
  private async getUserAvatar(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const avatarRecord = await this.userService.getUserAvatar(id);
      const rawAvatar = avatarRecord?.avatar?.trim();

      if (!rawAvatar) {
        return res.status(404).json({ error: "用户头像不存在" });
      }

      if (rawAvatar.startsWith("http://") || rawAvatar.startsWith("https://")) {
        return res.redirect(rawAvatar);
      }

      let mimeType = "image/png";
      let base64Payload = rawAvatar;
      const dataUriMatch = rawAvatar.match(
        /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/i,
      );
      if (dataUriMatch) {
        mimeType = dataUriMatch[1];
        base64Payload = dataUriMatch[2];
      }

      const avatarBuffer = Buffer.from(base64Payload, "base64");
      if (!avatarBuffer.length) {
        return res.status(404).json({ error: "用户头像不存在" });
      }

      res.set({
        "Content-Type": mimeType,
        "Content-Length": avatarBuffer.length.toString(),
        "Cache-Control": "public, max-age=300",
      });
      res.send(avatarBuffer);
    } catch (error) {
      console.error("获取用户头像错误:", error);
      res.status(500).json({ error: "获取用户头像失败" });
    }
  }

  // 获取路由实例
  getRouter(): Router {
    return this.router;
  }
}
