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
  Input,
  InputNumber,
  message,
  Tag,
} from "antd";
import type { TableProps } from "antd";
import { useMoldModificationsStore } from "../../stores/slice/useMoldModificationsStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { useProjectsStore } from "../../stores/slice/useProjectsStore";
import { MoldModification } from "../../api";
import dayjs from "dayjs";

const { Option } = Select;
const { confirm } = Modal;

export const MoldModifications = memo(() => {
  const {
    moldModifications,
    count,
    isLoading,
    error,
    fetchMoldModifications,
    createMoldModification,
    updateMoldModification,
    deleteMoldModification,
    queryParams,
  } = useMoldModificationsStore();
  const { molds, fetchMolds } = useMoldsStore();
  const { projects, fetchProjects } = useProjectsStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MoldModification | null>(
    null,
  );
  const [form] = Form.useForm();

  useEffect(() => {
    fetchMoldModifications(queryParams);
    fetchMolds({ page: 1, size: 999 });
    fetchProjects({ page: 1, size: 999 });
  }, [fetchMoldModifications, queryParams, fetchMolds, fetchProjects]);

  const handleTableChange = (pagination: any) => {
    fetchMoldModifications({
      ...queryParams,
      page: pagination.current,
      size: pagination.pageSize,
    });
  };

  const showDrawer = (record: MoldModification | null) => {
    setEditingRecord(record);
    if (record) {
      const formData = {
        ...record,
        mold_id: record.mold_id,
        project_id: record.project_id,
        reason_type: record.reason_type,
        reason_description: record.reason_description,
        status: record.status,
        priority: record.priority,
        planned_start_date: record.planned_start_date
          ? dayjs(record.planned_start_date)
          : null,
        planned_end_date: record.planned_end_date
          ? dayjs(record.planned_end_date)
          : null,
        actual_start_date: record.actual_start_date
          ? dayjs(record.actual_start_date)
          : null,
        actual_end_date: record.actual_end_date
          ? dayjs(record.actual_end_date)
          : null,
        modification_cost: record.estimated_cost,
        technical_requirements: record.technical_requirements,
        quality_standards: record.quality_standards,
        remark: record.notes,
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
      // 确保所有必填字段都存在
      if (
        !values.mold_id ||
        !values.project_id ||
        !values.reason_type ||
        !values.reason_description
      ) {
        message.error("请填写所有必填字段");
        return;
      }

      const transformedValues = {
        // 必填字段
        mold_id: values.mold_id,
        project_id: values.project_id,
        modification_number:
          values.modification_number ||
          `MOD-${Date.now().toString().slice(-6)}`, // 使用后6位作为编号
        reason_type: values.reason_type,
        reason_description: values.reason_description,
        modification_details: values.modification_details || [], // 必填，但可以是空数组
        // 可选字段
        planned_start_date: values.planned_start_date?.toISOString() || null,
        planned_end_date: values.planned_end_date?.toISOString() || null,
        actual_start_date: values.actual_start_date?.toISOString() || null,
        actual_end_date: values.actual_end_date?.toISOString() || null,
        status: values.status || "pending",
        priority: values.priority || 0,
        estimated_cost: values.modification_cost || null,
        notes: values.remark || null,
        technical_requirements: values.technical_requirements || null,
        quality_standards: values.quality_standards || null,
      };

      if (editingRecord) {
        // 更新时只发送已更改的字段
        const updateData = {} as any;
        for (const [key, value] of Object.entries(transformedValues)) {
          if (value !== undefined && value !== null) {
            updateData[key] = value;
          }
        }
        await updateMoldModification({
          ...updateData,
          id: editingRecord.id,
        });
      } else {
        await createMoldModification(transformedValues);
      }
      onDrawerClose();
      // 刷新列表
      await fetchMoldModifications(queryParams);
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
          await deleteMoldModification(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const columns: TableProps<MoldModification>["columns"] = [
    {
      title: "模具名称",
      dataIndex: ["mold", "name"],
      key: "mold_name",
      width: 200,
    },
    {
      title: "改模原因",
      dataIndex: "reason_description",
      key: "reason_description",
      ellipsis: true,
    },
    {
      title: "状态",
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (status: string) => {
        type StatusType =
          | "pending"
          | "approved"
          | "in_progress"
          | "completed"
          | "cancelled"
          | "on_hold";
        const statusMap: Record<StatusType, { text: string; color: string }> = {
          pending: { text: "待处理", color: "default" },
          approved: { text: "已批准", color: "processing" },
          in_progress: { text: "进行中", color: "processing" },
          completed: { text: "已完成", color: "success" },
          cancelled: { text: "已取消", color: "error" },
          on_hold: { text: "暂停", color: "warning" },
        };
        const { text, color } = statusMap[status as StatusType] || {
          text: status,
          color: "default",
        };
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: "操作",
      key: "action",
      width: 150,
      render: (_, record) => (
        <Space size="middle">
          <Button type="link" onClick={() => showDrawer(record)}>
            编辑
          </Button>
          <Button type="link" danger onClick={() => handleDelete(record.id)}>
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
          dataSource={moldModifications}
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
                label="模具"
                rules={[{ required: true, message: "请选择模具" }]}
              >
                <Select placeholder="请选择模具">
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
                label="项目"
                rules={[{ required: true, message: "请选择项目" }]}
              >
                <Select placeholder="请选择项目">
                  {projects.map((project) => (
                    <Option key={project.id} value={project.id}>
                      {project.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="reason_type"
                label="改模原因类型"
                rules={[
                  {
                    required: true,
                    message: "请选择改模原因类型",
                  },
                ]}
              >
                <Select placeholder="请选择改模原因类型">
                  <Option value="design_change">设计变更</Option>
                  <Option value="quality_issue">质量问题</Option>
                  <Option value="optimization">优化改善</Option>
                  <Option value="wear_repair">磨损修复</Option>
                  <Option value="customer_request">客户要求</Option>
                  <Option value="other">其他原因</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="status"
                label="状态"
                rules={[{ required: true, message: "请选择状态" }]}
              >
                <Select placeholder="请选择状态">
                  <Option value="pending">待处理</Option>
                  <Option value="approved">已批准</Option>
                  <Option value="in_progress">进行中</Option>
                  <Option value="completed">已完成</Option>
                  <Option value="cancelled">已取消</Option>
                  <Option value="on_hold">暂停</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="priority"
                label="优先级"
                rules={[{ required: true, message: "请选择优先级" }]}
              >
                <Select placeholder="请选择优先级">
                  <Option value={0}>低</Option>
                  <Option value={1}>中</Option>
                  <Option value={2}>高</Option>
                  <Option value={3}>紧急</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="planned_start_date"
                label="计划开始日期"
                rules={[
                  {
                    required: true,
                    message: "请选择计划开始日期",
                  },
                ]}
              >
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="planned_end_date"
                label="计划结束日期"
                rules={[
                  {
                    required: true,
                    message: "请选择计划结束日期",
                  },
                ]}
              >
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="actual_start_date" label="实际开始日期">
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="actual_end_date" label="实际结束日期">
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="modification_cost"
                label="Modification Cost"
                rules={[{ required: true, message: "Please enter the cost" }]}
              >
                <InputNumber style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="reason_description"
                label="改模原因描述"
                rules={[
                  {
                    required: true,
                    message: "请输入具体的改模原因",
                  },
                ]}
              >
                <Input.TextArea rows={4} placeholder="请详细描述改模原因" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="technical_requirements"
                label="Technical Requirements"
                rules={[
                  {
                    required: true,
                    message: "Please enter the technical requirements",
                  },
                ]}
              >
                <Input.TextArea
                  rows={4}
                  placeholder="Enter a description of the technical requirements"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="quality_standards"
                label="Quality Standards"
                rules={[
                  {
                    required: true,
                    message: "Please enter the quality standards",
                  },
                ]}
              >
                <Input.TextArea
                  rows={4}
                  placeholder="Enter a description of the quality standards"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="remark" label="Remark">
                <Input.TextArea rows={4} placeholder="Additional remarks" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
});
