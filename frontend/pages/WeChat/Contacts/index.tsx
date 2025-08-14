import { useEffect, memo } from "react";
import { ContactList } from "../components/ContactList";
import { useContactStore } from "../../../stores";

export const WeChatContacts = memo(() => {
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
      <ContactList />
    </div>
  );
});
