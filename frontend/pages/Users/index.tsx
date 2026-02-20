import { memo, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Drawer,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import type { TableProps } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { userService } from "../../api/slice/user";
import type {
  User,
  UserPermissionOverride,
  UserPermissionSnapshot,
} from "../../api/slice/user/types";
import * as roleApi from "../../api/slice/role";
import type { Permission, Role } from "../../api/slice/role/types";

const { confirm } = Modal;
const { Text } = Typography;

export const Users = memo(() => {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissionCatalog, setPermissionCatalog] = useState<Permission[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [tablePage, setTablePage] = useState(1);
  const [tablePageSize, setTablePageSize] = useState(10);

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form] = Form.useForm();

  const [permissionDrawerOpen, setPermissionDrawerOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [permissionSnapshot, setPermissionSnapshot] =
    useState<UserPermissionSnapshot | null>(null);
  const [permissionForm] = Form.useForm();

  const fetchUsers = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await userService.getUsers({ page: 1, size: 500 });
      setUsers(response.data || []);
    } catch (err: any) {
      setError(err?.message || "获取用户列表失败");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMeta = async () => {
    try {
      const [allRoles, perms] = await Promise.all([
        roleApi.listRoles({ limit: 500, skip: 0 }),
        roleApi.listPermissions(),
      ]);
      setRoles(allRoles || []);
      setPermissionCatalog(perms || []);
    } catch (err: any) {
      message.error(err?.message || "加载角色/权限元数据失败");
    }
  };

  useEffect(() => {
    void fetchUsers();
    void fetchMeta();
  }, []);

  const roleNameMap = useMemo(() => {
    const map = new Map<string, string>();
    roles.forEach((role) => map.set(role.id, role.name));
    return map;
  }, [roles]);

  const filteredUsers = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return users;
    return users.filter((user) => {
      const inUsername = (user.username || "").toLowerCase().includes(keyword);
      const inNickname = (user.nickname || "").toLowerCase().includes(keyword);
      const inEmail = (user.email || "").toLowerCase().includes(keyword);
      const roleName = roleNameMap.get(user.role_id || "") || "";
      const inRole = roleName.toLowerCase().includes(keyword);
      return inUsername || inNickname || inEmail || inRole;
    });
  }, [users, searchText, roleNameMap]);

  const pagedUsers = useMemo(() => {
    const start = (tablePage - 1) * tablePageSize;
    return filteredUsers.slice(start, start + tablePageSize);
  }, [filteredUsers, tablePage, tablePageSize]);

  const showDrawer = (user: User | null) => {
    setEditingUser(user);
    if (user) {
      form.setFieldsValue({
        username: user.username || "",
        nickname: user.nickname || "",
        email: user.email || "",
        role_id: user.role_id || undefined,
        is_active: user.is_active,
        password: "",
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        is_active: true,
      });
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingUser(null);
    form.resetFields();
  };

  const onSubmitUser = async (values: any) => {
    const payload: any = {
      username: values.username,
      nickname: values.nickname || null,
      email: values.email,
      role_id: values.role_id || null,
      is_active: Boolean(values.is_active),
    };

    if (values.password) payload.password = values.password;

    try {
      if (editingUser) {
        await userService.updateUser(editingUser.id, payload);
        message.success("用户更新成功");
      } else {
        if (!values.password) {
          form.setFields([{ name: "password", errors: ["请输入密码"] }]);
          return;
        }
        await userService.createUser(payload);
        message.success("用户创建成功");
      }
      onDrawerClose();
      await fetchUsers();
    } catch (err: any) {
      message.error(
        err?.response?.data?.error || err?.message || "保存用户失败",
      );
    }
  };

  const onDeleteUser = (id: string) => {
    confirm({
      title: "确定要删除该用户吗？",
      content: "此操作无法撤销。",
      okType: "danger",
      onOk: async () => {
        try {
          await userService.deleteUser(id);
          message.success("用户删除成功");
          await fetchUsers();
        } catch (err: any) {
          message.error(
            err?.response?.data?.error || err?.message || "删除用户失败",
          );
        }
      },
    });
  };

  const openPermissionDrawer = async (user: User) => {
    setSelectedUser(user);
    setPermissionDrawerOpen(true);
    try {
      const snapshot = await userService.getUserPermissions(user.id);
      setPermissionSnapshot(snapshot);
      permissionForm.setFieldsValue({
        overrides: snapshot.overrides,
      });
    } catch (err: any) {
      message.error(err?.response?.data?.error || "获取用户权限失败");
    }
  };

  const saveUserPermissionOverrides = async () => {
    if (!selectedUser) return;
    const values = await permissionForm.validateFields();
    const overrides = (values.overrides || []) as UserPermissionOverride[];
    const dedupMap = new Map<string, UserPermissionOverride>();
    overrides.forEach((item) => {
      if (
        item?.permission_code &&
        (item.effect === "allow" || item.effect === "deny")
      ) {
        dedupMap.set(item.permission_code, item);
      }
    });
    try {
      const updated = await userService.setUserPermissions(
        selectedUser.id,
        Array.from(dedupMap.values()),
      );
      setPermissionSnapshot(updated);
      permissionForm.setFieldsValue({ overrides: updated.overrides });
      message.success("用户权限覆盖保存成功");
    } catch (err: any) {
      message.error(err?.response?.data?.error || "保存用户权限覆盖失败");
    }
  };

  const userColumns: TableProps<User>["columns"] = [
    {
      title: "用户名",
      dataIndex: "username",
      key: "username",
      render: (value: string) => value || "-",
    },
    {
      title: "昵称",
      dataIndex: "nickname",
      key: "nickname",
      render: (value: string) => value || "-",
    },
    {
      title: "邮箱",
      dataIndex: "email",
      key: "email",
      render: (value: string) => value || "-",
    },
    {
      title: "角色",
      dataIndex: "role_id",
      key: "role_id",
      render: (value: string) => roleNameMap.get(value || "") || value || "-",
    },
    {
      title: "状态",
      dataIndex: "is_active",
      key: "is_active",
      render: (active: boolean) => (
        <Tag color={active ? "green" : "red"}>{active ? "启用" : "停用"}</Tag>
      ),
    },
    {
      title: "操作",
      key: "actions",
      render: (_, record) => (
        <Space size="small">
          <Button type="link" onClick={() => showDrawer(record)}>
            编辑
          </Button>
          <Button type="link" onClick={() => openPermissionDrawer(record)}>
            权限覆盖
          </Button>
          <Button type="link" danger onClick={() => onDeleteUser(record.id)}>
            删除
          </Button>
        </Space>
      ),
    },
  ];

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 16 }}>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => showDrawer(null)}
        >
          添加用户
        </Button>
        <Input.Search
          allowClear
          placeholder="搜索用户名/昵称/邮箱/角色"
          style={{ width: 360 }}
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            setTablePage(1);
          }}
        />
      </Space>

      <Table
        columns={userColumns}
        dataSource={pagedUsers}
        loading={isLoading}
        rowKey="id"
        pagination={{
          current: tablePage,
          pageSize: tablePageSize,
          total: filteredUsers.length,
          showSizeChanger: true,
          showQuickJumper: true,
          onChange: (page, pageSize) => {
            setTablePage(page);
            setTablePageSize(pageSize);
          },
        }}
      />

      <Drawer
        title={editingUser ? "编辑用户" : "添加用户"}
        width={640}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        maskClosable={false}
        getContainer={false}
        extra={
          <Space>
            <Button onClick={onDrawerClose}>取消</Button>
            <Button onClick={() => form.submit()} type="primary">
              保存
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" onFinish={onSubmitUser}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="username"
                label="用户名"
                rules={[{ required: true, message: "请输入用户名" }]}
              >
                <Input placeholder="请输入用户名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="nickname" label="昵称">
                <Input placeholder="请输入昵称" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="email"
                label="邮箱"
                rules={[
                  { required: true, message: "请输入邮箱" },
                  { type: "email", message: "请输入有效邮箱" },
                ]}
              >
                <Input placeholder="请输入邮箱" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="role_id" label="角色">
                <Select
                  allowClear
                  placeholder="请选择角色"
                  options={roles.map((role) => ({
                    label: role.name,
                    value: role.id,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="password"
                label={editingUser ? "密码（留空则不修改）" : "密码"}
                rules={
                  editingUser ? [] : [{ required: true, message: "请输入密码" }]
                }
              >
                <Input.Password
                  placeholder={editingUser ? "留空不修改" : "请输入密码"}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="is_active"
                label="状态"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch checkedChildren="启用" unCheckedChildren="停用" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>

      <Drawer
        title={`用户权限设置：${selectedUser?.nickname || selectedUser?.username || ""}`}
        width={760}
        onClose={() => {
          setPermissionDrawerOpen(false);
          setSelectedUser(null);
          setPermissionSnapshot(null);
          permissionForm.resetFields();
        }}
        open={permissionDrawerOpen}
        maskClosable={false}
        getContainer={false}
        extra={
          <Space>
            <Button onClick={() => setPermissionDrawerOpen(false)}>取消</Button>
            <Button type="primary" onClick={saveUserPermissionOverrides}>
              保存覆盖
            </Button>
          </Space>
        }
      >
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <Card size="small">
            <Text type="secondary">角色权限：</Text>
            <div style={{ marginTop: 8 }}>
              {(permissionSnapshot?.role_permissions || []).map((code) => (
                <Tag key={code}>{code}</Tag>
              ))}
            </div>
          </Card>
          <Card size="small">
            <Text type="secondary">生效权限：</Text>
            <div style={{ marginTop: 8 }}>
              {(permissionSnapshot?.effective_permissions || []).map((code) => (
                <Tag color="blue" key={code}>
                  {code}
                </Tag>
              ))}
            </div>
          </Card>
          <Form form={permissionForm} layout="vertical">
            <Form.List name="overrides">
              {(fields, { add, remove }) => (
                <Space direction="vertical" style={{ width: "100%" }}>
                  {fields.map(({ key, name, ...restField }) => (
                    <Row gutter={8} key={key}>
                      <Col span={13}>
                        <Form.Item
                          {...restField}
                          name={[name, "permission_code"]}
                          rules={[{ required: true, message: "请选择权限" }]}
                        >
                          <Select
                            showSearch
                            placeholder="权限编码"
                            options={permissionCatalog.map((p) => ({
                              label: `${p.code} ${p.name ? `(${p.name})` : ""}`,
                              value: p.code,
                            }))}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={7}>
                        <Form.Item
                          {...restField}
                          name={[name, "effect"]}
                          rules={[{ required: true, message: "请选择效果" }]}
                        >
                          <Select
                            options={[
                              { label: "allow（追加授权）", value: "allow" },
                              { label: "deny（显式禁用）", value: "deny" },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={4}>
                        <Button danger onClick={() => remove(name)}>
                          删除
                        </Button>
                      </Col>
                    </Row>
                  ))}
                  <Tooltip title="用户覆盖会在角色权限基础上叠加（allow）或移除（deny）">
                    <Button
                      onClick={() => add({ effect: "allow" })}
                      type="dashed"
                    >
                      添加覆盖项
                    </Button>
                  </Tooltip>
                </Space>
              )}
            </Form.List>
          </Form>
        </Space>
      </Drawer>
    </div>
  );
});
