import React, { useState, useMemo } from "react";
import { Modal, List, Input, Button, Empty, Avatar } from "antd";
import {
  UserOutlined,
  ToolOutlined,
  ProjectOutlined,
  DollarCircleOutlined,
  CheckSquareOutlined,
  AppstoreOutlined,
  ShopOutlined,
  BuildOutlined,
  ExperimentOutlined,
  EditOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import {
  getAllModelConfigs,
  getFieldLabel,
  formatFieldValue,
} from "../../../../config/modelStoreMapping";
import type { Message } from "../../../../stores/slice/useChatStore";
import {
  useCustomersStore,
  useMoldsStore,
  useProjectsStore,
  useQuotationsStore,
  useJobTasksStore,
  useProductsStore,
  useSuppliersStore,
  useSteelsStore,
  useMoldDevelopmentsStore,
  useMoldModificationsStore,
  usePositionsStore,
  useUsersStore,
} from "../../../../stores";
import { HighlightText } from "../../../../components/HighlightText";

const { Search } = Input;

/**
 * 图标映射
 */
const ICON_MAP: Record<string, React.ReactNode> = {
  UserOutlined: <UserOutlined />,
  ToolOutlined: <ToolOutlined />,
  ProjectOutlined: <ProjectOutlined />,
  DollarCircleOutlined: <DollarCircleOutlined />,
  CheckSquareOutlined: <CheckSquareOutlined />,
  AppstoreOutlined: <AppstoreOutlined />,
  ShopOutlined: <ShopOutlined />,
  BuildOutlined: <BuildOutlined />,
  ExperimentOutlined: <ExperimentOutlined />,
  EditOutlined: <EditOutlined />,
  TeamOutlined: <TeamOutlined />,
};

interface ReferenceSelectModalProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: (referenceMessage: Partial<Message>) => void;
}

