import { useEffect, useState, memo, useMemo } from "react";
import {
  Table,
  Spin,
  Alert,
  Button,
  Space,
  Drawer,
  Form,
  Input,
  Row,
  Col,
  Modal,
  Tag,
  Tooltip,
  Typography,
  Checkbox,
} from "@/components/ui/antCompat";
import type { TableProps } from "@/components/ui/antCompat";
import { PlusOutlined } from "@/components/ui/antIconsCompat";
import { matchSearchValues } from "../../../shared/search";
import { useRolesStore } from "../../stores/slice/useRolesStore";
import { Permission, Role, RoleUpdate } from "../../api/slice/role/types";
import { HighlightText } from "../../components/HighlightText";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";

const { confirm } = Modal;
const { Text } = Typography;
const BUILT_IN_ROLES = ["superadmin", "admin", "user", "guest"];

export const Roles = memo(() => {
  const {
    roles,
    permissions,
    isLoading,
    error,
    fetchRoles,
    fetchPermissions,
    createRole,
    updateRole,
    deleteRole,
  } = useRolesStore();
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [form] = Form.useForm();
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [searchText, setSearchText] = useState("");
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null,
  );

  useEffect(() => {
    fetchRoles();
    fetchPermissions();
  }, [fetchRoles, fetchPermissions]);

  const showDrawer = (role: Role | null) => {
    setEditingRole(role);
    if (role) {
      form.setFieldsValue(role);
      setSelectedPermissions(role.permissions || []);
    } else {
      form.resetFields();
      form.setFieldsValue({ permissions: [] });
      setSelectedPermissions([]);
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingRole(null);
    form.resetFields();
    setSelectedPermissions([]);
  };

  const isEditingBuiltInRole =
    !!editingRole && BUILT_IN_ROLES.includes(editingRole.name.toLowerCase());

  const actionOrder = useMemo(
    () => ["read", "create", "update", "delete", "manage", "execute", "access"],
    [],
  );

  const matrixMeta = useMemo(() => {
    const grouped = new Map<
      string,
      Record<string, { codes: string[]; labels: string[] }>
    >();
    permissions.forEach((perm: Permission) => {
      const resource = perm.resource || "other";
      const action = perm.action || "access";
      if (!grouped.has(resource)) grouped.set(resource, {});
      const actionMap = grouped.get(resource)!;
      if (!actionMap[action]) actionMap[action] = { codes: [], labels: [] };
      actionMap[action].codes.push(perm.code);
      actionMap[action].labels.push(perm.name || perm.code);
    });

    const actionsSet = new Set<string>();
    grouped.forEach((actionMap) => {
      Object.keys(actionMap).forEach((action) => actionsSet.add(action));
    });

    const actions = Array.from(actionsSet).sort((a, b) => {
      const ai = actionOrder.indexOf(a);
      const bi = actionOrder.indexOf(b);
      if (ai >= 0 && bi >= 0) return ai - bi;
      if (ai >= 0) return -1;
      if (bi >= 0) return 1;
      return a.localeCompare(b);
    });

    const rows = Array.from(grouped.entries())
      .map(([resource, actionMap]) => ({ resource, actionMap }))
      .sort((a, b) => a.resource.localeCompare(b.resource));

    return { actions, rows };
  }, [permissions, actionOrder]);

  const toggleCellPermissions = (codes: string[], checked: boolean) => {
    const current = new Set(selectedPermissions);
    codes.forEach((code) => {
      if (checked) current.add(code);
      else current.delete(code);
    });
    const next = Array.from(current);
    setSelectedPermissions(next);
    form.setFieldValue("permissions", next);
    void form.validateFields(["permissions"]);
  };

  const onFinish = async (values: any) => {
    try {
      const normalizedPermissions = Array.isArray(selectedPermissions)
        ? selectedPermissions
        : [];
      if (normalizedPermissions.length === 0) {
        form.setFields([
          { name: "permissions", errors: ["请至少选择一个权限"] },
        ]);
        return;
      }

      if (editingRole) {
        const roleData: RoleUpdate = {
          name: values.name,
          description: values.description,
          permissions: normalizedPermissions,
        };
        await updateRole(editingRole.id, roleData);
      } else {
        await createRole({
          name: values.name,
          description: values.description,
          permissions: normalizedPermissions,
        });
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "确定要删除此角色吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        try {
          await deleteRole(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const handleSearch = () => {
    // 当前为前端本地过滤，无需请求
  };

  const handleSearchChange = (value: string) => {
    setSearchText(value);

    // 清除之前的定时器
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    // 设置新的定时器，500ms后执行搜索
    const timeout = setTimeout(() => {
      handleSearch();
    }, 500);

    setSearchTimeout(timeout);
  };

  const handleReset = () => {
    setSearchText("");
  };

  const filteredRoles = useMemo(() => {
    const keyword = searchText.trim();
    if (!keyword) return roles;
    return roles.filter((role) =>
      matchSearchValues(
        [
          { value: role.name, weight: 2 },
          { value: role.description || "" },
          { value: (role.permissions || []).join(" ") },
        ],
        keyword,
      ).matched,
    );
  }, [roles, searchText]);

  const columns: TableProps<Role>["columns"] = [
    {
      title: <span style={{ whiteSpace: "nowrap" }}>角色名称</span>,
      dataIndex: "name",
      key: "name",
      width: 180,
      render: (value: string) =>
        value ? <HighlightText text={value} keyword={searchText} /> : "-",
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>描述</span>,
      dataIndex: "description",
      key: "description",
      width: 220,
      render: (value: string) =>
        value ? <HighlightText text={value} keyword={searchText} /> : "-",
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>用户数量</span>,
      dataIndex: "user_count",
      key: "user_count",
      width: 110,
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>权限</span>,
      dataIndex: "permissions",
      key: "permissions",
      width: 460,
      render: (permissions: string[]) => (
        <>
          {permissions.map((permission) => (
            <Tag key={permission}>
              <HighlightText text={permission} keyword={searchText} />
            </Tag>
          ))}
        </>
      ),
    },
    {
      title: <span style={{ whiteSpace: "nowrap" }}>操作</span>,
      key: "action",
      width: 150,
      render: (_, record) => {
        const isBuiltIn = BUILT_IN_ROLES.includes(record.name.toLowerCase());
        return (
          <Space size="middle">
            <Button type="link" onClick={() => showDrawer(record)}>
              编辑
            </Button>
            <Tooltip title={isBuiltIn ? "内置角色不允许删除" : ""}>
              <Button
                type="link"
                danger
                onClick={() => handleDelete(record.id)}
                disabled={isBuiltIn}
              >
                删除
              </Button>
            </Tooltip>
          </Space>
        );
      },
    },
  ];

  return (
    <div className="theme-page theme-page--management">
      <div className="theme-page-toolbar">
        <Row gutter={16} align="middle">
          <Col span={16}>
            <Input.Search
              placeholder="搜索角色名称/描述/权限"
              allowClear
              value={searchText}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearch}
            />
          </Col>
          <Col span={8} style={{ textAlign: "right" }}>
            <Space>
              <Button onClick={handleReset}>重置</Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => showDrawer(null)}
              >
                添加角色
              </Button>
            </Space>
          </Col>
        </Row>
      </div>
      {error ? (
        <Alert message="错误" description={error} type="error" showIcon />
      ) : null}
      <Spin spinning={isLoading}>
        <Table
          className="theme-page-panel theme-entity-table"
          columns={columns}
          dataSource={filteredRoles}
          rowKey="id"
          scroll={{ x: 1120 }}
          pagination={false}
        />
      </Spin>
      <Drawer
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingRole ? "编辑角色" : "添加角色"}
          </div>
        }
        width={720}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        styles={constrainedFormDrawerStyles}
        getContainer={false}
        maskClosable={false}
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
              提交
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="角色名称"
                rules={[{ required: true, message: "请输入角色名称" }]}
              >
                <Input
                  placeholder="请输入角色名称"
                  disabled={isEditingBuiltInRole}
                />
              </Form.Item>
              {isEditingBuiltInRole && (
                <Text type="secondary">
                  内置角色名称不可修改，但可调整权限。
                </Text>
              )}
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="description" label="角色描述">
                <Input.TextArea rows={4} placeholder="请输入角色描述" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="permissions" hidden>
                <Input />
              </Form.Item>
              <Form.Item label="权限矩阵" required>
                <div>
                  <div style={{ marginBottom: 8 }}>
                    已选权限：{selectedPermissions.length}
                  </div>
                  <Table
                    size="small"
                    bordered
                    pagination={false}
                    rowKey={(row) => row.resource}
                    dataSource={matrixMeta.rows}
                    columns={[
                      {
                        title: "模块(resource)",
                        dataIndex: "resource",
                        key: "resource",
                        width: 180,
                        render: (value: string) => <Tag>{value}</Tag>,
                      },
                      ...matrixMeta.actions.map((action) => ({
                        title: action,
                        key: action,
                        render: (_: unknown, row: any) => {
                          const cell = row.actionMap[action];
                          if (!cell)
                            return (
                              <span style={{ color: "var(--text-muted)" }}>
                                -
                              </span>
                            );
                          const selectedCount = cell.codes.filter(
                            (code: string) =>
                              selectedPermissions.includes(code),
                          ).length;
                          const allChecked =
                            selectedCount === cell.codes.length;
                          const partial =
                            selectedCount > 0 &&
                            selectedCount < cell.codes.length;
                          return (
                            <Tooltip title={cell.codes.join(", ")}>
                              <Checkbox
                                checked={allChecked}
                                indeterminate={partial}
                                onChange={(e) =>
                                  toggleCellPermissions(
                                    cell.codes,
                                    e.target.checked,
                                  )
                                }
                              />
                            </Tooltip>
                          );
                        },
                      })),
                    ]}
                  />
                </div>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
