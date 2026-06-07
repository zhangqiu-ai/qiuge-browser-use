import { memo, useEffect } from "react";
import {
  Col,
  DatePicker,
  Form,
  Input,
  Row,
  Select,
  Tabs,
} from "../../../components/ui/antCompat";
import dayjs from "dayjs";
import type { Project } from "../../../api/slice/project/types";
import type { Customer } from "../../../api/slice/customer/types";
import type { Product } from "../../../api/slice/product/types";
import type { Mold } from "../../../api/slice/mold/types";
import type { User } from "../../../api/slice/user/types";
import {
  projectStatusLabels,
  projectTypeLabels,
} from "../../../common/constants/project";

interface ProjectFormProps {
  visible: boolean;
  editingProject: Project | null;
  form?: any;
  variant?: "drawer" | "embedded";
  customers: Customer[];
  users: User[];
  products: Product[];
  molds: Mold[];
  projectStatuses: Record<string, string>;
  projectTypes: Record<string, string>;
  onClose: () => void;
  onSubmit: (values: any) => Promise<void>;
  onSubmitSuccess?: () => void;
}

export const ProjectForm = memo(
  ({
    visible,
    editingProject,
    form: providedForm,
    variant = "embedded",
    customers,
    users,
    products,
    molds,
    projectStatuses,
    projectTypes,
    onClose,
    onSubmit,
    onSubmitSuccess,
  }: ProjectFormProps) => {
    const [innerForm] = Form.useForm();
    const form = providedForm || innerForm;
    const isEmbedded = variant === "embedded";

    useEffect(() => {
      if (!visible) return;
      if (!editingProject) {
        form.resetFields();
        return;
      }

      form.setFieldsValue({
        ...editingProject,
        product_ids: editingProject.product_ids || [],
        mold_ids: editingProject.mold_ids || [],
        planned_start_date: editingProject.planned_start_date
          ? dayjs(editingProject.planned_start_date)
          : null,
        planned_end_date: editingProject.planned_end_date
          ? dayjs(editingProject.planned_end_date)
          : null,
        actual_start_date: editingProject.actual_start_date
          ? dayjs(editingProject.actual_start_date)
          : null,
        actual_end_date: editingProject.actual_end_date
          ? dayjs(editingProject.actual_end_date)
          : null,
      });
    }, [editingProject, form, visible]);

    const handleSubmit = async (values: any) => {
      const submitData = {
        ...values,
        planned_start_date: values.planned_start_date?.toISOString(),
        planned_end_date: values.planned_end_date?.toISOString(),
        actual_start_date: values.actual_start_date?.toISOString(),
        actual_end_date: values.actual_end_date?.toISOString(),
      };

      await onSubmit(submitData);
      if (isEmbedded) {
        onSubmitSuccess?.();
      } else {
        onClose();
      }
    };

    return (
      <Form layout="vertical" form={form} onFinish={handleSubmit}>
        <Tabs
          defaultActiveKey="basic"
          items={[
            {
              key: "basic",
              label: "基本信息",
              children: (
                <Row gutter={16}>
                  <Col span={12}>
                    <Form.Item
                      name="project_number"
                      label="项目编号"
                      rules={[{ required: true, message: "请输入项目编号" }]}
                    >
                      <Input
                        placeholder="请输入项目编号"
                        disabled={Boolean(editingProject)}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      name="name"
                      label="项目名称"
                      rules={[{ required: true, message: "请输入项目名称" }]}
                    >
                      <Input placeholder="请输入项目名称" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      name="customer_id"
                      label="客户"
                      rules={[{ required: true, message: "请选择客户" }]}
                    >
                      <Select
                        placeholder="请选择客户"
                        options={customers.map((customer) => ({
                          value: customer.id,
                          label: customer.name,
                        }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="manager_id" label="项目负责人">
                      <Select
                        allowClear
                        placeholder="请选择项目负责人"
                        options={users.map((user) => ({
                          value: user.id,
                          label:
                            user.nickname || user.username || user.full_name,
                        }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      name="project_type"
                      label="项目类型"
                      rules={[{ required: true, message: "请选择项目类型" }]}
                    >
                      <Select
                        placeholder="请选择项目类型"
                        options={Object.values(projectTypes).map((value) => ({
                          value,
                          label: projectTypeLabels[value] || value,
                        }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      name="status"
                      label="状态"
                      rules={[{ required: true, message: "请选择状态" }]}
                    >
                      <Select
                        placeholder="请选择状态"
                        options={Object.values(projectStatuses).map(
                          (value) => ({
                            value,
                            label: projectStatusLabels[value] || value,
                          }),
                        )}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={24}>
                    <Form.Item name="description" label="项目描述">
                      <Input.TextArea rows={4} placeholder="项目描述" />
                    </Form.Item>
                  </Col>
                </Row>
              ),
            },
            {
              key: "relations",
              label: "关联对象",
              children: (
                <Row gutter={16}>
                  <Col span={24}>
                    <Form.Item name="product_ids" label="关联产品">
                      <Select
                        mode="multiple"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="请选择关联产品"
                        options={products.map((product) => ({
                          value: product.id,
                          label: `${product.product_number} ${product.product_name}`,
                        }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={24}>
                    <Form.Item name="mold_ids" label="关联模具">
                      <Select
                        mode="multiple"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="请选择关联模具"
                        options={molds.map((mold) => ({
                          value: mold.id,
                          label: `${mold.mold_number} ${mold.mold_name}`,
                        }))}
                      />
                    </Form.Item>
                  </Col>
                </Row>
              ),
            },
            {
              key: "schedule",
              label: "计划",
              children: (
                <Row gutter={16}>
                  <Col span={12}>
                    <Form.Item name="planned_start_date" label="计划开始时间">
                      <DatePicker showTime style={{ width: "100%" }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="planned_end_date" label="计划结束时间">
                      <DatePicker showTime style={{ width: "100%" }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="actual_start_date" label="实际开始时间">
                      <DatePicker showTime style={{ width: "100%" }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="actual_end_date" label="实际结束时间">
                      <DatePicker showTime style={{ width: "100%" }} />
                    </Form.Item>
                  </Col>
                </Row>
              ),
            },
          ]}
        />
      </Form>
    );
  },
);

ProjectForm.displayName = "ProjectForm";
