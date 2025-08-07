import { memo, useState, useCallback } from "react";
import {
  Table,
  Spin,
  Button,
  Space,
  Row,
  Col,
  Input,
  Tag,
  Modal,
  Progress,
  Image,
  Avatar,
} from "antd";
import type { TableProps } from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import type { MoldDevelopment } from "../../../api/slice/mold-development/types";
import { userService } from "../../../api/slice/user";

const { confirm } = Modal;

interface MoldDevelopmentTableProps {
  moldDevelopments: MoldDevelopment[];
  count: number;
  isLoading: boolean;
  queryParams: any;
  molds: any[];
  users: any[];
  searchText: string;
  onSearchChange: (value: string) => void;
  onSearch: () => void;
  onReset: () => void;
  onShowDevelopmentInfo: (development: MoldDevelopment) => void;
  onEdit: (development: MoldDevelopment) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  onTableChange: (pagination: any) => void;
}

export const MoldDevelopmentTable = memo(
  ({
    moldDevelopments,
    count,
    isLoading,
    queryParams,
    molds,
    users,
    searchText,
    onSearchChange,
    onSearch,
    onReset,
    onShowDevelopmentInfo,
    onEdit,
    onDelete,
    onAdd,
    onTableChange,
  }: MoldDevelopmentTableProps) => {
    const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(
      null,
    );
    const [contextMenu, setContextMenu] = useState<{
      visible: boolean;
      x: number;
      y: number;
      record: MoldDevelopment | null;
    }>({
      visible: false,
      x: 0,
      y: 0,
      record: null,
    });

    const handleSearchChange = useCallback(
      (value: string) => {
        onSearchChange(value);

        // 清除之前的定时器
        if (searchTimeout) {
          clearTimeout(searchTimeout);
        }

        // 设置新的定时器，500ms后执行搜索
        const timeout = setTimeout(() => {
          onSearch();
        }, 500);

        setSearchTimeout(timeout);
      },
      [searchTimeout, onSearch, onSearchChange],
    );

    const handleDelete = (id: string) => {
      confirm({
        title: "确定要删除此开发记录吗？",
        content: "此操作无法撤销。",
        onOk: async () => {
          onDelete(id);
        },
      });
    };

    const handleRowClick = (
      record: MoldDevelopment,
      event?: React.MouseEvent,
    ) => {
      // 防止点击进度条或图片等组件时触发行点击
      if (event) {
        const target = event.target as HTMLElement;
        const isProgressClick = target.closest(".ant-progress");
        const isImageClick =
          target.closest(".ant-image") ||
          target.tagName === "IMG" ||
          target.closest("[data-image-container]");
        if (isProgressClick || isImageClick) {
          return;
        }
      }
      onShowDevelopmentInfo(record);
    };

    const handleContextMenu = (
      e: React.MouseEvent,
      record: MoldDevelopment,
    ) => {
      e.preventDefault();
      setContextMenu({
        visible: true,
        x: e.pageX,
        y: e.pageY,
        record,
      });
    };

    const handleMenuClick = (action: string) => {
      if (contextMenu.record) {
        if (action === "edit") {
          onEdit(contextMenu.record);
        } else if (action === "delete") {
          handleDelete(contextMenu.record.id);
        }
      }
      setContextMenu({ visible: false, x: 0, y: 0, record: null });
    };

    const hideContextMenu = () => {
      setContextMenu({ visible: false, x: 0, y: 0, record: null });
    };

    // 状态中文映射
    const getStatusText = (status: string): string => {
      const statusMap: Record<string, string> = {
        not_started: "未开始",
        in_progress: "进行中",
        delayed: "延期",
        blocked: "阻塞",
        completed: "已完成",
      };
      return statusMap[status] || status;
    };

    const getStatusColor = (status: string): string => {
      const colorMap: Record<string, string> = {
        not_started: "default",
        in_progress: "blue",
        delayed: "orange",
        blocked: "red",
        completed: "green",
      };
      return colorMap[status] || "default";
    };

    // 开发阶段中文映射
    const getStageText = (stage: string): string => {
      const stageMap: Record<string, string> = {
        design: "设计阶段",
        design_review: "设计评审",
        material_preparation: "材料准备",
        rough_machining: "粗加工",
        fine_machining: "精加工",
        heat_treatment: "热处理",
        assembly: "装配",
        trial_preparation: "试模准备",
        trial: "试模",
        modification: "修改",
        acceptance: "验收",
      };
      return stageMap[stage] || stage;
    };

    const getStageColor = (stage: string): string => {
      const colorMap: Record<string, string> = {
        design: "purple",
        design_review: "geekblue",
        material_preparation: "cyan",
        rough_machining: "blue",
        fine_machining: "green",
        heat_treatment: "orange",
        assembly: "gold",
        trial_preparation: "lime",
        trial: "magenta",
        modification: "red",
        acceptance: "green",
      };
      return colorMap[stage] || "default";
    };

    const columns: TableProps<MoldDevelopment>["columns"] = [
      {
        title: "模具编号",
        dataIndex: "mold_id",
        key: "mold_number",
        width: 120,
        render: (moldId: string) => {
          const mold = molds.find((m) => m.id === moldId);
          return mold ? mold.mold_number : moldId;
        },
      },
      {
        title: "模具名称",
        dataIndex: "mold_id",
        key: "mold_name",
        width: 150,
        render: (moldId: string) => {
          const mold = molds.find((m) => m.id === moldId);
          return mold ? mold.mold_name : moldId;
        },
      },
      {
        title: "模具图片",
        dataIndex: "mold_id",
        key: "mold_image",
        width: 80,
        render: (moldId: string) => {
          const mold = molds.find((m) => m.id === moldId);
          return mold && mold.image_data ? (
            <div
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onMouseUp={(e) => e.stopPropagation()}
              data-image-container="true"
              style={{ display: "inline-block" }}
            >
              <Image
                width={50}
                height={50}
                src={`data:image/jpeg;base64,${mold.image_data}`}
                style={{ objectFit: "cover", borderRadius: 4 }}
                fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
              />
            </div>
          ) : (
            <span style={{ color: "#999" }}>无图片</span>
          );
        },
      },
      {
        title: "负责人",
        dataIndex: "assigned_to_id",
        key: "assigned_to",
        width: 150,
        render: (assignedToId: string) => {
          if (!assignedToId)
            return <span style={{ color: "#999" }}>未分配</span>;
          const user = users.find((u) => u.id === assignedToId);
          if (!user) {
            return <span style={{ color: "#999" }}>未找到</span>;
          }

          const displayName = user.nickname || user.username || user.full_name;
          const avatarSrc = userService.getUserAvatarUrl(user.id);

          return (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Avatar
                size={32}
                src={avatarSrc}
                style={{ backgroundColor: "#1890ff", flexShrink: 0 }}
                onError={() => true}
              >
                {displayName.charAt(0).toUpperCase()}
              </Avatar>
              <span
                style={{
                  fontSize: "14px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {displayName}
              </span>
            </div>
          );
        },
      },
      {
        title: "开发阶段",
        dataIndex: "stage",
        key: "stage",
        width: 120,
        render: (stage: string) => (
          <Tag color={getStageColor(stage)}>{getStageText(stage)}</Tag>
        ),
      },
      {
        title: "状态",
        dataIndex: "status",
        key: "status",
        width: 100,
        render: (status: string) => (
          <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
        ),
      },
      {
        title: "进度",
        dataIndex: "progress",
        key: "progress",
        width: 120,
        render: (progress: number) => (
          <div onClick={(e) => e.stopPropagation()}>
            <Progress
              percent={progress}
              size="small"
              status={progress === 100 ? "success" : "active"}
            />
          </div>
        ),
      },
      {
        title: "延期天数",
        dataIndex: "delay_days",
        key: "delay_days",
        width: 100,
        render: (days: number) => (
          <span style={{ color: days > 0 ? "#ff4d4f" : "#52c41a" }}>
            {days > 0 ? `+${days}天` : "按时"}
          </span>
        ),
      },
    ];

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
                placeholder="搜索模具"
                allowClear
                value={searchText}
                onChange={(e) => handleSearchChange(e.target.value)}
                onSearch={onSearch}
              />
            </Col>
            <Col span={8} style={{ textAlign: "right" }}>
              <Space>
                <Button onClick={onReset}>重置</Button>
                <Button type="primary" icon={<PlusOutlined />} onClick={onAdd}>
                  创建开发记录
                </Button>
              </Space>
            </Col>
          </Row>
        </div>

        {/* 表格 */}
        <Spin spinning={isLoading}>
          <Table
            columns={columns}
            dataSource={moldDevelopments}
            rowKey="id"
            scroll={{ x: 1320 }}
            pagination={{
              current: queryParams.page,
              pageSize: queryParams.size,
              total: count,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total, range) =>
                `第 ${range[0]}-${range[1]} 条/共 ${total} 条`,
            }}
            onChange={onTableChange}
            onRow={(record) => ({
              onClick: (e) => handleRowClick(record, e),
              onContextMenu: (e) => handleContextMenu(e, record),
              style: { cursor: "pointer" },
            })}
          />
        </Spin>

        {/* 右键上下文菜单 */}
        {contextMenu.visible && (
          <>
            <div
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 999,
              }}
              onClick={hideContextMenu}
            />
            <div
              style={{
                position: "fixed",
                left: contextMenu.x,
                top: contextMenu.y,
                zIndex: 1000,
                background: "#fff",
                boxShadow: "0 3px 6px rgba(0, 0, 0, 0.15)",
                borderRadius: 6,
                padding: 4,
                minWidth: 120,
                border: "1px solid #d9d9d9",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  padding: "8px 12px",
                  cursor: "pointer",
                  borderRadius: 4,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#f5f5f5";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "transparent";
                }}
                onClick={() => handleMenuClick("edit")}
              >
                <EditOutlined />
                编辑
              </div>
              <div
                style={{
                  padding: "8px 12px",
                  cursor: "pointer",
                  borderRadius: 4,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  color: "#ff4d4f",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#fff2f0";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "transparent";
                }}
                onClick={() => handleMenuClick("delete")}
              >
                <DeleteOutlined />
                删除
              </div>
            </div>
          </>
        )}
      </div>
    );
  },
);

MoldDevelopmentTable.displayName = "MoldDevelopmentTable";
