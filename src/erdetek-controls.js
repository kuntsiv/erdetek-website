const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const themeModes = ["auto", "light", "dark"];

export function storeLanguage(lang) {
  try {
    localStorage.setItem("erdetek-lang", lang);
  } catch {
    // The URL remains the source of the current language.
  }
}

function applyTheme(mode) {
  const dark = mode === "dark" || (mode === "auto" && systemTheme.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.themeMode = mode;
  for (const button of document.querySelectorAll("[data-theme-mode]")) {
    button.setAttribute("aria-pressed", String(button.dataset.themeMode === mode));
  }
}

export function initControls() {
  const mode = document.documentElement.dataset.themeMode;
  applyTheme(themeModes.includes(mode) ? mode : "auto");
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("primary-nav");
  if (toggle && nav) {
    toggle.onclick = () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
    };
    nav.onkeydown = (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        toggle.click();
        toggle.focus();
      }
    };
  }
}

document.addEventListener("click", (event) => {
  const mode = event.target.closest("button[data-theme-mode]")?.dataset.themeMode;
  if (themeModes.includes(mode)) {
    try {
      localStorage.setItem("erdetek-theme", mode);
    } catch {
      // The selected mode still takes effect for this page.
    }
    applyTheme(mode);
  }
  const lang = event.target.closest("a[data-lang]")?.dataset.lang;
  if (lang) storeLanguage(lang);
});

systemTheme.addEventListener("change", () => {
  if (document.documentElement.dataset.themeMode === "auto") applyTheme("auto");
});
