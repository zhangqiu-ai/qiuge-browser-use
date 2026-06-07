import { memo, useMemo, type ReactNode } from "react";
import { Form, Input, Select, Row, Col, InputNumber, Switch, Tabs } from "@/components/ui/antCompat";
import { JsonFieldEditor, DesignFilesEditor } from "./";
import { ImageListUploader } from "../../../components/ImageListUploader";
import { normalizeProductStatusOptions } from "../../../common/constants/productStatus";

const { Option } = Select;
const { TabPane } = Tabs;
const { TextArea } = Input;

interface ProductFormTabsProps {
  customers: any[];
  molds: any[];
  plastics: any[];
  quotations: any[];
  productStatuses: Record<string, string>;
  specifications: Record<string, any>;
  onSpecificationsChange: (value: Record<string, any>) => void;
  technicalParameters: Record<string, any>;
  onTechnicalParametersChange: (value: Record<string, any>) => void;
  packagingInfo: Record<string, any>;
  onPackagingInfoChange: (value: Record<string, any>) => void;
  designFiles: Array<{
    name: string;
    type: string;
    url: string;
    description?: string;
    version?: string;
    size?: string;
  }>;
  onDesignFilesChange: (
    value: Array<{
      name: string;
      type: string;
      url: string;
      description?: string;
      version?: string;
      size?: string;
    }>,
  ) => void;
  attributes: Record<string, any>;
  onAttributesChange: (value: Record<string, any>) => void;
  versionPanel?: ReactNode;
}

export const ProductFormTabs = memo(
  ({
    customers,
    molds,
    plastics,
    quotations,
    productStatuses,
    specifications,
    onSpecificationsChange,
    technicalParameters,
    onTechnicalParametersChange,
    packagingInfo,
    onPackagingInfoChange,
    designFiles,
    onDesignFilesChange,
    attributes,
    onAttributesChange,
    versionPanel,
  }: ProductFormTabsProps) => {
    const statusOptions = useMemo(
      () => normalizeProductStatusOptions(productStatuses),
      [productStatuses],
    );

    return (
      <Tabs defaultActiveKey="1">
        <TabPane tab="基本信息" key="1">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="product_number"
                label="产品编号"
                rules={[
                  {
                    required: true,
                    message: "请输入产品编号",
                  },
                ]}
              >
                <Input placeholder="请输入产品编号" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="product_name"
                label="产品名称"
                rules={[{ required: true, message: "请输入产品名称" }]}
              >
                <Input placeholder="请输入产品名称" />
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
                name="product_type"
                label="产品类型"
                rules={[{ required: true, message: "请输入产品类型" }]}
              >
                <Input placeholder="例如：电子零件、外壳" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="quotation_id" label="报价单">
                <Select
                  placeholder="选择报价单"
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
              <Form.Item name="mold_id" label="模具">
                <Select
                  placeholder="选择模具"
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
              <Form.Item name="plastic_id" label="塑料材料">
                <Select
                  placeholder="选择塑料材料"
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
            <Col span={12}>
              <Form.Item name="status" label="状态">
                <Select placeholder="选择状态">
                  {statusOptions.map((option) => (
                    <Option key={option.code} value={option.code}>
                      {option.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="images"
                label="产品图片"
                valuePropName="value"
                getValueFromEvent={(value) => value}
              >
                <ImageListUploader max={12} />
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
        </TabPane>
        <TabPane tab="产品规格" key="3">
          <JsonFieldEditor
            title="产品规格"
            value={specifications}
            onChange={onSpecificationsChange}
            valueTypes={["string", "number", "boolean", "object"]}
          />
        </TabPane>
        <TabPane tab="生产与成本" key="2">
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="production_cycle" label="生产周期（天）">
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="例如：30"
                  min={0}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="min_order_quantity" label="最小订单数量">
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="例如：1000"
                  min={0}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="annual_demand" label="年需求量">
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="例如：100000"
                  min={0}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="unit_cost" label="单位成本">
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="例如：12.50"
                  precision={2}
                  min={0}
                  addonAfter="元"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="target_price" label="目标价格">
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="例如：15.00"
                  precision={2}
                  min={0}
                  addonAfter="元"
                />
              </Form.Item>
            </Col>
          </Row>
        </TabPane>
        <TabPane tab="技术参数" key="4">
          <JsonFieldEditor
            title="技术参数"
            value={technicalParameters}
            onChange={onTechnicalParametersChange}
            valueTypes={["string", "number", "boolean", "object"]}
          />
        </TabPane>

        <TabPane tab="包装信息" key="5">
          <JsonFieldEditor
            title="包装信息"
            value={packagingInfo}
            onChange={onPackagingInfoChange}
            valueTypes={["string", "number", "boolean", "object"]}
          />
        </TabPane>

        <TabPane tab="设计文件" key="6">
          <DesignFilesEditor
            value={designFiles}
            onChange={onDesignFilesChange}
          />
        </TabPane>

        <TabPane tab="质量与备注" key="7">
          <Form.Item name="quality_requirements" label="质量要求">
            <TextArea rows={4} placeholder="请输入质量要求" />
          </Form.Item>
          <Form.Item name="notes" label="备注">
            <TextArea rows={4} placeholder="请输入备注信息" />
          </Form.Item>
        </TabPane>

        <TabPane tab="自定义属性" key="8">
          <JsonFieldEditor
            title="自定义属性"
            value={attributes}
            onChange={onAttributesChange}
            placeholder='{"自定义字段1": "值1", "自定义字段2": "值2"}'
          />
        </TabPane>

        {versionPanel ? (
          <TabPane tab="版本" key="9">
            {versionPanel}
          </TabPane>
        ) : null}
      </Tabs>
    );
  },
);

ProductFormTabs.displayName = "ProductFormTabs";
