(() => {
  "use strict";

  // Theme toggle (dark default, follows system prefers-color-scheme, saved in localStorage)
  const root = document.documentElement;
  const prefersLight = () =>
    window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
  const currentTheme = () => {
    const attr = root.getAttribute("data-theme");
    if (attr === "dark" || attr === "light") return attr;
    return prefersLight() ? "light" : "dark";
  };
  const saved = localStorage.getItem("oktin-theme");
  if (saved === "dark" || saved === "light") {
    root.setAttribute("data-theme", saved);
  }

  const themeBtn = document.getElementById("theme-toggle");
  const syncThemeLabel = () => {
    if (!themeBtn) return;
    const isDark = currentTheme() === "dark";
    themeBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  };
  syncThemeLabel();

  // Live GitHub Stars count (stale-while-revalidate localStorage cache + shields.io fallback)
  const starsEl = document.getElementById("gh-stars");
  if (starsEl) {
    const cacheKey = "oktin-gh-stars-v2";
    const ttlMs = 10 * 60 * 1000;
    const formatStars = (n) =>
      n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n);
    const applyStars = (n) => {
      if (!Number.isFinite(n) || n < 0) return false;
      const label = formatStars(Math.floor(n));
      starsEl.textContent = label;
      const pill = starsEl.closest("a");
      if (pill) {
        pill.setAttribute("aria-label", `${label} stars on GitHub — Star Oktin`);
      }
      return true;
    };

    let cachedTs = 0;
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.count === "number") {
          applyStars(parsed.count);
          cachedTs = typeof parsed.ts === "number" ? parsed.ts : 0;
        }
      }
    } catch {
      // Ignore storage errors (private mode, disabled storage).
    }

    const fetchGitHubStars = () =>
      fetch("https://api.github.com/repos/oktin-labs/oktin", {
        headers: { Accept: "application/vnd.github+json" },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) =>
          data && typeof data.stargazers_count === "number"
            ? data.stargazers_count
            : null
        )
        .catch(() => null);

    const fetchShieldsStars = () =>
      fetch("https://img.shields.io/github/stars/oktin-labs/oktin.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return null;
          const raw = String(data.value ?? data.message ?? "").trim();
          const num = Number(raw.replace(/,/g, ""));
          return Number.isFinite(num) ? num : null;
        })
        .catch(() => null);

    if (Date.now() - cachedTs > ttlMs) {
      fetchGitHubStars()
        .then((count) => (count !== null ? count : fetchShieldsStars()))
        .then((count) => {
          if (count !== null && applyStars(count)) {
            try {
              localStorage.setItem(
                cacheKey,
                JSON.stringify({ count, ts: Date.now() })
              );
            } catch {
              // Ignore storage quota errors.
            }
          }
        })
        .catch(() => {});
    }
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = currentTheme() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("oktin-theme", next);
      syncThemeLabel();
    });
  }

  // Mobile nav toggle
  const menuBtn = document.querySelector(".menu-toggle");
  const navLinks = document.getElementById("primary-nav");
  if (menuBtn && navLinks) {
    menuBtn.addEventListener("click", () => {
      const expanded = menuBtn.getAttribute("aria-expanded") === "true";
      menuBtn.setAttribute("aria-expanded", String(!expanded));
      navLinks.classList.toggle("is-open", !expanded);
    });
    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        menuBtn.setAttribute("aria-expanded", "false");
        navLinks.classList.remove("is-open");
      });
    });
  }

  // Accessible tabs
  document.querySelectorAll("[data-tabs]").forEach((container) => {
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    const panels = Array.from(container.querySelectorAll('[role="tabpanel"]'));

    const activate = (target) => {
      tabs.forEach((tab) => {
        const selected = tab === target;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
      panels.forEach((panel) => {
        panel.hidden = panel.id !== target.getAttribute("aria-controls");
      });
    };

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activate(tab));
      tab.addEventListener("keydown", (e) => {
        let next = null;
        if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
        if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") next = 0;
        if (e.key === "End") next = tabs.length - 1;
        if (next !== null) {
          e.preventDefault();
          tabs[next].focus();
          activate(tabs[next]);
        }
      });
    });
  });

  // One-click copy buttons
  document.querySelectorAll(".code-panel").forEach((panel) => {
    const codeEl = panel.querySelector("code");
    const btn = panel.querySelector(".copy-btn");
    if (!codeEl || !btn) return;

    btn.addEventListener("click", async () => {
      const text = codeEl.textContent || "";
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "absolute";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      const prev = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(() => {
        btn.textContent = prev;
      }, 1400);
    });
  });
})();
