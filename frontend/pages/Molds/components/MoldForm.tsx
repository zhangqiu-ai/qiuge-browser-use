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
  DatePicker,
  InputNumber,
  Switch,
  Tabs,
  Modal,
} from "@/components/ui/antCompat";

const { confirm } = Modal;
import dayjs from "dayjs";
import type { Mold, MoldImage } from "../../../api/slice/mold/types";
import { moldService } from "../../../api/slice/mold";
import { ImageListUploader } from "../../../components/ImageListUploader";
import {
  constrainedFormDrawerStyles,
  formOverlayTitleTextStyle,
  overlayActionButtonStyle,
} from "../../../components/slice/modalViewport";
import { MoldVersionPanel } from "./VersionHistoryModal";

const { Option } = Select;

// 中文标签映射
const STATUS_LABELS: Record<string, string> = {
  planning: "规划中",
  in_progress: "进行中",
  completed: "已完成",
  delivered: "已交付",
  scrapped: "已报废",
};

const REQUIREMENT_LEVEL_LABELS: Record<string, string> = {
  high: "高",
  medium: "中",
  low: "低",
};

const RUNNER_TYPE_LABELS: Record<string, string> = {
  cold_runner: "冷流道",
  hot_runner: "热流道",
};

const GATE_TYPE_LABELS: Record<string, string> = {
  sprue_gate: "直浇口",
  pin_point_gate: "点浇口",
  submarine_gate: "潜伏式浇口",
  edge_gate: "侧浇口",
  fan_gate: "扇形浇口",
  other: "其他",
};

const HOT_RUNNER_TYPE_LABELS: Record<string, string> = {
  valve: "针阀式",
  sequence: "顺序式",
  pin_point: "点浇口式",
  open: "开放式",
  other: "其他",
};

interface MoldFormProps {
  visible: boolean;
  editingMold: Mold | null;
  form?: any;
  variant?: "drawer" | "embedded";
  customers: any[];
  products: any[];
  plastics: any[];
  steels: any[];
  quotations: any[];
  onClose: () => void;
  onSubmit: (values: any, productIds: string[]) => Promise<void>;
  onDelete?: (id: string) => void;
  onSubmitSuccess?: () => void;
  onVersionChanged?: () => void;
}

export const MoldForm = memo(
  ({
    visible,
    editingMold,
    form: providedForm,
    variant = "drawer",
    customers,
    products,
    plastics,
    steels,
    quotations,
    onClose,
    onSubmit,
    onDelete,
    onSubmitSuccess,
    onVersionChanged,
  }: MoldFormProps) => {
    const [innerForm] = Form.useForm();
    const form = providedForm || innerForm;
    const isEmbedded = variant === "embedded";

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

          // 处理图片数据：优先使用 images 数组，如果只有 image_data 则转换为数组格式
          let imagesData: MoldImage[] = [];
          if (editingMold.images && editingMold.images.length > 0) {
            imagesData = editingMold.images;
          } else if (editingMold.image_data) {
            // 向后兼容：将单张图片转换为数组格式
            imagesData = [
              {
                name: `mold_image_${editingMold.id}.jpg`,
                base64: `data:image/jpeg;base64,${editingMold.image_data}`,
                type: "image/jpeg",
                size: 0,
              },
            ];
          }

          form.setFieldsValue({
            ...formData,
            images: imagesData,
          });
        } else {
          form.resetFields();
          form.setFieldsValue({ images: [] });
        }
      }
    }, [visible, editingMold, products, form]);

    const handleClose = () => {
      form.resetFields();
      onClose();
    };

    const onFinish = async (values: any) => {
      try {
        console.log("=== 开始提交表单 ===");
        console.log("表单数据:", values);

        // 处理日期字段格式化
        const { product_ids, images, ...moldData } = values;
        const submitData = {
          ...moldData,
          images: images || [], // 使用新的 images 数组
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
        if (isEmbedded) {
          onSubmitSuccess?.();
        } else {
          handleClose();
        }
      } catch (e) {
        console.error("提交失败:", e);
      }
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

    const formContent = (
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
              <Col span={24}>
                <Form.Item name="shared_info" label="共用信息">
                  <Input.TextArea rows={3} placeholder="请输入共用信息" />
                </Form.Item>
              </Col>
            </Row>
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
                        {STATUS_LABELS[status] || status}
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
                        {REQUIREMENT_LEVEL_LABELS[level] || level}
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
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="images"
                  label="模具图片"
                  valuePropName="value"
                  getValueFromEvent={(value) => value}
                >
                  <ImageListUploader max={12} />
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
                        {RUNNER_TYPE_LABELS[type] || type}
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
                        {GATE_TYPE_LABELS[type] || type}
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
                        {HOT_RUNNER_TYPE_LABELS[type] || type}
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
                  <Input.TextArea rows={4} placeholder="请输入技术要求和规格" />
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
          {editingMold ? (
            <Tabs.TabPane tab="版本" key="versions">
              <MoldVersionPanel
                mold={editingMold}
                onVersionRestored={() => void onVersionChanged?.()}
              />
            </Tabs.TabPane>
          ) : null}
        </Tabs>
      </Form>
    );

    if (isEmbedded) {
      return formContent;
    }

    return (
      <Drawer
        title={
          <div style={formOverlayTitleTextStyle}>
            {editingMold ? "编辑模具" : "添加模具"}
          </div>
        }
        width={900}
        onClose={handleClose}
        open={visible}
        styles={constrainedFormDrawerStyles}
        getContainer={false}
        maskClosable={false}
        extra={
          <Space>
            <Button onClick={handleClose} style={overlayActionButtonStyle}>
              取消
            </Button>
            {editingMold && onDelete && (
              <Button
                danger
                onClick={handleDelete}
                style={overlayActionButtonStyle}
              >
                删除
              </Button>
            )}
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
        {formContent}
      </Drawer>
    );
  },
);

MoldForm.displayName = "MoldForm";
