import { createContext, useContext } from "react";

export const FALLBACK_HREF = "/";

// Shared by the signup steps, so going back from the code step keeps what was
// typed into the form
export const SignupContext = createContext(null);

export function useSignup() {
  return useContext(SignupContext);
}
