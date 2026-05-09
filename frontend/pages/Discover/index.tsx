import { PictureOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import config from "../../../config";
import imagePromptsThumbnail from "../../assets/discover/image-prompts-thumbnail.png";
import { UiCard, UiChip } from "../../components/ui";

export const Discover = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="discover-home-page discover-home-page--single pb-8">
      <UiCard
        isPressable
        className="theme-discovery-card theme-discovery-card--featured h-full p-0"
        classNames={{ base: "theme-discovery-card__base" }}
        onPress={() => navigate(config.routeKeys.discoverImagePrompts.path)}
      >
        <div className="flex h-full flex-col">
          <img
            src={imagePromptsThumbnail}
            alt={t("discover.cards.imagePrompts.title")}
            className="theme-discovery-card__thumbnail"
            loading="eager"
          />
          <div className="flex flex-1 flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="theme-discovery-card__icon">
                <PictureOutlined />
              </div>
              <UiChip size="sm" variant="flat">
                {t("discover.cards.imagePrompts.meta")}
              </UiChip>
            </div>
            <h4 className="mt-5 mb-0 text-[20px] font-semibold text-[var(--text-primary)]">
              {t("discover.cards.imagePrompts.title")}
            </h4>
            <p className="mt-2 mb-0 text-[13px] leading-6 text-[var(--text-secondary)]">
              {t("discover.cards.imagePrompts.description")}
            </p>
          </div>
        </div>
      </UiCard>
    </div>
  );
};
