import { memo, useState, useEffect } from "react";
import {
  Drawer,
  Form,
  Input,
  Select,
  Row,
  Col,
  Button,
  Space,
  Upload,
  Image,
  DatePicker,
  InputNumber,
  Switch,
  Tabs,
  Modal,
} from "antd";
import { UploadOutlined, DeleteOutlined } from "@ant-design/icons";

const { confirm } = Modal;
import dayjs from "dayjs";
import type { Mold } from "../../../api/slice/mold/types";
import { moldService } from "../../../api/slice/mold";

const { Option } = Select;

interface MoldFormProps {
  visible: boolean;
  editingMold: Mold | null;
  customers: any[];
  products: any[];
  plastics: any[];
  steels: any[];
  quotations: any[];
  onClose: () => void;
  onSubmit: (values: any, productIds: string[]) => Promise<void>;
  onDelete?: (id: string) => void;
}

export const MoldForm = memo(
  ({
    visible,
    editingMold,
    customers,
    products,
    plastics,
    steels,
    quotations,
    onClose,
    onSubmit,
    onDelete,
  }: MoldFormProps) => {
    const [form] = Form.useForm();
    const [imageUrl, setImageUrl] = useState<string | null>(null);

    // 枚举值状态
    const [moldStatuses, setMoldStatuses] = useState<string[]>([]);
    const [requirementLevels, setRequirementLevels] = useState<string[]>([]);
    const [runnerTypes, setRunnerTypes] = useState<string[]>([]);
    const [gateTypes, setGateTypes] = useState<string[]>([]);
    const [hotRunnerTypes, setHotRunnerTypes] = useState<string[]>([]);

    useEffect(() => {
      // 获取枚举值
      const fetchEnums = async () => {
        try {
          const [statuses, levels, runners, gates, hotRunners] =
            await Promise.all([
              moldService.getStatuses(),
              moldService.getRequirementLevels(),
              moldService.getRunnerTypes(),
              moldService.getGateTypes(),
              moldService.getHotRunnerTypes(),
            ]);

          setMoldStatuses(statuses);
          setRequirementLevels(levels);
          setRunnerTypes(runners);
          setGateTypes(gates);
          setHotRunnerTypes(hotRunners);
        } catch (error) {
          console.error("Failed to fetch enums:", error);
        }
      };

      fetchEnums();
    }, []);

    useEffect(() => {
      if (visible) {
        if (editingMold) {
          // 查找该模具关联的产品ID列表
          const relatedProductIds = products
            .filter((p) => p.mold_id === editingMold.id)
            .map((p) => p.id);

          // 处理日期字段转换
          const formData = {
            ...editingMold,
            product_ids: relatedProductIds,
            project_start_date: editingMold.project_start_date
              ? dayjs(editingMold.project_start_date)
              : null,
            planned_delivery_date: editingMold.planned_delivery_date
              ? dayjs(editingMold.planned_delivery_date)
              : null,
            actual_delivery_date: editingMold.actual_delivery_date
              ? dayjs(editingMold.actual_delivery_date)
              : null,
            mold_transfer_date: editingMold.mold_transfer_date
              ? dayjs(editingMold.mold_transfer_date)
              : null,
            last_maintenance_date: editingMold.last_maintenance_date
              ? dayjs(editingMold.last_maintenance_date)
              : null,
          };

          form.setFieldsValue(formData);
          // 设置图片预览
          if (editingMold.image_data) {
            setImageUrl(`data:image/jpeg;base64,${editingMold.image_data}`);
          } else {
            setImageUrl(null);
          }
        } else {
          form.resetFields();
          setImageUrl(null);
        }
      }
    }, [visible, editingMold, products, form]);

    const handleClose = () => {
      form.resetFields();
      setImageUrl(null);
      onClose();
    };

    const onFinish = async (values: any) => {
      try {
        console.log("=== 开始提交表单 ===");
        console.log("表单数据:", values);

        // 处理图片数据
        let imageData = null;
        if (imageUrl && imageUrl.startsWith("data:")) {
          // 从 base64 数据 URL 中提取 base64 字符串
          imageData = imageUrl.split(",")[1];
        }

        // 处理日期字段格式化
        const { product_ids, ...moldData } = values;
        const submitData = {
          ...moldData,
          image_data: imageData,
          // 将dayjs对象转换为ISO字符串
          project_start_date: values.project_start_date
            ? values.project_start_date.toISOString()
            : null,
          planned_delivery_date: values.planned_delivery_date
            ? values.planned_delivery_date.toISOString()
            : null,
          actual_delivery_date: values.actual_delivery_date
            ? values.actual_delivery_date.toISOString()
            : null,
          mold_transfer_date: values.mold_transfer_date
            ? values.mold_transfer_date.toISOString()
            : null,
          last_maintenance_date: values.last_maintenance_date
            ? values.last_maintenance_date.toISOString()
            : null,
        };

        await onSubmit(submitData, product_ids || []);
        handleClose();
      } catch (e) {
        console.error("提交失败:", e);
      }
    };

    // 处理图片上传
    const handleImageUpload = (file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setImageUrl(result);
        form.setFieldsValue({ image_data: result.split(",")[1] });
      };
      reader.readAsDataURL(file);
      return false; // 阻止默认上传行为
    };

    // 删除图片
    const handleRemoveImage = () => {
      setImageUrl(null);
      form.setFieldsValue({ image_data: null });
    };

    // 删除模具
    const handleDelete = () => {
      if (editingMold && onDelete) {
        confirm({
          title: "确定要删除此模具吗？",
          content: "此操作无法撤销。",
          onOk: async () => {
            onDelete(editingMold.id);
            handleClose();
          },
        });
      }
    };

    return (
      <Drawer
        title={editingMold ? "编辑模具" : "添加模具"}
        width={900}
        onClose={handleClose}
        open={visible}
        styles={{ body: { paddingBottom: 80 } }}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={handleClose}>取消</Button>
            {editingMold && onDelete && (
              <Button danger onClick={handleDelete}>
                删除
              </Button>
            )}
            <Button onClick={() => form.submit()} type="primary">
              提交
            </Button>
          </Space>
        }
      >
        <Form layout="vertical" form={form} onFinish={onFinish}>
          <Tabs defaultActiveKey="basic" type="card">
            {/* 基本信息选项卡 */}
            <Tabs.TabPane tab="基本信息" key="basic">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="customer_id"
                    label="客户"
                    rules={[{ required: true, message: "请选择客户" }]}
                  >
                    <Select
                      placeholder="请选择客户"
                      showSearch
                      optionFilterProp="children"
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
                    name="mold_name"
                    label="模具名称"
                    rules={[{ required: true, message: "请输入模具名称" }]}
                  >
                    <Input placeholder="请输入模具名称" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="mold_number"
                    label="模具编号"
                    rules={[{ required: true, message: "请输入模具编号" }]}
                  >
                    <Input placeholder="请输入模具编号" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="mold_year" label="模具年份">
                    <InputNumber
                      placeholder="例如：2025"
                      min={2000}
                      max={2100}
                      style={{ width: "100%" }}
                    />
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
                      {moldStatuses.map((status) => (
                        <Option key={status} value={status}>
                          {status}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="requirement_level" label="要求等级">
                    <Select placeholder="请选择要求等级" allowClear>
                      {requirementLevels.map((level) => (
                        <Option key={level} value={level}>
                          {level}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="location" label="位置">
                    <Input placeholder="请输入位置" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="mold_type" label="模具类型">
                    <Input placeholder="例如：注塑模具" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="quotation_id" label="关联报价单">
                    <Select
                      placeholder="请选择报价单"
                      allowClear
                      showSearch
                      optionFilterProp="children"
                    >
                      {quotations.map((quotation) => (
                        <Option key={quotation.id} value={quotation.id}>
                          {quotation.quotation_number} - {quotation.title}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="is_active"
                    label="是否激活"
                    valuePropName="checked"
                  >
                    <Switch />
                  </Form.Item>
                </Col>
              </Row>
            </Tabs.TabPane>

            {/* 规格参数选项卡 */}
            <Tabs.TabPane tab="规格参数" key="specifications">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="cavity_number" label="腔数">
                    <Input placeholder="例如：4" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="mold_life_shots" label="模具寿命(模次)">
                    <InputNumber
                      placeholder="例如：1000000"
                      min={0}
                      style={{ width: "100%" }}
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="mold_size" label="模具尺寸">
                    <Input placeholder="例如：500x300x400 mm" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="mold_material" label="模具材质">
                    <Input placeholder="例如：P20, H13, 718等" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="runner_type" label="流道类型">
                    <Select placeholder="请选择流道类型" allowClear>
                      {runnerTypes.map((type) => (
                        <Option key={type} value={type}>
                          {type}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="gate_type" label="浇口类型">
                    <Select placeholder="请选择浇口类型" allowClear>
                      {gateTypes.map((type) => (
                        <Option key={type} value={type}>
                          {type}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="gate_count" label="浇口数量">
                    <InputNumber
                      placeholder="例如：2"
                      min={0}
                      style={{ width: "100%" }}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="hot_runner_type" label="热流道类型">
                    <Select placeholder="请选择热流道类型" allowClear>
                      {hotRunnerTypes.map((type) => (
                        <Option key={type} value={type}>
                          {type}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            </Tabs.TabPane>

            {/* 材料信息选项卡 */}
            <Tabs.TabPane tab="材料信息" key="materials">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="steel_id" label="钢材材料">
                    <Select
                      placeholder="请选择钢材材料"
                      allowClear
                      showSearch
                      optionFilterProp="children"
                    >
                      {steels.map((steel) => (
                        <Option key={steel.id} value={steel.id}>
                          {steel.material_name} ({steel.material_code})
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="plastic_id" label="塑料材料">
                    <Select
                      placeholder="请选择塑料材料"
                      allowClear
                      showSearch
                      optionFilterProp="children"
                    >
                      {plastics.map((plastic) => (
                        <Option key={plastic.id} value={plastic.id}>
                          {plastic.material_name} ({plastic.material_code})
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            </Tabs.TabPane>

            {/* 产品关联选项卡 */}
            <Tabs.TabPane tab="产品关联" key="products">
              <Row gutter={16}>
                <Col span={24}>
                  <Form.Item name="product_ids" label="关联产品">
                    <Select
                      mode="multiple"
                      placeholder="请选择该模具生产的产品"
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
            </Tabs.TabPane>

            {/* 日期管理选项卡 */}
            <Tabs.TabPane tab="日期管理" key="dates">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="project_start_date" label="立项日期">
                    <DatePicker
                      style={{ width: "100%" }}
                      placeholder="选择立项日期"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="planned_delivery_date" label="计划交付日期">
                    <DatePicker
                      style={{ width: "100%" }}
                      placeholder="选择计划交付日期"
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="actual_delivery_date" label="实际交付日期">
                    <DatePicker
                      style={{ width: "100%" }}
                      placeholder="选择实际交付日期"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="mold_transfer_date" label="移模日期">
                    <DatePicker
                      style={{ width: "100%" }}
                      placeholder="选择移模日期"
                    />
                  </Form.Item>
                </Col>
              </Row>
            </Tabs.TabPane>

            {/* 维护信息选项卡 */}
            <Tabs.TabPane tab="维护信息" key="maintenance">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="maintenance_cycle" label="维护周期(天)">
                    <InputNumber
                      placeholder="例如：30"
                      min={0}
                      style={{ width: "100%" }}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="last_maintenance_date" label="上次维护日期">
                    <DatePicker
                      style={{ width: "100%" }}
                      placeholder="选择上次维护日期"
                    />
                  </Form.Item>
                </Col>
              </Row>
            </Tabs.TabPane>

            {/* 成本信息选项卡 */}
            <Tabs.TabPane tab="成本信息" key="costs">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="estimated_cost" label="预估成本">
                    <InputNumber
                      placeholder="请输入预估成本"
                      min={0}
                      precision={2}
                      style={{ width: "100%" }}
                      addonAfter="元"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="actual_cost" label="实际成本">
                    <InputNumber
                      placeholder="请输入实际成本"
                      min={0}
                      precision={2}
                      style={{ width: "100%" }}
                      addonAfter="元"
                    />
                  </Form.Item>
                </Col>
              </Row>
            </Tabs.TabPane>

            {/* 技术和图片选项卡 */}
            <Tabs.TabPane tab="技术文件" key="technical">
              <Row gutter={16}>
                <Col span={24}>
                  <Form.Item name="technical_requirements" label="技术要求">
                    <Input.TextArea
                      rows={4}
                      placeholder="请输入技术要求和规格"
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={24}>
                  <Form.Item name="image_data" label="模具图片">
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      {imageUrl ? (
                        <>
                          <Image
                            width={120}
                            height={120}
                            src={imageUrl}
                            style={{ objectFit: "cover", borderRadius: 4 }}
                          />
                          <Button
                            type="text"
                            icon={<DeleteOutlined />}
                            onClick={handleRemoveImage}
                            danger
                          >
                            删除图片
                          </Button>
                        </>
                      ) : (
                        <Upload
                          beforeUpload={handleImageUpload}
                          showUploadList={false}
                          accept="image/*"
                        >
                          <Button icon={<UploadOutlined />}>
                            上传模具图片
                          </Button>
                        </Upload>
                      )}
                    </div>
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={24}>
                  <Form.Item name="notes" label="备注">
                    <Input.TextArea rows={4} placeholder="附加说明和备注信息" />
                  </Form.Item>
                </Col>
              </Row>
            </Tabs.TabPane>
          </Tabs>
        </Form>
      </Drawer>
    );
  },
);

MoldForm.displayName = "MoldForm";
