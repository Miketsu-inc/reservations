import { authMutations, useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { createContext, useCallback, useContext } from "react";
import { createPermissionChecker } from "./permissions";

const AuthContext = createContext();

export function AuthProvider({ children, authContext }) {
  const router = useRouter();

  const switchMerchant = useCallback(
    (merchantId) => {
      localStorage.setItem("activeMerchantId", merchantId);
      router.invalidate();
    },
    [router]
  );

  return (
    <AuthContext.Provider
      value={{
        ...authContext,
        switchMerchant,
        can: createPermissionChecker(
          authContext?.permissions,
          authContext?.employeeId
        ),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function useSignOut() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const logout = useMutation(authMutations.logout());

  return useCallback(() => {
    logout.mutate(undefined, {
      onSuccess: () => navigate({ to: "/login" }),
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }, [logout, navigate, showToast]);
}
