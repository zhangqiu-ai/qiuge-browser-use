import { memo } from "react";
import {
  Button,
  Descriptions,
  Space,
  Tabs,
  Tag,
} from "../../../components/ui/antCompat";
import type { Project } from "../../../api/slice/project/types";
import type { Customer } from "../../../api/slice/customer/types";
import type { Product } from "../../../api/slice/product/types";
import type { Mold } from "../../../api/slice/mold/types";
import type { User } from "../../../api/slice/user/types";
import {
  projectStatusColors,
  projectStatusLabels,
  projectTypeLabels,
} from "../../../common/constants/project";

interface ProjectInfoPanelProps {
  project: Project;
  customers: Customer[];
  users: User[];
  relatedProducts: Product[];
  relatedMolds: Mold[];
  onOpenProduct: (product: Product) => void;
  onOpenMold: (mold: Mold) => void;
}

const formatDateTime = (value?: string | null) =>
  value ? new Date(value).toLocaleString("zh-CN") : "未设置";

export const ProjectInfoPanel = memo(
  ({
    project,
    customers,
    users,
    relatedProducts,
    relatedMolds,
    onOpenProduct,
    onOpenMold,
  }: ProjectInfoPanelProps) => {
    const customer =
      customers.find((item) => item.id === project.customer_id) || null;
    const manager =
      users.find((item) => item.id === project.manager_id) || null;

    return (
      <Tabs
        defaultActiveKey="overview"
        items={[
          {
            key: "overview",
            label: "基本信息",
            children: (
              <Descriptions bordered column={2} size="small">
                <Descriptions.Item label="项目编号">
                  {project.project_number}
                </Descriptions.Item>
                <Descriptions.Item label="项目名称">
                  {project.name}
                </Descriptions.Item>
                <Descriptions.Item label="客户">
                  {customer?.name || "未关联"}
                </Descriptions.Item>
                <Descriptions.Item label="项目负责人">
                  {manager?.nickname ||
                    manager?.username ||
                    manager?.full_name ||
                    "未设置"}
                </Descriptions.Item>
                <Descriptions.Item label="项目类型">
                  {projectTypeLabels[project.project_type] ||
                    project.project_type}
                </Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag color={projectStatusColors[project.status] || "default"}>
                    {projectStatusLabels[project.status] || project.status}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="计划开始时间">
                  {formatDateTime(project.planned_start_date)}
                </Descriptions.Item>
                <Descriptions.Item label="计划结束时间">
                  {formatDateTime(project.planned_end_date)}
                </Descriptions.Item>
                <Descriptions.Item label="实际开始时间">
                  {formatDateTime(project.actual_start_date)}
                </Descriptions.Item>
                <Descriptions.Item label="实际结束时间">
                  {formatDateTime(project.actual_end_date)}
                </Descriptions.Item>
                <Descriptions.Item label="项目描述" span={2}>
                  {project.description || "无"}
                </Descriptions.Item>
              </Descriptions>
            ),
          },
          {
            key: "relations",
            label: "关联对象",
            children: (
              <Descriptions bordered column={1} size="small">
                <Descriptions.Item label="关联产品">
                  {relatedProducts.length > 0 ? (
                    <Space wrap size={[8, 8]}>
                      {relatedProducts.map((product) => (
                        <Button
                          key={product.id}
                          type="link"
                          size="small"
                          onClick={() => onOpenProduct(product)}
                          style={{ paddingInline: 0 }}
                        >
                          {product.product_number} {product.product_name}
                        </Button>
                      ))}
                    </Space>
                  ) : (
                    "无关联产品"
                  )}
                </Descriptions.Item>
                <Descriptions.Item label="关联模具">
                  {relatedMolds.length > 0 ? (
                    <Space wrap size={[8, 8]}>
                      {relatedMolds.map((mold) => (
                        <Button
                          key={mold.id}
                          type="link"
                          size="small"
                          onClick={() => onOpenMold(mold)}
                          style={{ paddingInline: 0 }}
                        >
                          {mold.mold_number} {mold.mold_name}
                        </Button>
                      ))}
                    </Space>
                  ) : (
                    "无关联模具"
                  )}
                </Descriptions.Item>
              </Descriptions>
            ),
          },
          {
            key: "system",
            label: "系统信息",
            children: (
              <Descriptions bordered column={2} size="small">
                <Descriptions.Item label="创建时间">
                  {formatDateTime(project.created_at)}
                </Descriptions.Item>
                <Descriptions.Item label="更新时间">
                  {formatDateTime(project.updated_at)}
                </Descriptions.Item>
              </Descriptions>
            ),
          },
        ]}
      />
    );
  },
);

ProjectInfoPanel.displayName = "ProjectInfoPanel";
