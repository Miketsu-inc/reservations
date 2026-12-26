import { useRouter } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import { AuthContext } from "./auth";
import { createPermissionChecker } from "./permissions";

export function AuthProvider({ children, authContext }) {
  const router = useRouter();

  const switchMerchant = useCallback(
    (merchantId) => {
      localStorage.setItem("activeMerchantId", merchantId);
      router.invalidate();
    },
    [router]
  );

  const value = useMemo(
    () => ({
      ...authContext,
      switchMerchant,
      can: createPermissionChecker(
        authContext?.permissions,
        authContext?.employeeId
      ),
    }),
    [authContext, switchMerchant]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
