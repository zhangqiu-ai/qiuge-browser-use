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
  Select,
  Row,
  Col,
  Modal,
  DatePicker,
} from "antd";
import type { TableProps } from "antd";
import { useProjectsStore } from "../../stores/slice/useProjectsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { Project } from "../../api/slice/project/types";
import dayjs from "dayjs";

const { Option } = Select;
const { confirm } = Modal;

export const Projects = memo(() => {
  const {
    projects,
    count,
    isLoading,
    error,
    fetchProjects,
    createProject,
    updateProject,
    deleteProject,
    queryParams,
    projectStatuses,
    projectTypes,
    fetchProjectStatuses,
    fetchProjectTypes,
  } = useProjectsStore();
  const { customers, fetchCustomers } = useCustomerStore();
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchProjects(queryParams);
    fetchProjectStatuses();
    fetchProjectTypes();
    fetchCustomers({ page: 1, size: 999 });
  }, [
    fetchProjects,
    queryParams,
    fetchProjectStatuses,
    fetchProjectTypes,
    fetchCustomers,
  ]);

  const handleTableChange = (pagination: any) => {
    fetchProjects({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const showDrawer = (project: Project | null) => {
    setEditingProject(project);
    if (project) {
      const formData = {
        ...project,
        planned_start_date: project.planned_start_date
          ? dayjs(project.planned_start_date)
          : null,
        planned_end_date: project.planned_end_date
          ? dayjs(project.planned_end_date)
          : null,
      };
      form.setFieldsValue(formData);
    } else {
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingProject(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      const transformedValues = {
        ...values,
        planned_start_date: values.planned_start_date?.toISOString(),
        planned_end_date: values.planned_end_date?.toISOString(),
      };
      if (editingProject) {
        await updateProject({ ...transformedValues, id: editingProject.id });
      } else {
        await createProject(transformedValues);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this project?",
      content: "This action cannot be undone.",
      onOk: async () => {
        try {
          await deleteProject(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const columns: TableProps<Project>["columns"] = [
    {
      title: "Project Number",
      dataIndex: "project_number",
      key: "project_number",
    },
    { title: "Name", dataIndex: "name", key: "name" },
    { title: "Type", dataIndex: "project_type", key: "project_type" },
    { title: "Status", dataIndex: "status", key: "status" },
    {
      title: "Action",
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Button type="link" onClick={() => showDrawer(record)}>
            Edit
          </Button>
          <Button type="link" danger onClick={() => handleDelete(record.id)}>
            Delete
          </Button>
        </Space>
      ),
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
        Create Project
      </Button>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={projects}
          rowKey="id"
          pagination={{
            current: queryParams.page,
            pageSize: queryParams.size,
            total: count,
            showSizeChanger: true,
          }}
          onChange={handleTableChange}
        />
      </Spin>
      <Drawer
        title={editingProject ? "Edit Project" : "Create Project"}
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
                name="project_number"
                label="Project Number"
                rules={[
                  { required: true, message: "Please enter project number" },
                ]}
              >
                <Input
                  placeholder="Please enter project number"
                  disabled={!!editingProject}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label="Project Name"
                rules={[
                  { required: true, message: "Please enter project name" },
                ]}
              >
                <Input placeholder="Please enter project name" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="customer_id"
                label="Customer"
                rules={[
                  { required: true, message: "Please select a customer" },
                ]}
              >
                <Select
                  placeholder="Please select a customer"
                  disabled={!!editingProject}
                >
                  {customers.map((customer) => (
                    <Option key={customer.id} value={customer.id}>
                      {customer.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="project_type"
                label="Project Type"
                rules={[
                  { required: true, message: "Please select a project type" },
                ]}
              >
                <Select placeholder="Please select a project type">
                  {Object.entries(projectTypes).map(([key, value]) => (
                    <Option key={key} value={value}>
                      {key}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="status"
                label="Status"
                rules={[{ required: true, message: "Please select a status" }]}
              >
                <Select placeholder="Please select a status">
                  {Object.entries(projectStatuses).map(([key, value]) => (
                    <Option key={key} value={value}>
                      {key}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="planned_start_date" label="Planned Start Date">
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="planned_end_date" label="Planned End Date">
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="description" label="Description">
                <Input.TextArea rows={4} placeholder="Project description" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
