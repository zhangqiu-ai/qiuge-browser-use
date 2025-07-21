import { useEffect, useState, memo } from "react";
import {
  Table,
  Spin,
  Alert,
  Button,
  Space,
  Drawer,
  Form,
  Select,
  Row,
  Col,
  Modal,
  DatePicker,
} from "antd";
import type { TableProps } from "antd";
import { useMoldDevelopmentsStore } from "../../stores/slice/useMoldDevelopmentsStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useProjectsStore } from "../../stores/slice/useProjectsStore";
import { MoldDevelopment } from "../../api/slice/mold-development/types";
import dayjs from "dayjs";

const { Option } = Select;
const { confirm } = Modal;

export const MoldDevelopments = memo(() => {
  const {
    moldDevelopments,
    count,
    isLoading,
    error,
    fetchMoldDevelopments,
    createMoldDevelopment,
    updateMoldDevelopment,
    deleteMoldDevelopment,
    queryParams,
    developmentStages,
    developmentStatuses,
    fetchDevelopmentStages,
    fetchDevelopmentStatuses,
  } = useMoldDevelopmentsStore();
  const { molds, fetchMolds } = useMoldsStore();
  const { projects, fetchProjects } = useProjectsStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MoldDevelopment | null>(
    null,
  );
  const [form] = Form.useForm();

  useEffect(() => {
    fetchMoldDevelopments(queryParams);
    fetchDevelopmentStages();
    fetchDevelopmentStatuses();
    fetchMolds({ page: 1, size: 999 });
    fetchProjects({ page: 1, size: 999 });
  }, [
    fetchMoldDevelopments,
    queryParams,
    fetchDevelopmentStages,
    fetchDevelopmentStatuses,
    fetchMolds,
    fetchProjects,
  ]);

  const handleTableChange = (pagination: any) => {
    fetchMoldDevelopments({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const showDrawer = (record: MoldDevelopment | null) => {
    setEditingRecord(record);
    if (record) {
      const formData = {
        ...record,
        planned_start_date: record.planned_start_date
          ? dayjs(record.planned_start_date)
          : null,
        planned_end_date: record.planned_end_date
          ? dayjs(record.planned_end_date)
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
    setEditingRecord(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      const transformedValues = {
        ...values,
        planned_start_date: values.planned_start_date?.toISOString(),
        planned_end_date: values.planned_end_date?.toISOString(),
      };
      if (editingRecord) {
        await updateMoldDevelopment({
          ...transformedValues,
          id: editingRecord.id,
        });
      } else {
        await createMoldDevelopment(transformedValues);
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "Are you sure you want to delete this record?",
      content: "This action cannot be undone.",
      onOk: async () => {
        try {
          await deleteMoldDevelopment(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const columns: TableProps<MoldDevelopment>["columns"] = [
    { title: "Mold ID", dataIndex: "mold_id", key: "mold_id" },
    { title: "Project ID", dataIndex: "project_id", key: "project_id" },
    { title: "Stage", dataIndex: "stage", key: "stage" },
    { title: "Status", dataIndex: "status", key: "status" },
    { title: "Progress", dataIndex: "progress", key: "progress" },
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
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div style={{ padding: 24 }}>
      <Button
        type="primary"
        onClick={() => showDrawer(null)}
        style={{ marginBottom: 16 }}
      >
        Create Record
      </Button>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={moldDevelopments}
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
        title={editingRecord ? "Edit Record" : "Create Record"}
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
                name="mold_id"
                label="Mold"
                rules={[{ required: true, message: "Please select a mold" }]}
              >
                <Select placeholder="Please select a mold">
                  {molds.map((mold) => (
                    <Option key={mold.id} value={mold.id}>
                      {mold.mold_name} ({mold.mold_number})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="project_id"
                label="Project"
                rules={[{ required: true, message: "Please select a project" }]}
              >
                <Select
                  placeholder="Select a project"
                  disabled={!!editingRecord}
                >
                  {projects.map((project) => (
                    <Option key={project.id} value={project.id}>
                      {project.name} ({project.project_number})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="stage"
                label="Development Stage"
                rules={[{ required: true, message: "Please select a stage" }]}
              >
                <Select placeholder="Select a stage">
                  {Object.entries(developmentStages).map(([key, value]) => (
                    <Option key={key} value={value}>
                      {key}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="status"
                label="Status"
                rules={[{ required: true, message: "Please select a status" }]}
              >
                <Select placeholder="Select a status">
                  {Object.entries(developmentStatuses).map(([key, value]) => (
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
        </Form>
      </Drawer>
    </div>
  );
});
