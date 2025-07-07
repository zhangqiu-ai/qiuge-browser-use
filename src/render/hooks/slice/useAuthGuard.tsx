import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

import { useAuthStore } from "@/render/stores";

export const useAuthGuard = (redirectPath = "/auth") => {
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isLoggedIn) {
      // Save the current location to redirect back after login
      navigate(redirectPath, {
        state: { from: location.pathname },
      });
    }
  }, [isLoggedIn, navigate, location, redirectPath]);

  return isLoggedIn;
};
