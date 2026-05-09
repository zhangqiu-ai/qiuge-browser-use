import { memo } from "react";
import { Button, Tooltip } from "antd";
import {
  FileOutlined,
  FolderOpenOutlined,
  LinkOutlined,
  SmileOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

interface LegacyToolbarProps {
  handleImageButtonClick: () => void;
  handleFileButtonClick: () => void;
  handleReferenceButtonClick: () => void;
}

interface NewToolbarProps {
  onFileSelect: (files: File[]) => void;
  onFolderSelect?: (files: File[], folderName: string) => void;
  onAddReference: () => void;
}

type ToolbarProps = LegacyToolbarProps | NewToolbarProps;

const isLegacyProps = (props: ToolbarProps): props is LegacyToolbarProps => {
  return "handleImageButtonClick" in props;
};

export const Toolbar = memo<ToolbarProps>((props) => {
  const { t } = useTranslation();

  const handleFileClick = () => {
    if (isLegacyProps(props)) {
      props.handleFileButtonClick();
      return;
    }

    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (files) props.onFileSelect(Array.from(files));
    };
    input.click();
  };

  const handleFolderClick = () => {
    if (isLegacyProps(props) || !props.onFolderSelect) {
      return;
    }

    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    (
      input as HTMLInputElement & { webkitdirectory?: boolean }
    ).webkitdirectory = true;
    input.onchange = (e) => {
      const fileList = (e.target as HTMLInputElement).files;
      if (!fileList || fileList.length === 0) return;

      const files = Array.from(fileList);
      const firstPath = (files[0] as File & { webkitRelativePath?: string })
        .webkitRelativePath;
      const folderName =
        firstPath?.split("/")[0] || t("myChat.defaultFolderName");

      props.onFolderSelect?.(files, folderName);
    };
    input.click();
  };

  const handleReferenceClick = () => {
    if (isLegacyProps(props)) {
      props.handleReferenceButtonClick();
      return;
    }
    props.onAddReference();
  };

  return (
    <div className="my-chat-toolbar">
      <div className="my-chat-toolbar__actions">
        <Tooltip title={t("myChat.tools.emoji")}>
          <Button
            type="text"
            icon={<SmileOutlined />}
            className="my-chat-toolbar__button"
          />
        </Tooltip>
        <Tooltip title={t("myChat.tools.file")}>
          <Button
            type="text"
            icon={<FileOutlined />}
            onClick={handleFileClick}
            className="my-chat-toolbar__button"
          />
        </Tooltip>
        {!isLegacyProps(props) && (
          <Tooltip title={t("myChat.tools.folder")}>
            <Button
              type="text"
              icon={<FolderOpenOutlined />}
              onClick={handleFolderClick}
              className="my-chat-toolbar__button"
            />
          </Tooltip>
        )}
        <Tooltip title={t("myChat.tools.reference")}>
          <Button
            type="text"
            icon={<LinkOutlined />}
            onClick={handleReferenceClick}
            className="my-chat-toolbar__button"
          />
        </Tooltip>
      </div>
    </div>
  );
});
