import { useState } from "react";
import { Divider, Popover, Space, Typography } from "antd";
import {
  WechatOutlined,
  LinkOutlined,
  AppstoreOutlined,
  ShakeOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import wechatQRCode from "../../assets/wechat.jpg";
import mpQRCode from "../../assets/wechatgongzhonghao.jpg";
import { rendererIpc } from "../../ipc";

const { Text } = Typography;

interface PromotionalSection {
  title: string;
  icon: React.ReactNode;
  content: React.ReactNode;
}

export const PromotionalInfo: React.FC<{ isDarkMode: boolean }> = ({
  isDarkMode,
}) => {
  const [activeSection, setActiveSection] = useState<string | null>(null);

  const handleLinkClick = async (url: string, e: React.MouseEvent) => {
    e.preventDefault();
    await rendererIpc.openExternalLink(url);
  };

  const sections: PromotionalSection[] = [
    {
      title: "联系我",
      icon: <WechatOutlined />,
      content: (
        <div className="p-2">
          <div className="mb-4">
            <Text className="block mb-2 text-sm">扫码关注公众号</Text>
            <img
              src={mpQRCode}
              alt="公众号二维码"
              className="w-[120px] h-[120px] object-contain"
            />
          </div>
          <div>
            <Text className="block mb-2 text-sm">添加微信好友</Text>
            <img
              src={wechatQRCode}
              alt="微信二维码"
              className="w-[120px] h-[120px] object-contain"
            />
          </div>
        </div>
      ),
    },
    {
      title: "友情链接",
      icon: <LinkOutlined />,
      content: (
        <Space direction="vertical" size="small" className="p-2">
          <a
            href="https://www.zhangqiu.pro"
            onClick={(e) => handleLinkClick("https://www.zhangqiu.pro", e)}
            className="text-sm"
          >
            秋割
          </a>
          <a
            href="hangjau.github.io"
            onClick={(e) => handleLinkClick("https://hangjau.github.io", e)}
            className="text-sm"
          >
            二一轴
          </a>
        </Space>
      ),
    },
    {
      title: "更多软件",
      icon: <AppstoreOutlined />,
      content: (
        <Space direction="vertical" size="small" className="p-2">
          <a
            href="https://mp.weixin.qq.com/s/KfUFAdN5p01hUicpnISpRg"
            onClick={(e) =>
              handleLinkClick(
                "https://mp.weixin.qq.com/s/KfUFAdN5p01hUicpnISpRg",
                e,
              )
            }
            className="text-sm"
          >
            秋割工具箱
          </a>
        </Space>
      ),
    },
    {
      title: "业务承接",
      icon: <ShakeOutlined />,
      content: (
        <div className="p-2">
          <Text className="block mb-2 text-sm">提供专业的技术服务：</Text>
          <ul className="list-disc pl-4">
            <li className="text-sm">自动化解决方案</li>
            <li className="text-sm">定制化开发</li>
            <li className="text-sm">技术咨询</li>
          </ul>
        </div>
      ),
    },
    {
      title: "商业合作",
      icon: <TeamOutlined />,
      content: (
        <div className="p-2">
          <Text className="block mb-2 text-sm">期待与您的合作：</Text>
          <Text className="block text-sm">邮箱：aizhangqiu@gmail.com</Text>
        </div>
      ),
    },
  ];

  return (
    <div
      className={`flex items-center space-x-1 px-2 ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
    >
      {sections.map((section) => (
        <Popover
          key={section.title}
          title={section.title}
          content={section.content}
          trigger="hover"
          placement="bottom"
          open={activeSection === section.title}
          onOpenChange={(open) => setActiveSection(open ? section.title : null)}
          overlayClassName="promotional-popover"
        >
          <div
            className={`
              cursor-pointer p-1.5 rounded-md transition-all duration-200 hover:scale-110
              ${isDarkMode ? "hover:bg-gray-800" : "hover:bg-gray-100"}
              ${activeSection === section.title ? (isDarkMode ? "bg-gray-800" : "bg-gray-100") : ""}
            `}
          >
            {section.icon}
          </div>
        </Popover>
      ))}
      <Divider
        type="vertical"
        style={{ height: 24, margin: "0 12px", borderWidth: 1 }}
      />
    </div>
  );
};
