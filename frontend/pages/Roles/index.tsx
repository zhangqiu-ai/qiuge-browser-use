import { useEffect, useState, memo, useCallback } from "react";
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
import { PlusOutlined } from "@ant-design/icons";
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

  const handleSearch = useCallback(() => {
    // 角色管理暂时不支持搜索参数，这里可以后续扩展
    fetchRoles();
  }, [fetchRoles]);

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
    fetchRoles();
  };

  const columns: TableProps<Role>["columns"] = [
    {
      title: "角色名称",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "描述",
      dataIndex: "description",
      key: "description",
    },
    {
      title: "用户数量",
      dataIndex: "user_count",
      key: "user_count",
    },
    {
      title: "权限",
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
      title: "操作",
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
              编辑
            </Button>
            <Button
              type="link"
              danger
              onClick={() => handleDelete(record.id)}
              disabled={isBuiltIn}
            >
              删除
            </Button>
          </Space>
        );
      },
    },
  ];

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div style={{ padding: 24 }}>
      {/* 搜索和操作区域 */}
      <div
        style={{
          marginBottom: 16,
          background: "#fafafa",
          padding: 16,
          borderRadius: 6,
        }}
      >
        <Row gutter={16} align="middle">
          <Col span={16}>
            <Input.Search
              placeholder="搜索角色名称（功能开发中）"
              allowClear
              value={searchText}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearch}
              disabled
            />
          </Col>
          <Col span={8} style={{ textAlign: "right" }}>
            <Space>
              <Button onClick={handleReset} disabled>
                重置
              </Button>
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
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={roles}
          rowKey="id"
          pagination={false}
        />
      </Spin>
      <Drawer
        title={editingRole ? "编辑角色" : "添加角色"}
        width={720}
        onClose={onDrawerClose}
        open={isDrawerVisible}
        styles={{ body: { paddingBottom: 80 } }}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={onDrawerClose}>取消</Button>
            <Button onClick={() => form.submit()} type="primary">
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
                <Input placeholder="请输入角色名称" />
              </Form.Item>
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
              <Form.Item name="permissions" label="权限设置">
                <Select
                  mode="multiple"
                  allowClear
                  style={{ width: "100%" }}
                  placeholder="请选择权限"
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
