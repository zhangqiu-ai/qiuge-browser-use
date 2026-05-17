import { useCallback, useState } from "react";

import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { useAuthStore } from "../../../stores";
import { Navigate, useLocation } from "react-router-dom";
import type { PendingWorkspaceJoinDraft } from "./workspaceJoinDraft";

enum AuthMode {
  LOGIN = "login",
  REGISTER = "register",
  FORGOT_PASSWORD = "forgot_password",
}

export const AuthContainer = () => {
  const [authMode, setAuthMode] = useState<AuthMode>(AuthMode.LOGIN);
  const [pendingWorkspaceJoin, setPendingWorkspaceJoin] =
    useState<PendingWorkspaceJoinDraft | null>(null);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const location = useLocation();
  const clearPendingWorkspaceJoin = useCallback(
    () => setPendingWorkspaceJoin(null),
    [],
  );

  // If user is already logged in, redirect to dashboard
  // or to the page they were trying to access
  if (isLoggedIn) {
    const from = location.state?.from || "/dashboard";
    return <Navigate to={from} replace />;
  }

  const switchToLogin = () => setAuthMode(AuthMode.LOGIN);
  const switchToRegister = () => setAuthMode(AuthMode.REGISTER);
  const switchToForgotPassword = () => setAuthMode(AuthMode.FORGOT_PASSWORD);

  return (
    <div className="h-screen overflow-y-auto bg-[var(--surface-2)]">
      <div className="flex min-h-full items-center justify-center px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <div className="relative w-full">
          {authMode === AuthMode.LOGIN && (
            <LoginForm
              pendingWorkspaceJoin={pendingWorkspaceJoin}
              onPendingWorkspaceJoinChange={setPendingWorkspaceJoin}
              onClearPendingWorkspaceJoin={clearPendingWorkspaceJoin}
              onSwitchToRegister={switchToRegister}
              onSwitchToForgotPassword={switchToForgotPassword}
            />
          )}
          {authMode === AuthMode.REGISTER && (
            <RegisterForm
              pendingWorkspaceJoin={pendingWorkspaceJoin}
              onClearPendingWorkspaceJoin={clearPendingWorkspaceJoin}
              onSwitchToLogin={switchToLogin}
            />
          )}
          {authMode === AuthMode.FORGOT_PASSWORD && (
            <ForgotPasswordForm onSwitchToLogin={switchToLogin} />
          )}
        </div>
      </div>
    </div>
  );
};
