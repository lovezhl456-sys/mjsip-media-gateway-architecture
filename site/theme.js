"use strict";

const themeKey = "local-nav-theme";
const colorPreference = window.matchMedia("(prefers-color-scheme: dark)");
const theme = document.getElementById("theme");

function readTheme() {
  try {
    const value = localStorage.getItem(themeKey);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function applyTheme(preference) {
  const useDark = preference === "dark" || (preference === "system" && colorPreference.matches);
  document.documentElement.dataset.theme = useDark ? "dark" : "light";
  theme.value = preference;
}

applyTheme(readTheme());
theme.addEventListener("change", () => {
  try {
    localStorage.setItem(themeKey, theme.value);
  } catch {
    // The selected theme still applies to this tab.
  }
  applyTheme(theme.value);
});
colorPreference.addEventListener("change", () => applyTheme(theme.value));
window.addEventListener("storage", event => {
  if (event.key === themeKey || event.key === null) applyTheme(readTheme());
});
