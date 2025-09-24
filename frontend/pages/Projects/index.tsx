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
  Select,
  Row,
  Col,
  Modal,
  DatePicker,
  Tag,
} from "antd";
import type { TableProps } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useProjectsStore } from "../../stores/slice/useProjectsStore";
import { useCustomerStore } from "../../stores/slice/useCustomerStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { useMoldsStore } from "../../stores/slice/useMoldsStore";
import { ProductInfoDisplay, MoldInfoDisplay } from "../../components";
import { Project } from "../../api/slice/project/types";
import { Product } from "../../api/slice/product/types";
import { Mold } from "../../api/slice/mold/types";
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
  const { products, fetchProducts } = useProductsStore();
  const { molds, fetchMolds } = useMoldsStore();
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [form] = Form.useForm();
  const [searchText, setSearchText] = useState("");
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
    null,
  );
  const [isProductInfoModalVisible, setIsProductInfoModalVisible] =
    useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isMoldInfoModalVisible, setIsMoldInfoModalVisible] = useState(false);
  const [selectedMold, setSelectedMold] = useState<Mold | null>(null);

  useEffect(() => {
    fetchProjects(queryParams);
    fetchProjectStatuses();
    fetchProjectTypes();
    fetchCustomers({ page: 1, size: 999 });
    fetchProducts({ page: 1, size: 999 });
    fetchMolds({ page: 1, size: 999 });
  }, [
    fetchProjects,
    queryParams,
    fetchProjectStatuses,
    fetchProjectTypes,
    fetchCustomers,
    fetchProducts,
    fetchMolds,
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
      title: "确定要删除此项目吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        try {
          await deleteProject(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const handleSearch = useCallback(() => {
    fetchProjects({
      ...queryParams,
      project_number: searchText || undefined,
      name: searchText || undefined,
    });
  }, [searchText, queryParams, fetchProjects]);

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
    fetchProjects(queryParams);
  };

  const handleCleanupInvalidReferences = async () => {
    try {
      // 这里可以调用后端API来清理无效的引用
      // 暂时先刷新数据
      await fetchProjects(queryParams);
      await fetchProducts({ page: 1, size: 999 });
      await fetchMolds({ page: 1, size: 999 });
    } catch (e) {
      console.error("清理无效引用失败:", e);
    }
  };

  const handleProductInfoClick = (product: Product) => {
    setSelectedProduct(product);
    setIsProductInfoModalVisible(true);
  };

  const handleProductInfoModalClose = () => {
    setIsProductInfoModalVisible(false);
    setSelectedProduct(null);
  };

  const handleMoldInfoClick = (mold: Mold) => {
    setSelectedMold(mold);
    setIsMoldInfoModalVisible(true);
  };

  const handleMoldInfoModalClose = () => {
    setIsMoldInfoModalVisible(false);
    setSelectedMold(null);
  };

  const columns: TableProps<Project>["columns"] = [
    {
      title: "项目编号",
      dataIndex: "project_number",
      key: "project_number",
    },
    { title: "项目名称", dataIndex: "name", key: "name" },
    { title: "项目类型", dataIndex: "project_type", key: "project_type" },
    { title: "状态", dataIndex: "status", key: "status" },
    {
      title: "关联产品",
      key: "products",
      render: (_, record) => {
        if (!record.product_ids || record.product_ids.length === 0) {
          return <span style={{ color: "#999" }}>无关联产品</span>;
        }

        // 过滤掉已删除的产品
        const validProductIds = record.product_ids.filter((productId) =>
          products.some((p) => p.id === productId),
        );

        if (validProductIds.length === 0) {
          return <span style={{ color: "#999" }}>无关联产品</span>;
        }

        return (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {validProductIds.map((productId) => {
              const product = products.find((p) => p.id === productId);
              return product ? (
                <Tag
                  key={productId}
                  color="blue"
                  onClick={() => handleProductInfoClick(product)}
                  style={{ cursor: "pointer" }}
                >
                  {product.product_name}
                </Tag>
              ) : (
                <Tag key={productId} color="red">
                  {productId}
                </Tag>
              );
            })}
          </div>
        );
      },
    },
    {
      title: "关联模具",
      key: "molds",
      render: (_, record) => {
        if (!record.mold_ids || record.mold_ids.length === 0) {
          return <span style={{ color: "#999" }}>无关联模具</span>;
        }

        // 过滤掉已删除的模具
        const validMoldIds = record.mold_ids.filter((moldId) =>
          molds.some((m) => m.id === moldId),
        );

        if (validMoldIds.length === 0) {
          return <span style={{ color: "#999" }}>无关联模具</span>;
        }

        return (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {validMoldIds.map((moldId) => {
              const mold = molds.find((m) => m.id === moldId);
              return mold ? (
                <Tag
                  key={moldId}
                  color="green"
                  onClick={() => handleMoldInfoClick(mold)}
                  style={{ cursor: "pointer" }}
                >
                  {mold.mold_name}
                </Tag>
              ) : (
                <Tag key={moldId} color="red">
                  {moldId}
                </Tag>
              );
            })}
          </div>
        );
      },
    },
    {
      title: "操作",
      key: "action",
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
              placeholder="搜索项目编号或名称"
              allowClear
              value={searchText}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearch}
            />
          </Col>
          <Col span={8} style={{ textAlign: "right" }}>
            <Space>
              <Button onClick={handleReset}>重置</Button>
              <Button onClick={handleCleanupInvalidReferences} type="default">
                清理无效引用
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => showDrawer(null)}
              >
                添加项目
              </Button>
            </Space>
          </Col>
        </Row>
      </div>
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
        title={editingProject ? "编辑项目" : "添加项目"}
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
                name="project_number"
                label="项目编号"
                rules={[{ required: true, message: "请输入项目编号" }]}
              >
                <Input
                  placeholder="请输入项目编号"
                  disabled={!!editingProject}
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
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="customer_id"
                label="客户"
                rules={[{ required: true, message: "请选择客户" }]}
              >
                <Select placeholder="请选择客户" disabled={!!editingProject}>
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
                label="项目类型"
                rules={[{ required: true, message: "请选择项目类型" }]}
              >
                <Select placeholder="请选择项目类型">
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
                label="状态"
                rules={[{ required: true, message: "请选择状态" }]}
              >
                <Select placeholder="请选择状态">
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
            <Col span={24}>
              <Form.Item name="product_ids" label="关联产品">
                <Select
                  mode="multiple"
                  placeholder="请选择关联的产品"
                  allowClear
                  showSearch
                  optionFilterProp="children"
                >
                  {products.map((product) => (
                    <Option key={product.id} value={product.id}>
                      {product.product_name} ({product.product_number})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="mold_ids" label="关联模具">
                <Select
                  mode="multiple"
                  placeholder="请选择关联的模具"
                  allowClear
                  showSearch
                  optionFilterProp="children"
                >
                  {molds.map((mold) => (
                    <Option key={mold.id} value={mold.id}>
                      {mold.mold_name} ({mold.mold_number})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="planned_start_date" label="计划开始日期">
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="planned_end_date" label="计划结束日期">
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="description" label="项目描述">
                <Input.TextArea rows={4} placeholder="项目描述" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>

      {/* 产品详情 Modal */}
      <Modal
        title="产品详情"
        open={isProductInfoModalVisible}
        onCancel={handleProductInfoModalClose}
        footer={[
          <Button key="close" onClick={handleProductInfoModalClose}>
            关闭
          </Button>,
        ]}
        width={800}
      >
        {selectedProduct && (
          <ProductInfoDisplay
            product={selectedProduct}
            showBackButton={false}
          />
        )}
      </Modal>

      {/* 模具详情 Modal */}
      <Modal
        title="模具详情"
        open={isMoldInfoModalVisible}
        onCancel={handleMoldInfoModalClose}
        footer={[
          <Button key="close" onClick={handleMoldInfoModalClose}>
            关闭
          </Button>,
        ]}
        width={800}
      >
        {selectedMold && (
          <MoldInfoDisplay mold={selectedMold} showBackButton={false} />
        )}
      </Modal>
    </div>
  );
});