export const ReferenceSelectModal: React.FC<ReferenceSelectModalProps> = ({
  visible,
  onCancel,
  onConfirm,
}) => {
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [loading, setLoading] = useState(false);

  const modelConfigs = getAllModelConfigs();

  // 获取当前选中模型的配置
  const currentModelConfig = useMemo(() => {
    return modelConfigs.find((config) => config.storeKey === selectedModel);
  }, [selectedModel, modelConfigs]);

  // 获取所有可能的 stores（在组件顶层调用 hooks）
  const customerStore = useCustomersStore();
  const moldsStore = useMoldsStore();
  const projectsStore = useProjectsStore();
  const quotationsStore = useQuotationsStore();
  const jobTasksStore = useJobTasksStore();
  const productsStore = useProductsStore();
  const suppliersStore = useSuppliersStore();
  const steelsStore = useSteelsStore();
  const moldDevelopmentsStore = useMoldDevelopmentsStore();
  const moldModificationsStore = useMoldModificationsStore();
  const positionsStore = usePositionsStore();
  const usersStore = useUsersStore();

  // 根据选中的模型返回对应的 store
  const currentStore = useMemo(() => {
    if (!currentModelConfig) return null;

    switch (currentModelConfig.storeKey) {
      case "customer":
        return customerStore;
      case "mold":
        return moldsStore;
      case "project":
        return projectsStore;
      case "quotation":
        return quotationsStore;
      case "jobTask":
        return jobTasksStore;
      case "product":
        return productsStore;
      case "supplier":
        return suppliersStore;
      case "steel":
        return steelsStore;
      case "moldDevelopment":
        return moldDevelopmentsStore;
      case "moldModification":
        return moldModificationsStore;
      case "position":
        return positionsStore;
      case "user":
        return usersStore;
      default:
        return null;
    }
  }, [
    currentModelConfig,
    customerStore,
    moldsStore,
    projectsStore,
    quotationsStore,
    jobTasksStore,
    productsStore,
    suppliersStore,
    steelsStore,
    moldDevelopmentsStore,
    moldModificationsStore,
    positionsStore,
    usersStore,
  ]);

  const currentData = useMemo(() => {
    if (!currentStore || !currentModelConfig) return [];
    const data = (currentStore as any)[currentModelConfig.dataKey] || [];

    // 搜索过滤
    if (!searchKeyword.trim()) return data;

    return data.filter((item: any) => {
      const searchValue =
        item[currentModelConfig.searchKey]?.toString().toLowerCase() || "";
      return searchValue.includes(searchKeyword.toLowerCase());
    });
  }, [currentStore, currentModelConfig, searchKeyword]);

  // 重置状态
  const resetState = () => {
    setSelectedModel("");
    setSearchKeyword("");
  };

  // 处理模型选择
  const handleModelSelect = async (modelKey: string) => {
    setSelectedModel(modelKey);
    setSearchKeyword("");

    // 获取数据
    const config = modelConfigs.find((c) => c.storeKey === modelKey);
    if (config) {
      setLoading(true);
      try {
        // 根据模型类型获取对应的 store
        let store: any = null;
        switch (modelKey) {
          case "customer":
            store = customerStore;
            break;
          case "mold":
            store = moldsStore;
            break;
          case "project":
            store = projectsStore;
            break;
          case "quotation":
            store = quotationsStore;
            break;
          case "jobTask":
            store = jobTasksStore;
            break;
          case "product":
            store = productsStore;
            break;
          case "supplier":
            store = suppliersStore;
            break;
          case "steel":
            store = steelsStore;
            break;
          case "moldDevelopment":
            store = moldDevelopmentsStore;
            break;
          case "moldModification":
            store = moldModificationsStore;
            break;
          case "position":
            store = positionsStore;
            break;
          case "user":
            store = usersStore;
            break;
          default:
            store = null;
        }

        // 如果数据为空，尝试获取数据
        if (
          store &&
          (!(store as any)[config.dataKey] ||
            (store as any)[config.dataKey].length === 0)
        ) {
          switch (modelKey) {
            case "customer":
              if (typeof store.fetchCustomers === "function")
                await store.fetchCustomers({ page: 1, size: 50 });
              break;
            case "mold":
              if (typeof store.fetchMolds === "function")
                await store.fetchMolds({ page: 1, size: 50 });
              break;
            case "project":
              if (typeof store.fetchProjects === "function")
                await store.fetchProjects({ page: 1, size: 50 });
              break;
            case "quotation":
              if (typeof store.fetchQuotations === "function")
                await store.fetchQuotations({ page: 1, size: 50 });
              break;
            case "jobTask":
              if (typeof store.fetchJobTasks === "function")
                await store.fetchJobTasks({ page: 1, size: 50 });
              break;
            case "product":
              if (typeof store.fetchProducts === "function")
                await store.fetchProducts({ page: 1, size: 50 });
              break;
            case "supplier":
              if (typeof store.fetchSuppliers === "function")
                await store.fetchSuppliers({ page: 1, size: 50 });
              break;
            case "steel":
              if (typeof store.fetchSteels === "function")
                await store.fetchSteels({ page: 1, size: 50 });
              break;
            case "moldDevelopment":
              if (typeof store.fetchMoldDevelopments === "function")
                await store.fetchMoldDevelopments({ page: 1, size: 50 });
              break;
            case "moldModification":
              if (typeof store.fetchMoldModifications === "function")
                await store.fetchMoldModifications({ page: 1, size: 50 });
              break;
            case "position":
              if (typeof store.fetchPositions === "function")
                await store.fetchPositions({ page: 1, size: 50 });
              break;
            case "user":
              if (typeof store.fetchUsers === "function")
                await store.fetchUsers({ page: 1, size: 50 });
              break;
          }
        }
      } catch (error) {
        console.error("获取数据失败:", error);
      } finally {
        setLoading(false);
      }
    }
  };

  // 处理数据选择 - 直接确认引用
  const handleDataSelect = (data: any) => {
    if (!currentModelConfig) return;

    const title = data[currentModelConfig.titleField] || "未知";
    const displayData: Record<string, any> = {};

    // 使用默认的卡片显示字段
    const defaultFields = currentModelConfig.cardFields;
    defaultFields.forEach((field) => {
      if (Object.prototype.hasOwnProperty.call(data, field)) {
        displayData[field] = data[field];
      }
    });

    const referenceMessage: Partial<Message> = {
      type: "reference",
      content: `引用了${currentModelConfig.storeName}: ${title}`,
      referenceType: selectedModel,
      referenceId: data.id,
      referenceSnapshot: {
        modelName: currentModelConfig.storeName,
        title,
        data: displayData,
        displayFields: defaultFields,
        timestamp: new Date().toISOString(),
      },
    };

    onConfirm(referenceMessage);
    resetState();
  };

  // 处理取消
  const handleCancel = () => {
    onCancel();
    resetState();
  };

  // 渲染紧凑模型列表
  const renderCompactModelList = () => (
    <List
      dataSource={modelConfigs}
      renderItem={(config) => (
        <List.Item
          style={{
            padding: "12px 16px",
            cursor: "pointer",
            borderRadius: 6,
            marginBottom: 8,
            border: "1px solid #f0f0f0",
            transition: "all 0.2s",
          }}
          onClick={() => handleModelSelect(config.storeKey)}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = config.color;
            e.currentTarget.style.backgroundColor = `${config.color}10`;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = "#f0f0f0";
            e.currentTarget.style.backgroundColor = "transparent";
          }}
        >
          <List.Item.Meta
            avatar={
              <Avatar
                size="small"
                style={{ backgroundColor: config.color }}
                icon={ICON_MAP[config.icon] || <UserOutlined />}
              />
            }
            title={<span style={{ fontSize: 14 }}>{config.storeName}</span>}
            description={
              <span style={{ fontSize: 12, color: "#999" }}>
                {config.description}
              </span>
            }
          />
        </List.Item>
      )}
    />
  );

  // 渲染紧凑数据列表
  const renderCompactDataList = () => {
    if (!currentModelConfig || !currentData) {
      return <Empty description="暂无数据" />;
    }

    return (
      <div>
        {currentData.length > 5 && (
          <Search
            placeholder={`搜索${currentModelConfig.storeName}...`}
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            style={{ marginBottom: 12 }}
            size="small"
            allowClear
          />
        )}

        <List
          loading={loading}
          dataSource={currentData.slice(0, 20)} // 限制显示数量
          renderItem={(item: any) => (
            <List.Item
              style={{
                padding: "8px 12px",
                cursor: "pointer",
                borderRadius: 4,
                marginBottom: 4,
                border: "1px solid #f5f5f5",
                transition: "all 0.2s",
              }}
              onClick={() => handleDataSelect(item)}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = currentModelConfig.color;
                e.currentTarget.style.backgroundColor = `${currentModelConfig.color}08`;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "#f5f5f5";
                e.currentTarget.style.backgroundColor = "transparent";
              }}
            >
              <div style={{ width: "100%" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    marginBottom: 4,
                  }}
                >
                  <Avatar
                    size={16}
                    style={{
                      backgroundColor: currentModelConfig.color,
                      marginRight: 8,
                      fontSize: 10,
                    }}
                    icon={ICON_MAP[currentModelConfig.icon] || <UserOutlined />}
                  />
                  <span
                    style={{
                      fontWeight: 500,
                      fontSize: 13,
                      color: "#333",
                    }}
                  >
                    <HighlightText
                      text={String(item[currentModelConfig.titleField] || "未知")}
                      keyword={searchKeyword}
                    />
                  </span>
                </div>
                <div style={{ fontSize: 11, color: "#666", lineHeight: 1.4 }}>
                  {currentModelConfig.cardFields
                    .slice(0, 2)
                    .map((field, index) => (
                      <span key={field}>
                        {index > 0 && " • "}
                        {getFieldLabel(field)}:{" "}
                        <HighlightText
                          text={formatFieldValue(item[field])}
                          keyword={searchKeyword}
                        />
                      </span>
                    ))}
                </div>
              </div>
            </List.Item>
          )}
        />
      </div>
    );
  };

  return (
    <Modal
      title="引用数据"
      open={visible}
      onCancel={handleCancel}
      width={600}
      footer={null}
      destroyOnHidden
    >
      <div style={{ maxHeight: 400, overflowY: "auto" }}>
        {!selectedModel ? (
          // 模型选择阶段
          <div>
            <div style={{ marginBottom: 16, color: "#666", fontSize: 14 }}>
              请选择要引用的数据类型
            </div>
            {renderCompactModelList()}
          </div>
        ) : (
          // 数据选择阶段
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 16,
                paddingBottom: 8,
                borderBottom: "1px solid #f0f0f0",
              }}
            >
              <span style={{ color: "#666", fontSize: 14 }}>
                选择 {currentModelConfig?.storeName}
              </span>
              <Button
                type="text"
                size="small"
                onClick={() => setSelectedModel("")}
              >
                返回
              </Button>
            </div>
            {renderCompactDataList()}
          </div>
        )}
      </div>
    </Modal>
  );
};
