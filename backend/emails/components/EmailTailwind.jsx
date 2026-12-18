import React from "react";
import { pixelBasedPreset, Tailwind } from "react-email";
import { emailTheme } from "../theme";

void React;

// pixelBasedPreset turns Tailwind's rem sizes into px, which more mail clients support
const config = { presets: [pixelBasedPreset] };

export default function EmailTailwind({ children }) {
  return (
    <Tailwind config={config} theme={emailTheme}>
      {children}
    </Tailwind>
  );
}
