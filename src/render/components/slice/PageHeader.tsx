import { ArrowLeftOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { Header } from "antd/es/layout/layout";

interface PageHeaderProps {
  title: string;
  onBack: () => void;
  onSave?: () => void;
}

const PageHeader: React.FC<PageHeaderProps> = ({ title, onBack, onSave }) => {
  return (
    <Header
      style={{
        display: "flex",
        alignItems: "center",
        padding: "0 16px",
        background: "#fff",
      }}
    >
      <Button
        type="text"
        icon={<ArrowLeftOutlined />}
        onClick={onBack}
        style={{ color: "#000" }}
      >
        返回
      </Button>
      <span style={{ flex: 1, textAlign: "center", fontSize: "18px" }}>
        {title}
      </span>
      {onSave && (
        <Button type="primary" onClick={onSave} style={{ color: "#000" }}>
          保存
        </Button>
      )}
    </Header>
  );
};

export default PageHeader;
