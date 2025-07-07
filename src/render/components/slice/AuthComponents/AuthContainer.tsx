import { useState } from "react";

import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { useAuthStore } from "@/render/stores";
import { Navigate, useLocation } from "react-router-dom";

enum AuthMode {
  LOGIN = "login",
  REGISTER = "register",
  FORGOT_PASSWORD = "forgot_password",
}

export const AuthContainer = () => {
  const [authMode, setAuthMode] = useState<AuthMode>(AuthMode.LOGIN);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const location = useLocation();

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
    <div
      className="flex items-center justify-center min-h-screen bg-gradient-to-r from-blue-100 to-purple-100 py-12 px-4 sm:px-6 lg:px-8"
      style={{
        backgroundImage:
          'url("https://images.unsplash.com/photo-1507842217343-583bb7270b66?ixlib=rb-1.2.1&auto=format&fit=crop&w=1350&q=80")',
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className="absolute inset-0 bg-black bg-opacity-50 backdrop-blur-sm"></div>
      <div className="w-full max-w-md space-y-8 relative z-10">
        {authMode === AuthMode.LOGIN && (
          <LoginForm
            onSwitchToRegister={switchToRegister}
            onSwitchToForgotPassword={switchToForgotPassword}
          />
        )}
        {authMode === AuthMode.REGISTER && (
          <RegisterForm onSwitchToLogin={switchToLogin} />
        )}
        {authMode === AuthMode.FORGOT_PASSWORD && (
          <ForgotPasswordForm onSwitchToLogin={switchToLogin} />
        )}
      </div>
    </div>
  );
};
