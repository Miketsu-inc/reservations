import { createContext, useContext } from "react";

export const FALLBACK_HREF = "/";

export const SignupContext = createContext(null);

export function useSignup() {
  return useContext(SignupContext);
}
