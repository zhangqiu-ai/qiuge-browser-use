import { useEffect, memo } from "react";
import { ContactList } from "../components/ContactList";
import { useContactStore } from "../../../stores";

interface ContactsProps {
  onStartChat?: (contactId: string) => void;
}

export const Contacts = memo<ContactsProps>(({ onStartChat }) => {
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
