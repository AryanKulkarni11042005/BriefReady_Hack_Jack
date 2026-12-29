export const THEME_KEY = "briefready-theme";

// Runs before the page is drawn, so a dark page never flashes white.
// Until the user chooses, it follows the device setting.
export const themeScript = `(() => {
  let theme = null;
  try { theme = localStorage.getItem("${THEME_KEY}"); } catch {}
  if (theme !== "light" && theme !== "dark")
    theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
})()`;
