document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.querySelector("[data-site-nav-toggle]");
  const nav = document.querySelector("[data-site-nav]");
  const header = document.querySelector(".site-header");
  const backdrop = document.querySelector("[data-site-nav-backdrop]");

  if (!toggle || !nav) {
    return;
  }

  const desktopNav = window.matchMedia("(min-width: 1024px)");

  const syncMenuOffset = () => {
    if (desktopNav.matches || !header) {
      return;
    }
    const bottom = header.getBoundingClientRect().bottom;
    document.documentElement.style.setProperty("--site-menu-top", `${bottom}px`);
  };

  const setOpen = (open) => {
    if (desktopNav.matches) {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      document.body.classList.remove("site-nav-open");
      backdrop?.classList.remove("is-visible");
      backdrop?.setAttribute("hidden", "");
      return;
    }

    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.classList.toggle("site-nav-open", open);
    backdrop?.classList.toggle("is-visible", open);
    if (open) {
      backdrop?.removeAttribute("hidden");
      syncMenuOffset();
    } else {
      backdrop?.setAttribute("hidden", "");
    }
  };

  toggle.addEventListener("click", () => {
    setOpen(!nav.classList.contains("is-open"));
  });

  backdrop?.addEventListener("click", () => setOpen(false));

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      toggle.focus();
    }
  });

  const onViewportChange = () => {
    syncMenuOffset();
    if (desktopNav.matches) {
      setOpen(false);
    }
  };

  desktopNav.addEventListener("change", onViewportChange);
  window.addEventListener("resize", onViewportChange, { passive: true });
  window.addEventListener("scroll", syncMenuOffset, { passive: true });

  syncMenuOffset();
});
