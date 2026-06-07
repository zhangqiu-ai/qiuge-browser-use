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
} from "@/components/ui/antCompat";
import { matchSearchValues } from "../../../shared/search";
import type { TableProps } from "@/components/ui/antCompat";
import { PlusOutlined } from "@/components/ui/antIconsCompat";
import { userService } from "../../api/slice/user";
import { useAuthStore } from "../../stores/slice/useAuthStore";
import type {
  User,
  UserPermissionOverride,
  UserPermissionSnapshot,
} from "../../api/slice/user/types";
import * as roleApi from "../../api/slice/role";
import type { Permission, Role } from "../../api/slice/role/types";
import { HighlightText } from "../../components/HighlightText";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";

const { confirm } = Modal;
const { Text } = Typography;

export const Users = memo(() => {
  const currentUserInfo = useAuthStore((state) => state.userInfo);
  const canEditPrivilegeFlags = Boolean(currentUserInfo?.is_superuser);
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
    const keyword = searchText.trim();
    if (!keyword) return users;
    return users.filter((user) =>
      matchSearchValues(
        [
          { value: user.username || "" },
          { value: user.nickname || "", weight: 2 },
          { value: user.email || "" },
          { value: user.wxid || "" },
          { value: user.employee_id || "" },
          { value: roleNameMap.get(user.role_id || "") || "" },
        ],
        keyword,
      ).matched,
    );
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
        wxid: user.wxid || "",
        employee_id: user.employee_id || "",
        role_id: user.role_id || undefined,
        is_active: user.is_active,
        is_admin: Boolean(user.is_admin),
        is_superuser: Boolean(user.is_superuser),
        password: "",
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        is_active: true,
        is_admin: false,
        is_superuser: false,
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
      wxid: values.wxid || null,
      employee_id: values.employee_id || null,
      role_id: values.role_id || null,
      is_active: Boolean(values.is_active),
    };
    if (canEditPrivilegeFlags) {
      payload.is_admin = Boolean(values.is_admin);
      payload.is_superuser = Boolean(values.is_superuser);
    }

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
      title: <span style={{ whiteSpace: "nowrap" }}>用户名</span>,
      dataIndex: "username",
      key: "username",
      width: 160,
      render: (value: string) =>
        value ? <HighlightText text={value} keyword={searchText} /> : "-",
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>昵称</span>,
      dataIndex: "nickname",
      key: "nickname",
      width: 120,
      render: (value: string) =>
        value ? <HighlightText text={value} keyword={searchText} /> : "-",
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>邮箱</span>,
      dataIndex: "email",
      key: "email",
      width: 220,
      render: (value: string) =>
        value ? <HighlightText text={value} keyword={searchText} /> : "-",
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>工号</span>,
      dataIndex: "employee_id",
      key: "employee_id",
      width: 140,
      render: (value: string) =>
        value ? <HighlightText text={value} keyword={searchText} /> : "-",
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>微信号</span>,
      dataIndex: "wxid",
      key: "wxid",
      width: 160,
      render: (value: string) =>
        value ? <HighlightText text={value} keyword={searchText} /> : "-",
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>角色</span>,
      dataIndex: "role_id",
      key: "role_id",
      width: 220,
      render: (value: string) => {
        const roleName = roleNameMap.get(value || "") || value || "";
        return roleName ? (
          <HighlightText text={roleName} keyword={searchText} />
        ) : (
          "-"
        );
      },
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>状态</span>,
      dataIndex: "is_active",
      key: "is_active",
      width: 100,
      render: (active: boolean) => (
        <Tag color={active ? "green" : "red"}>{active ? "启用" : "停用"}</Tag>
      ),
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>管理员</span>,
      dataIndex: "is_admin",
      key: "is_admin",
      width: 100,
      render: (value: boolean) => (
        <Tag color={value ? "blue" : "default"}>{value ? "是" : "否"}</Tag>
      ),
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>超级用户</span>,
      dataIndex: "is_superuser",
      key: "is_superuser",
      width: 110,
      render: (value: boolean) => (
        <Tag color={value ? "purple" : "default"}>{value ? "是" : "否"}</Tag>
      ),
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>操作</span>,
      key: "actions",
      width: 220,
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

  return (
    <div className="theme-page theme-page--management">
      <div className="theme-page-toolbar">
        <Input.Search
          allowClear
          placeholder="搜索用户名/昵称/邮箱/角色/工号/微信号"
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            setTablePage(1);
          }}
        />
        <Space>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => showDrawer(null)}
          >
            添加用户
          </Button>
        </Space>
      </div>
      {error ? (
        <Alert message="错误" description={error} type="error" showIcon />
      ) : null}

      <Table
        className="theme-page-panel theme-entity-table"
        columns={userColumns}
        dataSource={pagedUsers}
        loading={isLoading}
        rowKey="id"
        scroll={{ x: 1450 }}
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
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingUser ? "编辑用户" : "添加用户"}
          </div>
        }
        width={640}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        maskClosable={false}
        getContainer={false}
        styles={constrainedFormDrawerStyles}
        extra={
          <Space>
            <Button onClick={onDrawerClose} style={overlayActionButtonStyle}>
              取消
            </Button>
            <Button
              onClick={() => form.submit()}
              type="primary"
              style={overlayActionButtonStyle}
            >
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
              <Form.Item name="employee_id" label="工号">
                <Input placeholder="请输入工号" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="wxid" label="微信号">
                <Input placeholder="请输入微信号" />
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
            <Col span={8}>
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
            <Col span={8}>
              <Form.Item
                name="is_active"
                label="状态"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch checkedChildren="启用" unCheckedChildren="停用" />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item
                name="is_admin"
                label="管理员"
                valuePropName="checked"
                initialValue={false}
                extra={
                  canEditPrivilegeFlags
                    ? undefined
                    : "仅超级管理员可修改管理员标识"
                }
              >
                <Switch
                  checkedChildren="是"
                  unCheckedChildren="否"
                  disabled={!canEditPrivilegeFlags}
                />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item
                name="is_superuser"
                label="超级用户"
                valuePropName="checked"
                initialValue={false}
                extra={
                  canEditPrivilegeFlags
                    ? undefined
                    : "仅超级管理员可修改超级用户标识"
                }
              >
                <Switch
                  checkedChildren="是"
                  unCheckedChildren="否"
                  disabled={!canEditPrivilegeFlags}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>

      <Drawer
        title={
          <div style={formOverlayTitleTextStyle}>
            {`用户权限设置：${selectedUser?.nickname || selectedUser?.username || ""}`}
          </div>
        }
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
        styles={constrainedFormDrawerStyles}
        extra={
          <Space>
            <Button
              onClick={() => setPermissionDrawerOpen(false)}
              style={overlayActionButtonStyle}
            >
              取消
            </Button>
            <Button
              type="primary"
              onClick={saveUserPermissionOverrides}
              style={overlayActionButtonStyle}
            >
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
