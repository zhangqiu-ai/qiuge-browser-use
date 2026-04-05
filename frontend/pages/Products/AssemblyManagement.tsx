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
  InputNumber,
  Modal,
  Select,
  Row,
  Col,
  Card as AntdCard,
  Tag,
  Divider,
  Switch,
} from "antd";
import type { TableProps } from "antd";
import {
  AppstoreOutlined,
  UnorderedListOutlined,
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
  MinusCircleOutlined,
} from "@ant-design/icons";
import { useAssemblyStore } from "../../stores/slice/useAssemblyStore";
import { useProductsStore } from "../../stores/slice/useProductsStore";
import { ProductInfoDisplay } from "../../components";
import { Assembly } from "../../api/slice/assembly/types";
import type { Key } from "react";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../components/slice/modalViewport";

const { Option } = Select;
const { confirm } = Modal;

export const AssemblyManagement = memo(() => {
  const {
    assemblies,
    count,
    isLoading,
    error,
    fetchAssemblies,
    createAssembly,
    deleteAssembly,
    queryParams,
  } = useAssemblyStore();
  const { products, fetchProducts } = useProductsStore();

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingAssembly, setEditingAssembly] = useState<Assembly | null>(null);
  const [form] = Form.useForm();
  const [searchParent, setSearchParent] = useState("");
  const [searchChild, setSearchChild] = useState("");
  const [viewMode, setViewMode] = useState<"detail" | "group">("group");
  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);

  useEffect(() => {
    fetchAssemblies(queryParams);
    fetchProducts({ page: 1, size: 999 });
  }, [fetchAssemblies, fetchProducts, queryParams]);

  const showDrawer = (parentProductId: string | null) => {
    if (parentProductId) {
      // 找到该父产品下所有组装关系
      const relatedAssemblies = assemblies.filter(
        (a) => a.parent_product_id === parentProductId,
      );
      setEditingAssembly(relatedAssemblies[0] || null);
      form.setFieldsValue({
        parent_product_id: parentProductId,
        assembly_name: relatedAssemblies[0]?.assembly_name || "",
        assemblies: relatedAssemblies.map((item) => ({
          child_product_id: item.child_product_id,
          quantity: item.quantity,
          position: item.position,
          notes: item.notes,
        })),
      });
    } else {
      setEditingAssembly(null);
      form.resetFields();
    }
    setIsDrawerVisible(true);
  };

  const onDrawerClose = () => {
    setIsDrawerVisible(false);
    setEditingAssembly(null);
    form.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      const {
        parent_product_id,
        assembly_name,
        assemblies: childAssemblies,
      } = values;
      if (!editingAssembly) {
        // 新增时批量创建
        await Promise.all(
          childAssemblies.map((item: any) =>
            createAssembly({
              parent_product_id,
              child_product_id: item.child_product_id,
              assembly_name: assembly_name,
              quantity: item.quantity,
              position: item.position,
              notes: item.notes,
            }),
          ),
        );
      } else {
        // 编辑时：先删除该父产品下所有组装关系，再批量新增
        const relatedAssemblies = assemblies.filter(
          (a) => a.parent_product_id === parent_product_id,
        );
        await Promise.all(relatedAssemblies.map((a) => deleteAssembly(a.id)));
        await Promise.all(
          childAssemblies.map((item: any) =>
            createAssembly({
              parent_product_id,
              child_product_id: item.child_product_id,
              assembly_name: assembly_name,
              quantity: item.quantity,
              position: item.position,
              notes: item.notes,
            }),
          ),
        );
      }
      onDrawerClose();
    } catch (e) {
      // Error is already handled by the store
    }
  };

  const handleDelete = (id: string) => {
    confirm({
      title: "确定要删除此组装关系吗？",
      content: "此操作无法撤销。",
      onOk: async () => {
        try {
          await deleteAssembly(id);
        } catch (e) {
          // Error is already handled by the store
        }
      },
    });
  };

  const handleReset = () => {
    setSearchParent("");
    setSearchChild("");
    fetchAssemblies(queryParams);
  };

  const showProductDetail = (product: any) => {
    setSelectedProduct(product);
    setIsProductModalVisible(true);
  };

  // 分组数据
  const groupedData = useMemo(() => {
    if (viewMode === "detail") {
      // 过滤掉已删除的产品
      return assemblies.filter((assembly) => {
        const parentExists = products.some(
          (p) => p.id === assembly.parent_product_id,
        );
        const childExists = products.some(
          (p) => p.id === assembly.child_product_id,
        );
        return parentExists && childExists;
      });
    }

    const map = new Map();
    assemblies.forEach((item) => {
      // 过滤掉已删除的产品
      const parentExists = products.some(
        (p) => p.id === item.parent_product_id,
      );
      const childExists = products.some((p) => p.id === item.child_product_id);

      if (!parentExists || !childExists) {
        return; // 跳过无效的组装关系
      }

      if (!map.has(item.parent_product_id)) {
        map.set(item.parent_product_id, {
          parent_product_id: item.parent_product_id,
          assemblyDetails: [],
        });
      }
      map.get(item.parent_product_id).assemblyDetails.push(item);
    });
    return Array.from(map.values());
  }, [assemblies, viewMode, products]);

  // 明细模式 columns
  const detailColumns: TableProps<Assembly>["columns"] = [
    {
      title: (
        <>
          <AppstoreOutlined /> 父产品
        </>
      ),
      dataIndex: "parent_product_id",
      key: "parent_product_id",
      render: (id) => products.find((p) => p.id === id)?.product_name || id,
    },
    {
      title: (
        <>
          <UnorderedListOutlined /> 子产品
        </>
      ),
      dataIndex: "child_product_id",
      key: "child_product_id",
      render: (id) => {
        const product = products.find((p) => p.id === id);
        return product ? (
          <Tag
            color="blue"
            style={{ cursor: "pointer" }}
            onClick={() => showProductDetail(product)}
          >
            {product.product_name}
          </Tag>
        ) : (
          <Tag color="blue">{id}</Tag>
        );
      },
    },
    {
      title: <Tag color="cyan">组装名称</Tag>,
      dataIndex: "assembly_name",
      key: "assembly_name",
      render: (name) =>
        name ? (
          <Tag color="cyan">{name}</Tag>
        ) : (
          <span style={{ color: "#999" }}>未命名</span>
        ),
    },
    {
      title: <Tag color="green">数量</Tag>,
      dataIndex: "quantity",
      key: "quantity",
      render: (q) => <Tag color="green">{q}</Tag>,
    },
    {
      title: <Tag color="purple">装配位置</Tag>,
      dataIndex: "position",
      key: "position",
      render: (pos) => (pos ? <Tag color="purple">{pos}</Tag> : null),
    },
    {
      title: <Tag color="orange">备注</Tag>,
      dataIndex: "notes",
      key: "notes",
      render: (n) => (n ? <Tag color="orange">{n}</Tag> : null),
    },
    {
      title: "操作",
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Button
            icon={<EditOutlined />}
            type="link"
            onClick={() => showDrawer(record.parent_product_id)}
          >
            编辑
          </Button>
          <Button
            icon={<DeleteOutlined />}
            type="link"
            danger
            onClick={() => handleDelete(record.id)}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  // 分组模式 columns
  const groupColumns = [
    {
      title: (
        <>
          <AppstoreOutlined /> 父产品
        </>
      ),
      dataIndex: "parent_product_id",
      key: "parent_product_id",
      render: (id: string) => (
        <div>
          <span
            style={{ cursor: "pointer", fontWeight: 600, color: "#1677ff" }}
            onClick={() => showDrawer(id)}
            title="点击编辑该父产品的组装关系"
          >
            {products.find((p) => p.id === id)?.product_name || id}
          </span>
          {/* 显示该父产品下第一个组装关系的组装名称 */}
          {(() => {
            const firstAssembly = assemblies.find(
              (a) => a.parent_product_id === id,
            );
            return firstAssembly?.assembly_name ? (
              <div style={{ marginTop: 4 }}>
                <Tag color="cyan" style={{ fontSize: "12px" }}>
                  组装名称: {firstAssembly.assembly_name}
                </Tag>
              </div>
            ) : null;
          })()}
        </div>
      ),
    },
    {
      title: (
        <>
          <UnorderedListOutlined /> 子产品明细
        </>
      ),
      dataIndex: "assemblyDetails",
      key: "assemblyDetails",
      render: (details: Assembly[]) => (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {details.map((child: Assembly) => (
            <AntdCard
              size="small"
              key={child.id as Key}
              style={{ minWidth: 220, marginBottom: 8 }}
            >
              {(() => {
                const product = products.find(
                  (p) => p.id === child.child_product_id,
                );
                return product ? (
                  <Tag
                    color="blue"
                    style={{ fontWeight: 600, cursor: "pointer" }}
                    onClick={() => showProductDetail(product)}
                  >
                    {product.product_name}
                  </Tag>
                ) : (
                  <Tag color="blue" style={{ fontWeight: 600 }}>
                    {child.child_product_id}
                  </Tag>
                );
              })()}
              <Tag color="green">数量: {child.quantity}</Tag>
              {child.position && (
                <Tag color="purple">位置: {child.position}</Tag>
              )}
              {child.notes && <Tag color="orange">备注: {child.notes}</Tag>}
            </AntdCard>
          ))}
        </div>
      ),
    },
  ];

  if (error) {
    return <Alert message="错误" description={error} type="error" showIcon />;
  }

  return (
    <div style={{ padding: 24 }}>
      {/* 搜索和操作区域 */}
      <Row gutter={16} align="middle">
        <Col span={8}>
          <Select
            showSearch
            allowClear
            placeholder="选择父产品"
            value={searchParent || undefined}
            onChange={(v) => setSearchParent(v || "")}
            style={{ width: "100%" }}
            optionFilterProp="children"
          >
            {products.map((product) => (
              <Option key={product.id} value={product.id}>
                {product.product_name}
              </Option>
            ))}
          </Select>
        </Col>
        <Col span={8}>
          <Select
            showSearch
            allowClear
            placeholder="选择子产品"
            value={searchChild || undefined}
            onChange={(v) => setSearchChild(v || "")}
            style={{ width: "100%" }}
            optionFilterProp="children"
          >
            {products.map((product) => (
              <Option key={product.id} value={product.id}>
                {product.product_name}
              </Option>
            ))}
          </Select>
        </Col>
        <Col span={8} style={{ textAlign: "right" }}>
          <Space>
            <Button onClick={handleReset}>重置</Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              style={{ fontWeight: 600 }}
              onClick={() => showDrawer(null)}
            >
              添加组装关系
            </Button>
            <span style={{ marginLeft: 8 }}>
              <Switch
                checkedChildren={
                  <span>
                    <UnorderedListOutlined /> 明细
                  </span>
                }
                unCheckedChildren={
                  <span>
                    <AppstoreOutlined /> 分组
                  </span>
                }
                checked={viewMode === "detail"}
                onChange={(checked) =>
                  setViewMode(checked ? "detail" : "group")
                }
              />
            </span>
          </Space>
        </Col>
      </Row>
      <Divider style={{ margin: "16px 0 0 0" }} />
      <Spin spinning={isLoading}>
        <Table
          columns={viewMode === "detail" ? detailColumns : groupColumns}
          dataSource={groupedData}
          rowKey={viewMode === "detail" ? "id" : "parent_product_id"}
          pagination={{
            current: queryParams.page,
            pageSize: queryParams.size,
            total: count,
            showSizeChanger: true,
          }}
          style={{ background: "#fff", borderRadius: 6 }}
        />
      </Spin>
      <Drawer
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingAssembly ? "编辑组装关系" : "添加组装关系"}
          </div>
        }
        width={600}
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
          <Form.Item
            name="parent_product_id"
            label={<Tag color="blue">父产品</Tag>}
            rules={[{ required: true, message: "请选择父产品" }]}
          >
            <Select placeholder="请选择父产品">
              {products.map((product) => (
                <Option key={product.id} value={product.id}>
                  {product.product_name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="assembly_name"
            label={<Tag color="cyan">组装名称</Tag>}
          >
            <Input placeholder="如：主装配、子装配" />
          </Form.Item>
          <Form.List name="assemblies">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <Row gutter={8} key={String(field.key)} align="middle">
                    <Col span={8}>
                      <Form.Item
                        {...field}
                        name={[field.name, "child_product_id"]}
                        rules={[{ required: true, message: "请选择子产品" }]}
                        label={
                          field.name === 0 ? (
                            <Tag color="green">子产品</Tag>
                          ) : (
                            ""
                          )
                        }
                      >
                        <Select placeholder="请选择子产品">
                          {products.map((product) => (
                            <Option key={product.id} value={product.id}>
                              {product.product_name}
                            </Option>
                          ))}
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col span={4}>
                      <Form.Item
                        {...field}
                        name={[field.name, "quantity"]}
                        rules={[{ required: true, message: "请输入数量" }]}
                        label={
                          field.name === 0 ? <Tag color="green">数量</Tag> : ""
                        }
                      >
                        <InputNumber min={1} style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                    <Col span={5}>
                      <Form.Item
                        {...field}
                        name={[field.name, "position"]}
                        label={
                          field.name === 0 ? (
                            <Tag color="purple">装配位置</Tag>
                          ) : (
                            ""
                          )
                        }
                      >
                        <Input placeholder="如：A1、B2" />
                      </Form.Item>
                    </Col>
                    <Col span={5}>
                      <Form.Item
                        {...field}
                        name={[field.name, "notes"]}
                        label={
                          field.name === 0 ? <Tag color="orange">备注</Tag> : ""
                        }
                      >
                        <Input.TextArea rows={1} />
                      </Form.Item>
                    </Col>
                    <Col span={2} style={{ textAlign: "center" }}>
                      {fields.length > 1 && (
                        <MinusCircleOutlined
                          style={{ color: "red" }}
                          onClick={() => remove(field.name)}
                        />
                      )}
                    </Col>
                  </Row>
                ))}
                <Form.Item>
                  <Button
                    type="dashed"
                    onClick={() => add()}
                    block
                    icon={<PlusOutlined />}
                  >
                    添加子产品
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>
        </Form>
      </Drawer>

      {/* 产品详情 Modal */}
      <Modal
        title="产品详情"
        open={isProductModalVisible}
        onCancel={() => setIsProductModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setIsProductModalVisible(false)}>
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
    </div>
  );
});
