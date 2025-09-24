import { useEffect, memo } from "react";
import { useNavigate } from "react-router-dom";
import { ContactList } from "../components/ContactList";
import { useContactStore, useChatStore } from "../../../stores";

interface ContactsProps {
  onStartChat?: (contactId: string) => void;
}

export const Contacts = memo<ContactsProps>(({ onStartChat }) => {
  const navigate = useNavigate();
  const { fetchContacts } = useContactStore();
  const { createPrivateChat, setCurrentChat } = useChatStore();

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const handleStartChat = async (contactId: string) => {
    console.log("Contacts: 收到 handleStartChat, contactId:", contactId);

    try {
      // 如果是在 MyChat 标签页环境中，使用回调
      if (onStartChat) {
        console.log("Contacts: 使用 onStartChat 回调");
        onStartChat(contactId);
        return;
      }

      // 如果是独立路由页面，通过路由跳转
      console.log("Contacts: 独立路由页面，创建聊天并跳转");

      // 创建或获取私聊会话
      const chatId = await createPrivateChat(contactId);
      console.log("Contacts: 私聊会话创建完成，chatId:", chatId);

      // 设置当前聊天
      setCurrentChat(chatId);

      // 跳转到聊天页面
      navigate("/my-chat/chat");

      console.log("Contacts: 成功跳转到聊天页面");
    } catch (error) {
      console.error("Contacts: 开始聊天失败:", error);
    }
  };

  return (
    <div
      style={{
        height: "100%",
        background: "#ffffff",
        overflow: "hidden",
      }}
    >
      <ContactList onStartChat={handleStartChat} />
    </div>
  );
});
