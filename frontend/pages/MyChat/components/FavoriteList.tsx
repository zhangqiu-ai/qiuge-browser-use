import { useState, memo } from "react";
import { Input, List, Typography, Tag, Image, Button, Dropdown } from "antd";
import {
  SearchOutlined,
  PlusOutlined,
  LinkOutlined,
  FileImageOutlined,
  FileTextOutlined,
  VideoCameraOutlined,
  AudioOutlined,
  MoreOutlined,
  ExportOutlined,
  EditOutlined,
} from "@ant-design/icons";
import { useFavoriteStore } from "../../../stores";

const { Text } = Typography;

export const FavoriteList = memo(() => {
  const [searchText, setSearchText] = useState("");
  const { favorites } = useFavoriteStore();

  // 过滤收藏
  const filteredFavorites = favorites.filter(
    (item) =>
      item.title.toLowerCase().includes(searchText.toLowerCase()) ||
      item.content.toLowerCase().includes(searchText.toLowerCase()),
  );

  // 获取类型图标
  const getTypeIcon = (type: string) => {
    switch (type) {
      case "text":
        return <FileTextOutlined style={{ color: "#1890ff" }} />;
      case "image":
        return <FileImageOutlined style={{ color: "#52c41a" }} />;
      case "link":
        return <LinkOutlined style={{ color: "#722ed1" }} />;
      case "video":
        return <VideoCameraOutlined style={{ color: "#fa8c16" }} />;
      case "audio":
        return <AudioOutlined style={{ color: "#13c2c2" }} />;
      default:
        return <FileTextOutlined style={{ color: "#999" }} />;
    }
  };

  // 格式化时间
  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffTime = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return "今天";
    } else if (diffDays === 1) {
      return "昨天";
    } else if (diffDays < 7) {
      return `${diffDays}天前`;
    } else {
      return date.toLocaleDateString("zh-CN", {
        year: "numeric",
        month: "numeric",
        day: "numeric",
      });
    }
  };

  // 右键菜单
  const getContextMenu = (itemId: string) => ({
    items: [
      {
        key: "forward",
        label: "转发",
        icon: <ExportOutlined />,
      },
      {
        key: "remove",
        label: "取消收藏",
        danger: true,
      },
    ],
    onClick: (e: any) => {
      e.domEvent.stopPropagation();
      console.log("Context menu clicked:", e.key, itemId);
    },
  });

  // 渲染收藏内容
  const renderContent = (item: any) => {
    switch (item.type) {
      case "image":
        return (
          <div style={{ marginTop: 8 }}>
            <Image
              src={item.imageUrl}
              alt={item.title}
              style={{ maxWidth: 200, maxHeight: 150, borderRadius: 4 }}
              preview={{
                mask: false,
              }}
            />
          </div>
        );
      case "link":
        return (
          <div
            style={{
              marginTop: 8,
              padding: 12,
              backgroundColor: "#f7f7f7",
              borderRadius: 8,
              border: "1px solid #e8e8e8",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start" }}>
              {item.linkImage && (
                <img
                  src={item.linkImage}
                  alt=""
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 4,
                    marginRight: 12,
                    objectFit: "cover",
                  }}
                />
              )}
              <div style={{ flex: 1 }}>
                <Text strong style={{ fontSize: 14, display: "block" }}>
                  {item.linkTitle}
                </Text>
                <Text
                  type="secondary"
                  style={{ fontSize: 12, marginTop: 4, display: "block" }}
                >
                  {item.linkDescription}
                </Text>
                <Text
                  type="secondary"
                  style={{ fontSize: 11, marginTop: 4, display: "block" }}
                >
                  {item.linkDomain}
                </Text>
              </div>
            </div>
          </div>
        );
      case "video":
        return (
          <div style={{ marginTop: 8 }}>
            <div
              style={{
                width: 200,
                height: 120,
                backgroundColor: "#000",
                borderRadius: 4,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              }}
            >
              <VideoCameraOutlined style={{ fontSize: 32, color: "#fff" }} />
              <div
                style={{
                  position: "absolute",
                  bottom: 8,
                  right: 8,
                  color: "#fff",
                  fontSize: 12,
                  backgroundColor: "rgba(0,0,0,0.5)",
                  padding: "2px 6px",
                  borderRadius: 2,
                }}
              >
                {item.duration || "00:30"}
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  // 新建菜单
  const createMenu = {
    items: [
      {
        key: "note",
        label: "新建笔记",
        icon: <EditOutlined />,
      },
    ],
    onClick: (e: any) => {
      console.log("Create menu clicked:", e.key);
      // 这里可以添加相应的处理逻辑
    },
  };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {/* 标题 */}
      <div
        style={{
          padding: "16px",
          borderBottom: "1px solid #f0f0f0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text strong style={{ fontSize: 18 }}>
          全部收藏
        </Text>
      </div>

      {/* 搜索栏 */}
      <div
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid #f0f0f0",
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <Input
          placeholder="搜索收藏"
          prefix={<SearchOutlined style={{ color: "#999" }} />}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{
            flex: 1,
            borderRadius: 4,
            backgroundColor: "#f7f7f7",
            border: "none",
          }}
        />
        <Dropdown menu={createMenu} trigger={["click"]} placement="bottomRight">
          <Button
            type="text"
            icon={<PlusOutlined />}
            style={{
              width: 32,
              height: 32,
              borderRadius: 4,
              backgroundColor: "#f7f7f7",
              border: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#999",
            }}
          />
        </Dropdown>
      </div>

      {/* 收藏统计 */}
      <div
        style={{
          padding: "12px 16px",
          backgroundColor: "#f7f7f7",
          borderBottom: "1px solid #e8e8e8",
        }}
      >
        <Text type="secondary" style={{ fontSize: 13 }}>
          已使用{(favorites.length * 0.1).toFixed(1)}M 还剩
          {(100 - favorites.length * 0.1).toFixed(1)}G
        </Text>
      </div>

      {/* 收藏列表 */}
      <div style={{ flex: 1, overflow: "auto" }}>
        <List
          dataSource={filteredFavorites}
          renderItem={(item) => (
            <Dropdown
              trigger={["contextMenu"]}
              menu={getContextMenu(item.id)}
              key={item.id}
            >
              <List.Item
                style={{
                  padding: "16px",
                  cursor: "pointer",
                  borderBottom: "1px solid #f7f7f7",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#f7f7f7";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "transparent";
                }}
                actions={[
                  <Button
                    key="more"
                    type="text"
                    icon={<MoreOutlined />}
                    size="small"
                    style={{ color: "#999" }}
                  />,
                ]}
              >
                <List.Item.Meta
                  avatar={
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 4,
                        backgroundColor: "#f0f0f0",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {getTypeIcon(item.type)}
                    </div>
                  }
                  title={
                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                        }}
                      >
                        <div style={{ flex: 1, marginRight: 12 }}>
                          <Text
                            strong
                            style={{ fontSize: 15, lineHeight: "20px" }}
                          >
                            {item.title}
                          </Text>
                          {item.tags && item.tags.length > 0 && (
                            <div style={{ marginTop: 4 }}>
                              {item.tags.map((tag: string) => (
                                <Tag key={tag} color="blue">
                                  {tag}
                                </Tag>
                              ))}
                            </div>
                          )}
                        </div>
                        <div style={{ textAlign: "right", minWidth: 80 }}>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {formatDate(item.createdAt)}
                          </Text>
                          <br />
                          <Text style={{ fontSize: 12, color: "#999" }}>
                            {item.source}
                          </Text>
                        </div>
                      </div>

                      {/* 内容预览 */}
                      {item.type === "text" && (
                        <Text
                          type="secondary"
                          style={{
                            fontSize: 13,
                            lineHeight: "18px",
                            marginTop: 8,
                            display: "block",
                          }}
                        >
                          {item.content}
                        </Text>
                      )}

                      {renderContent(item)}
                    </div>
                  }
                />
              </List.Item>
            </Dropdown>
          )}
        />
      </div>
    </div>
  );
});
