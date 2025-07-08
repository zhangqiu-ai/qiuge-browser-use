import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../../stores";
import config from "../../../config";

interface AuthGuardProps {
  children: React.ReactNode;
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const requireAuth = config.appConfig.requireAuth;

  useEffect(() => {
    // If auth is not required, don't restrict navigation
    if (!requireAuth) {
      // If user is on auth page but auth is not required, redirect to dashboard
      if (location.pathname === config.routeKeys.auth.path) {
        navigate(config.routeKeys.dashboard.path);
      }
      return;
    }

    // Auth is required - handle auth flow
    if (!isLoggedIn) {
      // User is not logged in
      if (location.pathname !== config.routeKeys.auth.path) {
        // Redirect to auth page if not already there
        navigate(config.routeKeys.auth.path);
      }
    } else {
      // User is logged in
      if (location.pathname === config.routeKeys.auth.path) {
        // Redirect to dashboard if they're on the auth page
        navigate(config.routeKeys.dashboard.path);
      }
    }
  }, [isLoggedIn, location.pathname, navigate, requireAuth]);

  return <>{children}</>;
};
