import React from "react";
import { pixelBasedPreset, Tailwind } from "react-email";
import { emailTheme } from "../theme";

void React;

const config = { presets: [pixelBasedPreset] };

export default function EmailTailwind({ children }) {
  return (
    <Tailwind config={config} theme={emailTheme}>
      {children}
    </Tailwind>
  );
}
