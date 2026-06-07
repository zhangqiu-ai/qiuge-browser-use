import { useMemo, useState, memo } from "react";
import {
  Input,
  List,
  Typography,
  Image,
  Button,
  Select,
  Space,
  Popconfirm,
  Pagination,
  Modal,
  Avatar,
} from "antd";
import {
  SearchOutlined,
  FileImageOutlined,
  FileTextOutlined,
  FileOutlined,
  VideoCameraOutlined,
  AudioOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
  NodeIndexOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import { useFavoriteStore } from "../../../stores";
import { HighlightText } from "../../../components/HighlightText";
import { rendererIpc } from "../../../ipc";
import { getEnvironment } from "../../../common/utils/slice/getEnvironment";
import { userService } from "../../../api/slice/user";

const { Text } = Typography;

export const FavoriteList = memo(() => {
  const [searchText, setSearchText] = useState("");
  const [detailItem, setDetailItem] = useState<any>(null);
  const {
    favorites,
    isLoading,
    count,
    page,
    pageSize,
    type,
    fetchFavorites,
    setKeyword,
    setType,
    setPage,
    deleteFavorite,
  } = useFavoriteStore();

  const typeOptions = useMemo(
    () => [
      { label: "全部类型", value: "" },
      { label: "文本", value: "text" },
      { label: "图片", value: "image" },
      { label: "文件", value: "file" },
      { label: "音频", value: "audio" },
      { label: "视频", value: "video" },
      { label: "文件夹", value: "folder" },
      { label: "引用", value: "reference" },
      { label: "任务", value: "task" },
    ],
    [],
  );

  // 获取类型图标
  const getTypeIcon = (type: string) => {
    switch (type) {
      case "text":
        return <FileTextOutlined style={{ color: "#1890ff" }} />;
      case "image":
        return <FileImageOutlined style={{ color: "#52c41a" }} />;
      case "video":
        return <VideoCameraOutlined style={{ color: "#fa8c16" }} />;
      case "audio":
        return <AudioOutlined style={{ color: "#13c2c2" }} />;
      case "folder":
        return <FolderOpenOutlined style={{ color: "#1677ff" }} />;
      case "reference":
      case "task":
        return <NodeIndexOutlined style={{ color: "#722ed1" }} />;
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

  const formatDateTime = (timestamp?: string) => {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const appendAuthTokenToUrl = (url?: string) => {
    if (!url) return "";
    if (url.startsWith("data:")) return url;
    if (/[?&]token=/.test(url)) return url;
    try {
      const rawAuth = localStorage.getItem("auth-storage");
      if (!rawAuth) return url;
      const parsedAuth = JSON.parse(rawAuth);
      const token = parsedAuth?.state?.token || "";
      if (!token) return url;
      const separator = url.includes("?") ? "&" : "?";
      return `${url}${separator}token=${encodeURIComponent(token)}`;
    } catch {
      return url;
    }
  };

  const toDisplayFileUrl = (rawUrl?: string) => {
    if (!rawUrl) return "";
    if (rawUrl.startsWith("data:")) return rawUrl;
    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      return appendAuthTokenToUrl(rawUrl);
    }
    const baseUrl = (getEnvironment.getUrl() || "").replace(/\/$/, "");
    const normalized = baseUrl ? `${baseUrl}${rawUrl}` : rawUrl;
    return appendAuthTokenToUrl(normalized);
  };

  const resolveChatFileRelativePath = (fileUrl?: string) => {
    if (!fileUrl) return "";
    const apiSegment = "/api/v1/chat/files/messages/";
    const normalizedUrl = fileUrl.split("?")[0];
    const idx = normalizedUrl.indexOf(apiSegment);
    if (idx === -1) return "";
    const relative = normalizedUrl.slice(idx + apiSegment.length);
    return decodeURIComponent(relative).replace(/^\/+/, "");
  };

  const openFavoriteFileBySystem = (item: {
    fileUrl?: string;
    fileName?: string;
  }) => {
    const relativePath = resolveChatFileRelativePath(item.fileUrl);
    if (!relativePath) {
      return;
    }
    rendererIpc.openChatFile(relativePath);
  };

  const resolveDetailAvatarSrc = (item: {
    senderId?: string;
    senderAvatar?: string;
    senderAvatarUrl?: string;
  }) => {
    const rawAvatar = (item.senderAvatar || "").trim();
    if (rawAvatar) {
      if (rawAvatar.startsWith("data:")) return rawAvatar;
      if (rawAvatar.startsWith("http://") || rawAvatar.startsWith("https://")) {
        return appendAuthTokenToUrl(rawAvatar);
      }
      return `data:image/png;base64,${rawAvatar}`;
    }

    const rawAvatarUrl = (item.senderAvatarUrl || "").trim();
    if (rawAvatarUrl) {
      if (rawAvatarUrl.startsWith("data:")) return rawAvatarUrl;
      if (
        rawAvatarUrl.startsWith("http://") ||
        rawAvatarUrl.startsWith("https://")
      ) {
        return appendAuthTokenToUrl(rawAvatarUrl);
      }
      const baseUrl = (getEnvironment.getUrl() || "").replace(/\/$/, "");
      const normalized = baseUrl ? `${baseUrl}${rawAvatarUrl}` : rawAvatarUrl;
      return appendAuthTokenToUrl(normalized);
    }

    return item.senderId ? userService.getUserAvatarUrl(item.senderId) : "";
  };

  // 渲染列表缩略内容
  const renderListContent = (item: any) => {
    switch (item.type) {
      case "image":
        return (
          <div
            style={{ marginTop: 8, width: 220 }}
            onClick={(e) => {
              // Prevent list item click from firing when opening image preview.
              e.stopPropagation();
            }}
          >
            <Image
              src={toDisplayFileUrl(item.imageUrl)}
              fallback="data:image/png;base64,"
              alt={item.title}
              style={{
                width: 220,
                maxHeight: 160,
                objectFit: "cover",
                borderRadius: 6,
                border: "1px solid #f0f0f0",
              }}
              preview={{
                mask: (
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <EyeOutlined />
                    查看大图
                  </div>
                ),
              }}
            />
          </div>
        );
      case "file":
        return (
          <div
            style={{
              marginTop: 8,
              width: 280,
              border: "1px solid #f0f0f0",
              borderRadius: 8,
              padding: "10px 12px",
              background: "#fafafa",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <FileOutlined style={{ color: "#1677ff", fontSize: 20 }} />
              <div style={{ minWidth: 0 }}>
                <Text
                  strong
                  style={{
                    display: "block",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    maxWidth: 220,
                  }}
                >
                  {item.fileName || item.title}
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  点击查看详情
                </Text>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const renderDetailContent = (item: any) => {
    if (!item) return null;

    if (item.type === "image" && item.fileUrl) {
      return (
        <Image
          src={toDisplayFileUrl(item.fileUrl)}
          fallback="data:image/png;base64,"
          alt={item.title}
          style={{
            maxWidth: "100%",
            maxHeight: 420,
            borderRadius: 8,
            border: "1px solid #f0f0f0",
          }}
        />
      );
    }

    if (item.type === "file") {
      return (
        <div
          style={{
            border: "1px solid #f0f0f0",
            borderRadius: 8,
            padding: 12,
            background: "#fafafa",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <FileOutlined style={{ color: "#1677ff", fontSize: 20 }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <Text strong>{item.fileName || item.title}</Text>
              <br />
              <Text type="secondary">使用系统默认程序打开查看完整文档</Text>
            </div>
            <Button
              type="primary"
              onClick={() => openFavoriteFileBySystem(item)}
              disabled={!item.fileUrl}
            >
              打开文档
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div
        style={{
          whiteSpace: "pre-wrap",
          lineHeight: 1.7,
          background: "#fafafa",
          borderRadius: 8,
          padding: 12,
          border: "1px solid #f0f0f0",
        }}
      >
        {item.content || item.title}
      </div>
    );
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
        }}
      >
        <Space.Compact style={{ width: "100%" }}>
          <Input
            placeholder="搜索收藏"
            prefix={<SearchOutlined style={{ color: "#999" }} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onPressEnter={() => {
              const keyword = searchText.trim();
              setKeyword(keyword);
              setPage(1);
              fetchFavorites({ keyword, page: 1 });
            }}
          />
          <Select
            style={{ width: 140 }}
            value={type}
            options={typeOptions}
            onChange={(nextType) => {
              setType(nextType);
              setPage(1);
              fetchFavorites({ type: nextType, page: 1 });
            }}
          />
          <Button
            type="primary"
            onClick={() => {
              const keyword = searchText.trim();
              setKeyword(keyword);
              setPage(1);
              fetchFavorites({ keyword, page: 1 });
            }}
          >
            搜索
          </Button>
        </Space.Compact>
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
          共 {count} 条收藏
        </Text>
      </div>

      {/* 收藏列表 */}
      <div style={{ flex: 1, overflow: "auto" }}>
        <List
          loading={isLoading}
          dataSource={favorites}
          locale={{ emptyText: "暂无收藏" }}
          renderItem={(item) => {
            const content = item.content || item.fileName || "";
            return (
              <List.Item
                key={item.id}
                style={{
                  padding: "16px",
                  borderBottom: "1px solid #f7f7f7",
                  cursor: "pointer",
                }}
                onClick={() => setDetailItem(item)}
                actions={[
                  <Popconfirm
                    key="delete"
                    title="确认取消收藏？"
                    okText="确定"
                    cancelText="取消"
                    onConfirm={async () => {
                      await deleteFavorite(item.id);
                      if (detailItem?.id === item.id) {
                        setDetailItem(null);
                      }
                    }}
                  >
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                    />
                  </Popconfirm>,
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
                          gap: 12,
                        }}
                      >
                        <Text
                          strong
                          style={{ fontSize: 15, lineHeight: "20px" }}
                        >
                          <HighlightText
                            text={item.title || ""}
                            keyword={searchText}
                          />
                        </Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {formatDate(item.messageCreatedAt || item.createdAt)}
                        </Text>
                      </div>

                      {!!content && (
                        <Text
                          type="secondary"
                          style={{
                            fontSize: 13,
                            lineHeight: "18px",
                            marginTop: 8,
                            display: "block",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            maxWidth: "100%",
                          }}
                        >
                          <HighlightText text={content} keyword={searchText} />
                        </Text>
                      )}

                      {renderListContent({
                        ...item,
                        imageUrl: item.fileUrl,
                      })}
                    </div>
                  }
                />
              </List.Item>
            );
          }}
        />
      </div>

      <div
        style={{
          padding: 12,
          borderTop: "1px solid #f0f0f0",
          display: "flex",
          justifyContent: "flex-end",
        }}
      >
        <Pagination
          size="small"
          current={page}
          pageSize={pageSize}
          total={count}
          showSizeChanger
          showQuickJumper
          onChange={(nextPage, nextSize) => {
            if (nextSize !== pageSize) {
              setPage(1);
              fetchFavorites({ page: 1, pageSize: nextSize });
              return;
            }
            setPage(nextPage);
            fetchFavorites({ page: nextPage });
          }}
        />
      </div>

      <Modal
        open={!!detailItem}
        title="收藏详情"
        footer={null}
        width={720}
        onCancel={() => setDetailItem(null)}
      >
        {detailItem && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Avatar
                size={40}
                src={resolveDetailAvatarSrc(detailItem) || undefined}
                style={{
                  backgroundColor: "#52c41a",
                  color: "#fff",
                  flexShrink: 0,
                }}
              >
                {(detailItem.senderName || "?").charAt(0)}
              </Avatar>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <Text strong>{detailItem.senderName || "未知发送人"}</Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {formatDateTime(
                    detailItem.messageCreatedAt || detailItem.createdAt,
                  )}
                </Text>
              </div>
            </div>
            <Text strong style={{ fontSize: 16 }}>
              {detailItem.title}
            </Text>
            {renderDetailContent(detailItem)}
          </div>
        )}
      </Modal>
    </div>
  );
});
