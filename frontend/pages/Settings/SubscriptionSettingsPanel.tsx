import { useEffect, useState } from "react";
import { CheckCircleOutlined, CreditCardOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

import {
  cloudAuthApi,
  type CloudSubscriptionPlan,
} from "../../api/slice/cloud-auth";
import { UiButton, UiConfirmDialog, UiSectionCard } from "../../components/ui";
import { uiToast } from "../../components/ui/toast";
import { useAuthStore } from "../../stores";
import {
  getSubscriptionExpiresAt,
  getSubscriptionPlanLabel,
  isActiveSubscription,
} from "../../utils/subscription";

interface SubscriptionSettingsPanelProps {
  onClose?: () => void;
}

const formatPrice = (plan: CloudSubscriptionPlan) =>
  `¥${(plan.priceCents / 100).toFixed(plan.priceCents % 100 === 0 ? 0 : 1)}`;

const formatDate = (value: string | null, fallback: string) => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
};

const getPlanTitleKey = (plan: CloudSubscriptionPlan) => {
  if (plan.planKey === "ai_monthly") {
    return "settingsPage.subscription.plans.monthly";
  }
  if (plan.planKey === "ai_yearly") {
    return "settingsPage.subscription.plans.yearly";
  }
  return null;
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

  useEffect(() => {
    let cancelled = false;
    const loadPlans = async () => {
      try {
        setLoadingPlans(true);
        const result = await cloudAuthApi.subscriptionPlans();
        if (!cancelled) setPlans(result.plans);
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
    <div className="settings-page">
      <header className="settings-page-header">
        <div className="settings-page-title-group">
          <div className="settings-page-title-icon">
            <CreditCardOutlined />
          </div>
          <div>
            <h2 className="settings-page-title">
              {t("settingsPage.subscription.title")}
            </h2>
            <p className="settings-page-description">
              {t("settingsPage.subscription.subtitle")}
            </p>
          </div>
        </div>
      </header>

      <main className="settings-page-body">
        <UiSectionCard>
          <div className="subscription-status-card">
            <div>
              <span className="subscription-status-card__label">
                {t("settingsPage.subscription.currentStatus")}
              </span>
              <strong>
                {active
                  ? getSubscriptionPlanLabel(userInfo?.subscription)
                  : t("settingsPage.subscription.inactive")}
              </strong>
              <small>
                {active
                  ? t("settingsPage.subscription.expiresAt", {
                      date: formatDate(
                        expiresAt,
                        t("settingsPage.subscription.longTerm"),
                      ),
                    })
                  : t("settingsPage.subscription.inactiveDescription")}
              </small>
            </div>
            {active ? (
              <div className="subscription-status-card__actions">
                <span className="subscription-status-card__active">
                  <CheckCircleOutlined />
                  {t("settingsPage.subscription.active")}
                </span>
                <UiButton
                  color="danger"
                  variant="light"
                  isLoading={cancelLoading}
                  onPress={() => setCancelConfirmOpen(true)}
                >
                  {t("settingsPage.subscription.cancel")}
                </UiButton>
              </div>
            ) : null}
          </div>
        </UiSectionCard>

        <div className="subscription-plan-grid">
          {plans.map((plan) => (
            <UiSectionCard key={plan.planKey}>
              <div className="subscription-plan-card">
                <div>
                  <span className="subscription-plan-card__period">
                    {plan.interval === "year"
                      ? t("settingsPage.subscription.yearly")
                      : t("settingsPage.subscription.monthly")}
                  </span>
                  <h3>
                    {getPlanTitleKey(plan)
                      ? t(getPlanTitleKey(plan)!)
                      : plan.name}
                  </h3>
                  <p>{t("settingsPage.subscription.planDescription")}</p>
                </div>
                <div className="subscription-plan-card__footer">
                  <strong>
                    {formatPrice(plan)}
                    <span>
                      /
                      {plan.interval === "year"
                        ? t("settingsPage.subscription.yearUnit")
                        : t("settingsPage.subscription.monthUnit")}
                    </span>
                  </strong>
                  <UiButton
                    color="primary"
                    variant="solid"
                    startContent={<CreditCardOutlined />}
                    isLoading={payingPlanKey === plan.planKey}
                    isDisabled={loadingPlans || !cloudToken}
                    onPress={() => void completeMockPayment(plan.planKey)}
                  >
                    {active
                      ? t("settingsPage.subscription.renew")
                      : t("settingsPage.subscription.subscribe")}
                  </UiButton>
                </div>
              </div>
            </UiSectionCard>
          ))}
        </div>
      </main>

      <footer className="settings-page-footer">
        <span className="settings-page-footer__status is-visible">
          {t("settingsPage.subscription.mockPaymentNotice")}
        </span>
        <div className="settings-page-footer__actions">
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
