import { useState, memo } from "react";
import {
  Drawer,
  Avatar,
  Typography,
  Space,
  Button,
  Divider,
  Tag,
  Row,
  Col,
  Card,
  message,
} from "antd";
import {
  MessageOutlined,
  PhoneOutlined,
  VideoCameraOutlined,
  UserAddOutlined,
  StarOutlined,
  MoreOutlined,
  CloseOutlined,
} from "@ant-design/icons";
import { useChatStore } from "../../../stores";
import type { Contact } from "../../../stores/slice/useContactStore";

const { Title, Text, Paragraph } = Typography;

interface ContactDetailSidebarProps {
  open: boolean;
  contact: Contact | null;
  onClose: () => void;
  onStartChat?: (contactId: string) => void;
}

export const ContactDetailSidebar = memo<ContactDetailSidebarProps>(
  ({ open, contact, onClose, onStartChat }) => {
    const [isLoading, setIsLoading] = useState(false);
    const { createPrivateChat } = useChatStore();

    // 开始聊天
    const handleStartChat = async () => {
      if (!contact) return;

      try {
        setIsLoading(true);

        console.log("开始创建聊天会话:", contact.id);

        // 创建或获取私聊会话
        const chatId = await createPrivateChat(contact.id);

        console.log("聊天会话创建成功，chatId:", chatId);

        // 关闭侧边栏
        onClose();

        // 通知父组件切换到聊天界面（使用正确的chatId）
        onStartChat?.(chatId);

        message.success("已开始聊天");
      } catch (error) {
        console.error("开始聊天失败:", error);
        message.error("开始聊天失败");
      } finally {
        setIsLoading(false);
      }
    };

    // 添加好友（预留功能）
    const handleAddFriend = () => {
      message.info("添加好友功能开发中");
    };

    // 添加到收藏（预留功能）
    const handleAddToFavorites = () => {
      message.info("添加收藏功能开发中");
    };

    if (!contact) return null;

    return (
      <Drawer
        title={null}
        width={400}
        open={open}
        onClose={onClose}
        closeIcon={false}
        styles={{
          body: { padding: 0 },
          header: { display: "none" },
        }}
      >
        <div
          style={{ height: "100%", display: "flex", flexDirection: "column" }}
        >
          {/* 头部关闭按钮 */}
          <div
            style={{
              padding: "16px 20px",
              display: "flex",
              justifyContent: "flex-end",
              borderBottom: "1px solid #f0f0f0",
            }}
          >
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={onClose}
              style={{ color: "#999" }}
            />
          </div>

          {/* 联系人基本信息 */}
          <div
            style={{
              padding: "24px 20px",
              textAlign: "center",
              backgroundColor: "#fafafa",
            }}
          >
            <Avatar
              size={80}
              src={contact.avatar}
              style={{
                backgroundColor: contact.avatar ? "transparent" : "#1890ff",
                fontSize: 28,
                marginBottom: 16,
                color: "#ffffff",
              }}
            >
              {!contact.avatar && (contact.name || "?").charAt(0)}
            </Avatar>

            <Title level={4} style={{ margin: "0 0 8px 0" }}>
              {contact.name || "未知用户"}
            </Title>

            {contact.position && (
              <Text type="secondary" style={{ fontSize: 14 }}>
                {contact.position}
              </Text>
            )}

            {contact.signature && (
              <Paragraph
                type="secondary"
                style={{
                  fontSize: 13,
                  marginTop: 8,
                  marginBottom: 0,
                  fontStyle: "italic",
                }}
              >
                {contact.signature}
              </Paragraph>
            )}
          </div>

          {/* 操作按钮区域 */}
          <div style={{ padding: "20px" }}>
            <Row gutter={[12, 12]}>
              <Col span={12}>
                <Button
                  type="primary"
                  icon={<MessageOutlined />}
                  size="large"
                  block
                  loading={isLoading}
                  onClick={handleStartChat}
                  style={{
                    height: 48,
                    backgroundColor: "#07c160",
                    borderColor: "#07c160",
                  }}
                >
                  发消息
                </Button>
              </Col>
              <Col span={12}>
                <Button
                  icon={<PhoneOutlined />}
                  size="large"
                  block
                  style={{ height: 48 }}
                  onClick={() => message.info("语音通话功能开发中")}
                >
                  语音
                </Button>
              </Col>
              <Col span={12}>
                <Button
                  icon={<VideoCameraOutlined />}
                  size="large"
                  block
                  style={{ height: 48 }}
                  onClick={() => message.info("视频通话功能开发中")}
                >
                  视频
                </Button>
              </Col>
              <Col span={12}>
                <Button
                  icon={<MoreOutlined />}
                  size="large"
                  block
                  style={{ height: 48 }}
                  onClick={() => message.info("更多功能开发中")}
                >
                  更多
                </Button>
              </Col>
            </Row>
          </div>

          <Divider style={{ margin: "0 20px" }} />

          {/* 详细信息 */}
          <div style={{ flex: 1, padding: "20px", overflow: "auto" }}>
            <Space direction="vertical" size={16} style={{ width: "100%" }}>
              {/* 联系方式 */}
              <Card size="small" title="联系方式" style={{ borderRadius: 8 }}>
                <Space direction="vertical" size={12} style={{ width: "100%" }}>
                  {contact.email && (
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        邮箱
                      </Text>
                      <div>
                        <Text copyable style={{ fontSize: 14 }}>
                          {contact.email}
                        </Text>
                      </div>
                    </div>
                  )}

                  {contact.phone && (
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        电话
                      </Text>
                      <div>
                        <Text copyable style={{ fontSize: 14 }}>
                          {contact.phone}
                        </Text>
                      </div>
                    </div>
                  )}

                  {contact.department && (
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        部门
                      </Text>
                      <div>
                        <Text style={{ fontSize: 14 }}>
                          {contact.department}
                        </Text>
                      </div>
                    </div>
                  )}
                </Space>
              </Card>

              {/* 标签 */}
              {contact.tags && contact.tags.length > 0 && (
                <Card size="small" title="标签" style={{ borderRadius: 8 }}>
                  <Space wrap>
                    {contact.tags.map((tag, index) => (
                      <Tag key={index} color="blue">
                        {tag}
                      </Tag>
                    ))}
                  </Space>
                </Card>
              )}

              {/* 备注 */}
              {contact.remark && (
                <Card size="small" title="备注" style={{ borderRadius: 8 }}>
                  <Text style={{ fontSize: 14 }}>{contact.remark}</Text>
                </Card>
              )}

              {/* 更多信息 */}
              <Card size="small" title="更多信息" style={{ borderRadius: 8 }}>
                <Space direction="vertical" size={12} style={{ width: "100%" }}>
                  <div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      用户类型
                    </Text>
                    <div>
                      <Tag color={contact.type === "person" ? "green" : "blue"}>
                        {contact.type === "person" ? "个人用户" : "其他"}
                      </Tag>
                    </div>
                  </div>

                  {contact.createdAt && (
                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        加入时间
                      </Text>
                      <div>
                        <Text style={{ fontSize: 14 }}>
                          {new Date(contact.createdAt).toLocaleDateString(
                            "zh-CN",
                            {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            },
                          )}
                        </Text>
                      </div>
                    </div>
                  )}
                </Space>
              </Card>
            </Space>
          </div>

          {/* 底部操作 */}
          <div
            style={{
              padding: "16px 20px",
              borderTop: "1px solid #f0f0f0",
              backgroundColor: "#fafafa",
            }}
          >
            <Space size={12} style={{ width: "100%" }}>
              <Button
                icon={<UserAddOutlined />}
                onClick={handleAddFriend}
                style={{ flex: 1 }}
              >
                添加好友
              </Button>
              <Button
                icon={<StarOutlined />}
                onClick={handleAddToFavorites}
                style={{ flex: 1 }}
              >
                收藏联系人
              </Button>
            </Space>
          </div>
        </div>
      </Drawer>
    );
  },
);
