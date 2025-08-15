import { useState, memo } from "react";
import { Input, List, Avatar, Typography, Badge, Dropdown, Button } from "antd";
import {
  SearchOutlined,
  UserAddOutlined,
  TeamOutlined,
  StarOutlined,
  RobotOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { useContactStore } from "../../../stores";
import { CreateGroupChatModal } from "./CreateGroupChatModal";

const { Text } = Typography;

export const ContactList = memo(() => {
  const [searchText, setSearchText] = useState("");
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const { contacts } = useContactStore();

  // 过滤联系人
  const filteredContacts = contacts.filter(
    (contact) =>
      contact.name.toLowerCase().includes(searchText.toLowerCase()) ||
      contact.remark?.toLowerCase().includes(searchText.toLowerCase()),
  );

  // 按首字母分组
  const groupedContacts = filteredContacts.reduce(
    (acc, contact) => {
      const firstLetter = contact.name.charAt(0).toUpperCase();
      if (!acc[firstLetter]) {
        acc[firstLetter] = [];
      }
      acc[firstLetter].push(contact);
      return acc;
    },
    {} as Record<string, typeof contacts>,
  );

  // 排序首字母
  const sortedLetters = Object.keys(groupedContacts).sort();

  // 特殊功能项
  const specialItems = [
    {
      key: "new-friends",
      icon: <UserAddOutlined style={{ fontSize: 20, color: "#07c160" }} />,
      title: "新的朋友",
      count: 2,
    },
    {
      key: "group-chat",
      icon: <TeamOutlined style={{ fontSize: 20, color: "#1890ff" }} />,
      title: "群聊",
      count: contacts.filter((c) => c.type === "group").length,
      subtitle: `${contacts.filter((c) => c.type === "group").length}个群聊`,
    },
    {
      key: "starred",
      icon: <StarOutlined style={{ fontSize: 20, color: "#faad14" }} />,
      title: "标签",
      count: 0,
    },
    {
      key: "official",
      icon: <RobotOutlined style={{ fontSize: 20, color: "#722ed1" }} />,
      title: "公众号",
      count: contacts.filter((c) => c.type === "official").length,
      subtitle: `${contacts.filter((c) => c.type === "official").length}个公众号`,
    },
    {
      key: "service",
      icon: <RobotOutlined style={{ fontSize: 20, color: "#13c2c2" }} />,
      title: "服务号",
      count: contacts.filter((c) => c.type === "service").length,
      subtitle: `${contacts.filter((c) => c.type === "service").length}个服务号`,
    },
    {
      key: "enterprise",
      icon: <TeamOutlined style={{ fontSize: 20, color: "#fa8c16" }} />,
      title: "企业微信联系人",
      count: contacts.filter((c) => c.type === "enterprise").length,
      subtitle: `${contacts.filter((c) => c.type === "enterprise").length}个联系人`,
    },
  ];

  // 新建菜单
  const createMenu = {
    items: [
      {
        key: "group-chat",
        label: "发起群聊",
        icon: <TeamOutlined />,
      },
    ],
    onClick: (e: any) => {
      if (e.key === "group-chat") {
        setShowCreateGroupModal(true);
      }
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
          通讯录管理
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
          placeholder="搜索"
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

      {/* 内容区域 */}
      <div style={{ flex: 1, overflow: "auto" }}>
        {!searchText ? (
          <>
            {/* 特殊功能项 */}
            <List
              dataSource={specialItems}
              renderItem={(item) => (
                <List.Item
                  key={item.key}
                  style={{
                    padding: "12px 16px",
                    cursor: "pointer",
                    borderBottom: "1px solid #f7f7f7",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = "#f7f7f7";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "transparent";
                  }}
                >
                  <List.Item.Meta
                    avatar={
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 8,
                          backgroundColor: "#f0f0f0",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {item.icon}
                      </div>
                    }
                    title={
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Text style={{ fontSize: 16 }}>{item.title}</Text>
                        {item.count > 0 && (
                          <Badge
                            count={item.count}
                            style={{ backgroundColor: "#ff4d4f" }}
                          />
                        )}
                      </div>
                    }
                    description={
                      item.subtitle && (
                        <Text type="secondary" style={{ fontSize: 13 }}>
                          {item.subtitle}
                        </Text>
                      )
                    }
                  />
                </List.Item>
              )}
            />

            {/* 联系人总数 */}
            <div
              style={{
                padding: "12px 16px",
                backgroundColor: "#f7f7f7",
                borderTop: "8px solid #f0f0f0",
              }}
            >
              <Text type="secondary" style={{ fontSize: 13 }}>
                联系人 {contacts.filter((c) => c.type === "person").length}
              </Text>
            </div>

            {/* 联系人列表 */}
            <div>
              {sortedLetters.map((letter) => (
                <div key={letter}>
                  {/* 字母分组标题 */}
                  <div
                    style={{
                      padding: "8px 16px",
                      backgroundColor: "#f7f7f7",
                      borderBottom: "1px solid #e8e8e8",
                    }}
                  >
                    <Text
                      type="secondary"
                      style={{ fontSize: 13, fontWeight: "bold" }}
                    >
                      {letter}
                    </Text>
                  </div>

                  {/* 该字母下的联系人 */}
                  <List
                    dataSource={groupedContacts[letter]}
                    renderItem={(contact) => (
                      <List.Item
                        key={contact.id}
                        style={{
                          padding: "12px 16px",
                          cursor: "pointer",
                          borderBottom: "1px solid #f7f7f7",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "#f7f7f7";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "transparent";
                        }}
                      >
                        <List.Item.Meta
                          avatar={
                            <Avatar
                              size={40}
                              src={contact.avatar}
                              style={{
                                backgroundColor: contact.avatar
                                  ? "transparent"
                                  : "#87d068",
                                fontSize: 14,
                              }}
                            >
                              {!contact.avatar && contact.name.charAt(0)}
                            </Avatar>
                          }
                          title={
                            <Text style={{ fontSize: 16 }}>
                              {contact.remark || contact.name}
                            </Text>
                          }
                          description={
                            contact.remark && (
                              <Text type="secondary" style={{ fontSize: 13 }}>
                                微信号: {contact.wechatId || contact.name}
                              </Text>
                            )
                          }
                        />
                      </List.Item>
                    )}
                  />
                </div>
              ))}
            </div>
          </>
        ) : (
          /* 搜索结果 */
          <List
            dataSource={filteredContacts}
            renderItem={(contact) => (
              <List.Item
                key={contact.id}
                style={{
                  padding: "12px 16px",
                  cursor: "pointer",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#f7f7f7";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "transparent";
                }}
              >
                <List.Item.Meta
                  avatar={
                    <Avatar
                      size={40}
                      src={contact.avatar}
                      style={{
                        backgroundColor: contact.avatar
                          ? "transparent"
                          : "#87d068",
                        fontSize: 14,
                      }}
                    >
                      {!contact.avatar && contact.name.charAt(0)}
                    </Avatar>
                  }
                  title={
                    <Text style={{ fontSize: 16 }}>
                      {contact.remark || contact.name}
                    </Text>
                  }
                  description={
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      {contact.remark
                        ? `微信号: ${contact.wechatId || contact.name}`
                        : `微信号: ${contact.wechatId || contact.name}`}
                    </Text>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </div>

      {/* 创建群聊弹窗 */}
      <CreateGroupChatModal
        open={showCreateGroupModal}
        onCancel={() => setShowCreateGroupModal(false)}
      />
    </div>
  );
});
