// SPA Router & Bootstrap Initialization
const AppRouter = (() => {
  const VALID_ROUTES = ["home", "search", "checkout", "ticket", "my-bookings", "about", "contact", "admin"];

  function navigate(routeName) {
    const target = VALID_ROUTES.includes(routeName) ? routeName : "home";
    document.querySelectorAll(".app-view").forEach(section => {
      section.classList.toggle("d-none", section.id !== `view-${target}`);
    });

    document.querySelectorAll("#customerNavLinks .nav-link").forEach(link => {
      link.classList.toggle("active", link.dataset.route === target);
    });

    if (window.location.hash !== `#${target}`) {
      history.replaceState(null, "", `#${target}`);
    }

    // Collapse mobile navbar if open
    const navCollapse = document.getElementById("mainNav");
    if (navCollapse && navCollapse.classList.contains("show")) {
      bootstrap.Collapse.getOrCreateInstance(navCollapse).hide();
    }

    if (target === "admin") {
      AdminModule.onEnterAdminView();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function init() {
    document.querySelectorAll("[data-route]").forEach(el => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(el.dataset.route);
      });
    });

    window.addEventListener("hashchange", () => {
      const h = window.location.hash.replace("#", "");
      if (VALID_ROUTES.includes(h)) {
        navigate(h);
      }
    });

    CustomerModule.init();
    AdminModule.init();

    const initialHash = window.location.hash.replace("#", "");
    navigate(VALID_ROUTES.includes(initialHash) ? initialHash : "home");
  }

  return { navigate, init };
})();

document.addEventListener("DOMContentLoaded", AppRouter.init);
