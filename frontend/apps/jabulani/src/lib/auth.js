import { authMutations, useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { createContext, useCallback, useContext } from "react";

export const AuthContext = createContext();

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function useSignOut() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { mutate: logout } = useMutation(authMutations.logout());

  return useCallback(() => {
    logout(undefined, {
      onSuccess: () => navigate({ to: "/login" }),
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }, [logout, navigate, showToast]);
}
