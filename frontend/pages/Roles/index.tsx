import { useEffect, useState, memo } from "react";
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
  Select,
  Tag,
} from "antd";
import type { TableProps } from "antd";
import { useRolesStore } from "../../stores/slice/useRolesStore";
import { Role, RoleUpdate } from "../../api/slice/role/types";

const { confirm } = Modal;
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

  useEffect(() => {
    fetchRoles();
    fetchPermissions();
  }, [fetchRoles, fetchPermissions]);

  const showDrawer = (role: Role | null) => {
    setEditingRole(role);
    if (role) {
      form.setFieldsValue(role);
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingRole(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      if (editingRole) {
        const roleData: RoleUpdate = {
          name: values.name,
          description: values.description,
          permissions: values.permissions,
        };
        await updateRole(editingRole.id, roleData);
      } else {
        await createRole({
          name: values.name,
          description: values.description,
          permissions: values.permissions,
        });
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this role?",
      content: "This action cannot be undone.",
      onOk: async () => {
        try {
          await deleteRole(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const columns: TableProps<Role>["columns"] = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
    },
    {
      title: "User Count",
      dataIndex: "user_count",
      key: "user_count",
    },
    {
      title: "Permissions",
      dataIndex: "permissions",
      key: "permissions",
      render: (permissions: string[]) => (
        <>
          {permissions.map((permission) => (
            <Tag key={permission}>{permission}</Tag>
          ))}
        </>
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_, record) => {
        const isBuiltIn = BUILT_IN_ROLES.includes(record.name.toLowerCase());
        return (
          <Space size="middle">
            <Button
              type="link"
              onClick={() => showDrawer(record)}
              disabled={isBuiltIn}
            >
              Edit
            </Button>
            <Button
              type="link"
              danger
              onClick={() => handleDelete(record.id)}
              disabled={isBuiltIn}
            >
              Delete
            </Button>
          </Space>
        );
      },
    },
  ];

  if (error) {
    return <Alert message="Error" description={error} type="error" showIcon />;
  }

  return (
    <div style={{ padding: 24 }}>
      <Button
        type="primary"
        onClick={() => showDrawer(null)}
        style={{ marginBottom: 16 }}
      >
        Create Role
      </Button>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={roles}
          rowKey="id"
          pagination={false}
        />
      </Spin>
      <Drawer
        title={editingRole ? "Edit Role" : "Create Role"}
        width={720}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        styles={{ body: { paddingBottom: 80 } }}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={onDrawerClose}>Cancel</Button>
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
                label="Role Name"
                rules={[{ required: true, message: "Please enter role name" }]}
              >
                <Input placeholder="Please enter role name" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="description" label="Description">
                <Input.TextArea
                  rows={4}
                  placeholder="Please enter description"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="permissions" label="Permissions">
                <Select
                  mode="multiple"
                  allowClear
                  style={{ width: "100%" }}
                  placeholder="Please select permissions"
                  options={permissions.map((p) => ({
                    label: `${p.name} (${p.description})`,
                    value: p.value,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
