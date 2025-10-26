// 用户服务模块

import { DatabaseConnection } from "../database/connection";
import {
  User,
  UserCreate,
  UserUpdate,
  UserPublic,
  UserPublicBasic,
  UsersResponse,
  UsersBasicResponse,
  Role,
  Position,
} from "../models/user";
import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcrypt";

export class UserService {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  // 创建用户
  async createUser(userData: UserCreate): Promise<UserPublic> {
    const id = uuidv4();
    const hashedPassword = await bcrypt.hash(userData.password, 10);

    const user: User = {
      id,
      email: userData.email,
      is_active: userData.is_active ?? true,
      is_superuser: userData.is_superuser ?? false,
      is_admin: userData.is_admin ?? false,
      username: userData.username,
      nickname: userData.nickname,
      wxid: userData.wxid,
      avatar: userData.avatar,
      employee_id: userData.employee_id,
      hashed_password: hashedPassword,
      role_id: undefined,
      permissions: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    await this.db.run(
      `
      INSERT INTO users (
        id, email, is_active, is_superuser, is_admin, username, nickname, 
        wxid, avatar, employee_id, hashed_password, role_id, permissions, 
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      [
        user.id,
        user.email,
        user.is_active,
        user.is_superuser,
        user.is_admin,
        user.username,
        user.nickname,
        user.wxid,
        user.avatar,
        user.employee_id,
        user.hashed_password,
        user.role_id,
        JSON.stringify(user.permissions),
        user.created_at,
        user.updated_at,
      ],
    );

    return this.getUserPublic(user);
  }

  // 根据ID获取用户
  async getUserById(id: string): Promise<User | null> {
    const user = await this.db.get("SELECT * FROM users WHERE id = ?", [id]);
    if (!user) return null;

    return {
      ...user,
      permissions: JSON.parse(user.permissions || "[]"),
    };
  }

  // 根据邮箱获取用户
  async getUserByEmail(email: string): Promise<User | null> {
    const user = await this.db.get("SELECT * FROM users WHERE email = ?", [
      email,
    ]);
    if (!user) return null;

    return {
      ...user,
      permissions: JSON.parse(user.permissions || "[]"),
    };
  }

  // 获取所有用户
  async getAllUsers(
    limit: number = 100,
    offset: number = 0,
  ): Promise<UsersResponse> {
    const users = await this.db.all(
      `
      SELECT u.*, r.name as role_name, r.description as role_description, r.permissions as role_permissions
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      ORDER BY u.created_at DESC
      LIMIT ? OFFSET ?
    `,
      [limit, offset],
    );

    const countResult = await this.db.get(
      "SELECT COUNT(*) as count FROM users",
    );
    const count = countResult.count;

    const userPublics: UserPublic[] = users.map((user) => ({
      id: user.id,
      email: user.email,
      is_active: Boolean(user.is_active),
      is_superuser: user.is_superuser ? Boolean(user.is_superuser) : undefined,
      is_admin: user.is_admin ? Boolean(user.is_admin) : undefined,
      username: user.username,
      wxid: user.wxid,
      has_avatar: Boolean(user.avatar),
      nickname: user.nickname,
      employee_id: user.employee_id,
      role_id: user.role_id,
      permissions: this.combinePermissions(
        JSON.parse(user.permissions || "[]"),
        JSON.parse(user.role_permissions || "[]"),
      ),
    }));

    return {
      data: userPublics,
      count,
    };
  }

  // 获取用户基本信息（用于列表显示）
  async getUsersBasic(
    limit: number = 100,
    offset: number = 0,
  ): Promise<UsersBasicResponse> {
    const users = await this.db.all(
      `
      SELECT id, username, nickname, avatar, employee_id
      FROM users
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `,
      [limit, offset],
    );

    const countResult = await this.db.get(
      "SELECT COUNT(*) as count FROM users",
    );
    const count = countResult.count;

    const userBasics: UserPublicBasic[] = users.map((user) => ({
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      has_avatar: Boolean(user.avatar),
      employee_id: user.employee_id,
    }));

    return {
      data: userBasics,
      count,
    };
  }

  // 更新用户
  async updateUser(
    id: string,
    userData: UserUpdate,
  ): Promise<UserPublic | null> {
    const existingUser = await this.getUserById(id);
    if (!existingUser) return null;

    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (userData.email !== undefined) {
      updateFields.push("email = ?");
      updateValues.push(userData.email);
    }
    if (userData.is_active !== undefined) {
      updateFields.push("is_active = ?");
      updateValues.push(userData.is_active);
    }
    if (userData.is_superuser !== undefined) {
      updateFields.push("is_superuser = ?");
      updateValues.push(userData.is_superuser);
    }
    if (userData.is_admin !== undefined) {
      updateFields.push("is_admin = ?");
      updateValues.push(userData.is_admin);
    }
    if (userData.username !== undefined) {
      updateFields.push("username = ?");
      updateValues.push(userData.username);
    }
    if (userData.nickname !== undefined) {
      updateFields.push("nickname = ?");
      updateValues.push(userData.nickname);
    }
    if (userData.wxid !== undefined) {
      updateFields.push("wxid = ?");
      updateValues.push(userData.wxid);
    }
    if (userData.avatar !== undefined) {
      updateFields.push("avatar = ?");
      updateValues.push(userData.avatar);
    }
    if (userData.employee_id !== undefined) {
      updateFields.push("employee_id = ?");
      updateValues.push(userData.employee_id);
    }
    if (userData.password) {
      const hashedPassword = await bcrypt.hash(userData.password, 10);
      updateFields.push("hashed_password = ?");
      updateValues.push(hashedPassword);
    }
    if (userData.permissions !== undefined) {
      updateFields.push("permissions = ?");
      updateValues.push(JSON.stringify(userData.permissions));
    }

    updateFields.push("updated_at = ?");
    updateValues.push(new Date().toISOString());
    updateValues.push(id);

    await this.db.run(
      `
      UPDATE users 
      SET ${updateFields.join(", ")}
      WHERE id = ?
    `,
      updateValues,
    );

    const updatedUser = await this.getUserById(id);
    return updatedUser ? this.getUserPublic(updatedUser) : null;
  }

  // 删除用户
  async deleteUser(id: string): Promise<boolean> {
    const result = await this.db.run("DELETE FROM users WHERE id = ?", [id]);
    return result.changes > 0;
  }

  // 验证用户密码
  async verifyPassword(email: string, password: string): Promise<User | null> {
    const user = await this.getUserByEmail(email);
    if (!user) return null;

    const isValid = await bcrypt.compare(password, user.hashed_password);
    return isValid ? user : null;
  }

  // 更新用户密码
  async updatePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean> {
    const user = await this.getUserById(id);
    if (!user) return false;

    const isValidCurrent = await bcrypt.compare(
      currentPassword,
      user.hashed_password,
    );
    if (!isValidCurrent) return false;

    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    await this.db.run(
      `
      UPDATE users 
      SET hashed_password = ?, updated_at = ?
      WHERE id = ?
    `,
      [hashedNewPassword, new Date().toISOString(), id],
    );

    return true;
  }

  // 获取用户角色
  async getUserRole(userId: string): Promise<Role | null> {
    const role = await this.db.get(
      `
      SELECT r.* FROM roles r
      JOIN users u ON u.role_id = r.id
      WHERE u.id = ?
    `,
      [userId],
    );

    if (!role) return null;

    return {
      ...role,
      permissions: JSON.parse(role.permissions || "[]"),
    };
  }

  // 获取用户职务
  async getUserPositions(userId: string): Promise<Position[]> {
    const positions = await this.db.all(
      `
      SELECT * FROM positions 
      WHERE user_id = ? 
      ORDER BY is_primary DESC, start_date DESC
    `,
      [userId],
    );

    return positions.map((pos) => ({
      ...pos,
      is_primary: Boolean(pos.is_primary),
    }));
  }

  // 私有方法：将 User 转换为 UserPublic
  private getUserPublic(user: User): UserPublic {
    return {
      id: user.id,
      email: user.email,
      is_active: user.is_active,
      is_superuser: user.is_superuser,
      is_admin: user.is_admin,
      username: user.username,
      wxid: user.wxid,
      has_avatar: Boolean(user.avatar),
      nickname: user.nickname,
      employee_id: user.employee_id,
      role_id: user.role_id,
      permissions: user.permissions || [],
    };
  }

  // 私有方法：合并用户权限和角色权限
  private combinePermissions(
    userPermissions: string[],
    rolePermissions: string[],
  ): string[] {
    const allPermissions = new Set([...userPermissions, ...rolePermissions]);
    return Array.from(allPermissions);
  }
}
