import { useEffect, useState, memo } from "react";
import {
  Table,
  Alert,
  Button,
  Space,
  Drawer,
  Form,
  Input,
  Row,
  Col,
  Modal,
  Select,
  Tag,
  Switch,
  Typography,
  Card,
  Divider,
  message,
} from "antd";
import type { TableProps } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { usePositionsStore } from "../../stores/slice/usePositionsStore";
import { usePositionTypesStore } from "../../stores/slice/usePositionTypesStore";
import type { Position, PositionCreate } from "../../api/slice/position/types";
import { userService } from "../../api/slice/user";
import * as roleApi from "../../api/slice/role";
import type {
  User,
  UserPermissionSnapshot,
  UserPermissionOverride,
} from "../../api/slice/user/types";
import type { Permission } from "../../api/slice/role/types";
const { confirm } = Modal;
const { TextArea } = Input;
const { Text } = Typography;

export const PositionsManagement = memo(() => {
  const { t } = useTranslation();

  const {
    positions,
    isLoading,
    error,
    pagination,
    fetchPositions,
    createPosition,
    updatePosition,
    deletePosition,
    setPage,
    setPageSize,
  } = usePositionsStore();

  const { positionTypes, fetchPositionTypes } = usePositionTypesStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingPosition, setEditingPosition] = useState<Position | null>(null);
  const [form] = Form.useForm();
  const [users, setUsers] = useState<User[]>([]);
  const [userLoading, setUserLoading] = useState(false);
  const [permissionDrawerOpen, setPermissionDrawerOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [permissionCatalog, setPermissionCatalog] = useState<Permission[]>([]);
  const [permissionSnapshot, setPermissionSnapshot] =
    useState<UserPermissionSnapshot | null>(null);
  const [permissionForm] = Form.useForm();

  useEffect(() => {
    fetchPositions();
    fetchPositionTypes();
  }, [fetchPositions, fetchPositionTypes]);

  useEffect(() => {
    const fetchUsersAndPermissions = async () => {
      setUserLoading(true);
      try {
        const [userResp, perms] = await Promise.all([
          userService.getUsers({ page: 1, size: 200 }),
          roleApi.listPermissions(),
        ]);
        setUsers(userResp.data);
        setPermissionCatalog(perms);
      } catch (error) {
        console.error("加载用户权限数据失败:", error);
      } finally {
        setUserLoading(false);
      }
    };
    fetchUsersAndPermissions();
  }, []);

  const showDrawer = (position: Position | null) => {
    setEditingPosition(position);
    if (position) {
      form.setFieldsValue({
        ...position,
        responsibilities: position.responsibilities?.join("\n") || "",
        requirements: position.requirements?.join("\n") || "",
      });
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingPosition(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      const formData: PositionCreate = {
        ...values,
        responsibilities: values.responsibilities
          ? values.responsibilities
              .split("\n")
              .filter((item: string) => item.trim())
          : [],
        requirements: values.requirements
          ? values.requirements
              .split("\n")
              .filter((item: string) => item.trim())
          : [],
      };

      if (editingPosition) {
        await updatePosition(editingPosition.id, formData);
      } else {
        await createPosition(formData);
      }
      onDrawerClose();
    } catch (error) {
      console.error("Error saving position:", error);
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: t("positions.confirmDeletePosition"),
      content: "此操作无法撤销。",
      okText: t("backendCronTask.yes"),
      okType: "danger",
      cancelText: t("backendCronTask.no"),
      onOk() {
        deletePosition(id);
      },
    });
  };

  const columns: TableProps<Position>["columns"] = [
    {
      title: t("positions.positionName"),
      dataIndex: "name",
      key: "name",
    },
    {
      title: t("positions.positionType"),
      dataIndex: "type_id",
      key: "type_id",
      render: (typeId: string) => {
        const type = positionTypes.find((t) => t.id === typeId);
        return type ? (
          <Tag color="blue">{type.name}</Tag>
        ) : (
          <Tag>{t("positions.unknown")}</Tag>
        );
      },
    },
    {
      title: t("positions.department"),
      dataIndex: "department",
      key: "department",
    },
    {
      title: "状态",
      dataIndex: "is_active",
      key: "is_active",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "red"}>
          {isActive ? t("positions.active") : t("positions.inactive")}
        </Tag>
      ),
    },
    {
      title: t("backendCronTask.actions"),
      key: "actions",
      render: (_, record) => (
        <Space size="middle">
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => showDrawer(record)}
          >
            {t("edit")}
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
          >
            {t("positions.deletePosition")}
          </Button>
        </Space>
      ),
    },
  ];

  const openUserPermissionDrawer = async (user: User) => {
    setSelectedUser(user);
    setPermissionDrawerOpen(true);
    try {
      const snapshot = await userService.getUserPermissions(user.id);
      setPermissionSnapshot(snapshot);
      permissionForm.setFieldsValue({
        overrides: snapshot.overrides,
      });
    } catch (error: any) {
      message.error(error?.response?.data?.error || "获取用户权限失败");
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
    } catch (error: any) {
      message.error(error?.response?.data?.error || "保存用户权限覆盖失败");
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
      title: "角色",
      dataIndex: "role_id",
      key: "role_id",
      render: (value: string) => value || "-",
    },
    {
      title: "操作",
      key: "actions",
      render: (_, record) => (
        <Button type="link" onClick={() => openUserPermissionDrawer(record)}>
          权限设置
        </Button>
      ),
    },
  ];

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div style={{ padding: 24 }}>
      <div style={{ marginBottom: 16 }}>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => showDrawer(null)}
        >
          {t("positions.addPosition")}
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={positions}
        loading={isLoading}
        rowKey="id"
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          showQuickJumper: true,
          onChange: setPage,
          onShowSizeChange: (size) => setPageSize(size),
        }}
      />

      <Divider />
      <Card title="用户权限覆盖（allow/deny）" size="small">
        <Table
          columns={userColumns}
          dataSource={users}
          loading={userLoading}
          rowKey="id"
          pagination={{ pageSize: 8 }}
        />
      </Card>

      <Drawer
        title={
          editingPosition
            ? t("positions.editPosition")
            : t("positions.addPosition")
        }
        width={600}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        maskClosable={false}
        getContainer={false}
        extra={
          <Space>
            <Button onClick={onDrawerClose}>{t("cancel")}</Button>
            <Button onClick={() => form.submit()} type="primary">
              Submit
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label={t("positions.positionName")}
                rules={[
                  {
                    required: true,
                    message: t("positions.pleaseEnterPositionName"),
                  },
                ]}
              >
                <Input placeholder={t("positions.pleaseEnterPositionName")} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="type_id"
                label={t("positions.positionType")}
                rules={[
                  {
                    required: true,
                    message: t("positions.pleaseSelectPositionType"),
                  },
                ]}
              >
                <Select placeholder={t("positions.pleaseSelectPositionType")}>
                  {positionTypes.map((type) => (
                    <Select.Option key={type.id} value={type.id}>
                      {type.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="department" label={t("positions.department")}>
                <Input placeholder="Please enter department" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="is_active"
                label="Status"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch
                  checkedChildren={t("positions.active")}
                  unCheckedChildren={t("positions.inactive")}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="description" label={t("positions.description")}>
                <TextArea rows={3} placeholder="Please enter description" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="responsibilities"
                label={t("positions.responsibilitiesOnePerLine")}
              >
                <TextArea
                  rows={4}
                  placeholder={t("positions.enterResponsibilities")}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="requirements"
                label={t("positions.requirementsOnePerLine")}
              >
                <TextArea
                  rows={4}
                  placeholder={t("positions.enterRequirements")}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="notes" label={t("positions.notes")}>
                <TextArea rows={2} placeholder="Please enter notes" />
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
            <Button onClick={() => setPermissionDrawerOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="primary" onClick={saveUserPermissionOverrides}>
              保存覆盖
            </Button>
          </Space>
        }
      >
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <div>
            <Text type="secondary">角色权限：</Text>
            <div style={{ marginTop: 8 }}>
              {(permissionSnapshot?.role_permissions || []).map((code) => (
                <Tag key={code}>{code}</Tag>
              ))}
            </div>
          </div>
          <div>
            <Text type="secondary">生效权限：</Text>
            <div style={{ marginTop: 8 }}>
              {(permissionSnapshot?.effective_permissions || []).map((code) => (
                <Tag color="blue" key={code}>
                  {code}
                </Tag>
              ))}
            </div>
          </div>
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
                  <Button
                    onClick={() => add({ effect: "allow" })}
                    type="dashed"
                  >
                    添加覆盖项
                  </Button>
                </Space>
              )}
            </Form.List>
          </Form>
        </Space>
      </Drawer>
    </div>
  );
});
