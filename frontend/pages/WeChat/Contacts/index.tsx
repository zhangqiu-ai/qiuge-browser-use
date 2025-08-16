import { useEffect, memo } from "react";
import { ContactList } from "../components/ContactList";
import { useContactStore } from "../../../stores";

interface WeChatContactsProps {
  onStartChat?: (contactId: string) => void;
}

export const WeChatContacts = memo<WeChatContactsProps>(({ onStartChat }) => {
  const { fetchContacts } = useContactStore();

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  return (
    <div
      style={{
        height: "100vh",
        background: "#ffffff",
        overflow: "hidden",
      }}
    >
      <ContactList onStartChat={onStartChat} />
    </div>
  );
});
