import { useEffect, useState } from "react";
import {
  CalendarOutlined,
  CheckCircleOutlined,
  CreditCardOutlined,
  GiftOutlined,
  MessageOutlined,
  PictureOutlined,
  TranslationOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import {
  cloudAuthApi,
  type CloudSubscriptionPlan,
} from "../../api/slice/cloud-auth";
import { UiButton, UiConfirmDialog } from "../../components/ui";
import { uiToast } from "../../components/ui/toast";
import { useAuthStore } from "../../stores";
import {
  getSubscriptionExpiresAt,
  isActiveSubscription,
} from "../../utils/subscription";

interface SubscriptionSettingsPanelProps {
  onClose?: () => void;
}

const formatPrice = (plan: CloudSubscriptionPlan) =>
  `¥${(plan.priceCents / 100).toFixed(plan.priceCents % 100 === 0 ? 0 : 1)}`;

const fallbackMonthlyPlan: CloudSubscriptionPlan = {
  planKey: "ai_monthly",
  name: "General AI Monthly",
  priceCents: 990,
  currency: "CNY",
  interval: "month",
};

const formatDate = (value: string | null, fallback: string) => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
};

export const SubscriptionSettingsPanel = ({
  onClose,
}: SubscriptionSettingsPanelProps) => {
  const { t } = useTranslation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const cloudToken = useAuthStore((state) => state.cloudToken);
  const refreshCloudSession = useAuthStore(
    (state) => state.refreshCloudSession,
  );
  const [plans, setPlans] = useState<CloudSubscriptionPlan[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [payingPlanKey, setPayingPlanKey] = useState("");
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);

  const active = isActiveSubscription(userInfo?.subscription);
  const expiresAt = getSubscriptionExpiresAt(userInfo?.subscription);
  const monthlyPlan = plans.find((plan) => plan.planKey === "ai_monthly");
  const benefitItems = [
    {
      key: "chat",
      icon: <MessageOutlined />,
      label: t("settingsPage.subscription.benefits.chat"),
    },
    {
      key: "translation",
      icon: <TranslationOutlined />,
      label: t("settingsPage.subscription.benefits.translation"),
    },
    {
      key: "image",
      icon: <PictureOutlined />,
      label: t("settingsPage.subscription.benefits.image"),
    },
  ];

  useEffect(() => {
    let cancelled = false;
    const loadPlans = async () => {
      try {
        setLoadingPlans(true);
        const result = await cloudAuthApi.subscriptionPlans();
        if (!cancelled) {
          setPlans(
            result.plans.filter((plan) => plan.planKey === "ai_monthly"),
          );
        }
      } finally {
        if (!cancelled) setLoadingPlans(false);
      }
    };
    void loadPlans();
    return () => {
      cancelled = true;
    };
  }, [t]);

  const completeMockPayment = async (planKey: string) => {
    if (!cloudToken) {
      uiToast.warning(t("settingsPage.subscription.messages.loginRequired"));
      return;
    }
    try {
      setPayingPlanKey(planKey);
      const checkout = await cloudAuthApi.checkoutSubscription(cloudToken, {
        planKey,
      });
      await cloudAuthApi.completeMockPayment(cloudToken, checkout.order.id);
      await refreshCloudSession();
      uiToast.success(t("settingsPage.subscription.messages.paymentSuccess"));
    } catch (error: any) {
      console.error("Complete mock payment failed:", error);
      uiToast.error(
        error?.message || t("settingsPage.subscription.messages.paymentFailed"),
      );
    } finally {
      setPayingPlanKey("");
    }
  };

  const cancelSubscription = async () => {
    if (!cloudToken) {
      uiToast.warning(t("settingsPage.subscription.messages.loginRequired"));
      return;
    }
    try {
      setCancelLoading(true);
      await cloudAuthApi.cancelSubscription(cloudToken);
      await refreshCloudSession();
      uiToast.success(t("settingsPage.subscription.messages.cancelSuccess"));
    } catch (error: any) {
      console.error("Cancel subscription failed:", error);
      uiToast.error(
        error?.message || t("settingsPage.subscription.messages.cancelFailed"),
      );
    } finally {
      setCancelLoading(false);
      setCancelConfirmOpen(false);
    }
  };

  return (
    <div className="subscription-panel">
      <header className="subscription-panel-header">
        <div className="subscription-panel-title-group">
          <div className="subscription-panel-title-icon">
            <CreditCardOutlined />
          </div>
          <div>
            <h2 className="subscription-panel-title">
              {t("settingsPage.subscription.title")}
            </h2>
            <p className="subscription-panel-description">
              {t("settingsPage.subscription.subtitle")}
            </p>
          </div>
        </div>
      </header>

      <main className="settings-page-body subscription-page-body">
        {!active ? (
          <div className="subscription-hero subscription-hero--inactive">
            <span className="subscription-state-pill">
              <span className="subscription-state-pill__dot" />
              {t("settingsPage.subscription.inactive")}
            </span>

            <section className="subscription-offer-card">
              <div className="subscription-offer-card__head">
                <h3>{t("settingsPage.subscription.monthly")}</h3>
                <span className="subscription-gift-pill">
                  <GiftOutlined />
                  {t("settingsPage.subscription.freeGift")}
                </span>
              </div>

              <div className="subscription-price-block">
                <strong>¥0</strong>
                <span>/{t("settingsPage.subscription.monthUnit")}</span>
              </div>
              <div className="subscription-original-price">
                {t("settingsPage.subscription.originalPrice", {
                  price: formatPrice(monthlyPlan || fallbackMonthlyPlan),
                })}
              </div>

              <div className="subscription-card-divider" />

              <div className="subscription-benefit-strip">
                {benefitItems.map((item) => (
                  <div
                    className="subscription-benefit-strip__item"
                    key={item.key}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>

              <UiButton
                color="primary"
                variant="solid"
                className="subscription-primary-button"
                isLoading={payingPlanKey === monthlyPlan?.planKey}
                isDisabled={loadingPlans || !cloudToken || !monthlyPlan}
                onPress={() =>
                  monthlyPlan && void completeMockPayment(monthlyPlan.planKey)
                }
              >
                {t("settingsPage.subscription.subscribe")}
              </UiButton>
            </section>
          </div>
        ) : (
          <div className="subscription-hero subscription-hero--active">
            <section className="subscription-current-card">
              <div>
                <span className="subscription-card-label">
                  {t("settingsPage.subscription.currentStatus")}
                </span>
                <h3>{t("settingsPage.subscription.plans.monthly")}</h3>
                <span className="subscription-active-pill">
                  <CheckCircleOutlined />
                  {t("settingsPage.subscription.active")}
                </span>
                <div className="subscription-expiry-row">
                  <CalendarOutlined />
                  <span>
                    {t("settingsPage.subscription.expiresAt", {
                      date: formatDate(
                        expiresAt,
                        t("settingsPage.subscription.longTerm"),
                      ),
                    })}
                  </span>
                </div>
              </div>
              <UiButton
                color="danger"
                variant="bordered"
                className="subscription-cancel-button"
                isLoading={cancelLoading}
                onPress={() => setCancelConfirmOpen(true)}
              >
                {t("settingsPage.subscription.cancel")}
              </UiButton>
            </section>

            <section className="subscription-benefits-card">
              <h3>{t("settingsPage.subscription.benefitsTitle")}</h3>
              <div className="subscription-benefit-grid">
                {benefitItems.map((item) => (
                  <div className="subscription-benefit-tile" key={item.key}>
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="subscription-panel-footer">
        <span className="subscription-footer-benefit">
          <GiftOutlined />
          {t(
            active
              ? "settingsPage.subscription.freeGiftNoticeActive"
              : "settingsPage.subscription.freeGiftNotice",
          )}
        </span>
        <div className="subscription-panel-footer__actions">
          <UiButton variant="light" onPress={onClose}>
            {t("common.actions.close")}
          </UiButton>
        </div>
      </footer>

      <UiConfirmDialog
        isOpen={cancelConfirmOpen}
        onOpenChange={setCancelConfirmOpen}
        title={t("settingsPage.subscription.confirmCancel.title")}
        description={t("settingsPage.subscription.confirmCancel.content")}
        confirmText={t("settingsPage.subscription.confirmCancel.confirm")}
        cancelText={t("common.actions.cancel")}
        confirmColor="danger"
        onConfirm={cancelSubscription}
      />
    </div>
  );
};
