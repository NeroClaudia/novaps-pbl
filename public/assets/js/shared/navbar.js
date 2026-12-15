/**
 * @file navbar.js
 * @description NovaPS - Shared Navbar
 *
 * Menangani dropdown My Account, mobile menu, dan logout.
 * Autentikasi menggunakan PHP Session.
 */

(() => {
  "use strict";

  // ==========================================
  // 1. DOM REFERENCES
  // ==========================================

  // Desktop dropdown elements
  const profileBtn = document.getElementById("profileBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const profileMenu = profileBtn?.parentElement;

  // Mobile menu elements
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mobileMenu = document.getElementById("mobileMenu");
  const mobileLogoutBtn = document.getElementById("mobileLogoutBtn");

  // Mobile icon elements
  const menuIconHamburger = document.getElementById("menuIconHamburger");
  const menuIconClose = document.getElementById("menuIconClose");

  // ==========================================
  // 2. STATE & CONFIG
  // ==========================================

  let loggingOut = false;

  // ==========================================
  // 3. HELPERS
  // ==========================================

  /**
   * Mengatur status dropdown desktop My Account.
   */
  function setProfileOpen(open) {
    if (!profileMenu || !profileBtn) return;
    profileMenu.toggleAttribute("data-open", open);
    profileBtn.setAttribute("aria-expanded", String(open));
  }

  /**
   * Mengatur status mobile menu.
   */
  function setMobileMenuOpen(open) {
    if (!mobileMenu || !mobileMenuBtn) return;

    mobileMenu.toggleAttribute("data-open", open);
    mobileMenuBtn.setAttribute("aria-expanded", String(open));

    // Toggle visibility class
    mobileMenu.classList.toggle("hidden", !open);

    // Toggle icons
    if (menuIconHamburger && menuIconClose) {
      menuIconHamburger.classList.toggle("hidden", open);
      menuIconHamburger.classList.toggle("block", !open);
      menuIconClose.classList.toggle("hidden", !open);
      menuIconClose.classList.toggle("block", open);
    }
  }

  function closeAllMenus() {
    setProfileOpen(false);
    setMobileMenuOpen(false);
  }

  // ==========================================
  // 4. EVENT LISTENERS
  // ==========================================

  // --- Mobile Menu ---

  if (mobileMenuBtn && mobileMenu) {
    mobileMenuBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      const isOpen = mobileMenu.hasAttribute("data-open");
      setMobileMenuOpen(!isOpen);

      // Close desktop menu if open
      setProfileOpen(false);
    });
  }

  // --- Desktop Dropdown ---

  if (profileBtn) {
    profileBtn.addEventListener("click", (event) => {
      event.stopPropagation();

      if (typeof NovaPS !== 'undefined' && !NovaPS.isLoggedIn()) {
        setProfileOpen(false);
        return;
      }

      const isOpen = profileMenu.hasAttribute("data-open");
      setProfileOpen(!isOpen);

      // Close mobile menu if open
      setMobileMenuOpen(false);
    });
  }

  // --- Global Clicks & Keys ---

  document.addEventListener("click", (event) => {
    // If clicking outside profile menu
    if (profileMenu && !profileMenu.contains(event.target)) {
      setProfileOpen(false);
    }
    // If clicking outside mobile menu
    if (mobileMenu && !mobileMenu.contains(event.target) && !mobileMenuBtn?.contains(event.target)) {
      setMobileMenuOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAllMenus();
    }
  });

  // --- Auth Changes ---

  document.addEventListener("novaps:authchange", () => {
    if (typeof NovaPS !== 'undefined' && !NovaPS.isLoggedIn()) {
      closeAllMenus();
    }
  });

  // --- Resize Handling ---

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (window.innerWidth >= 640) {
        setMobileMenuOpen(false);
      }
    }, 150);
  });

  // ==========================================
  // 5. LOGOUT HANDLER
  // ==========================================

  /**
   * Handler logout bersama untuk desktop & mobile.
   */
  async function handleLogout(event, button) {
    event.preventDefault();
    event.stopPropagation();

    if (loggingOut) return;

    loggingOut = true;
    button.disabled = true;
    const originalText = button.textContent;
    button.textContent = "Logging out...";

    try {
      if (typeof NovaPS !== 'undefined' && NovaPS.logout) {
        await NovaPS.logout();
      }

      closeAllMenus();
      const redirect = document.body.dataset.logoutRedirect || "/index.php";
      window.location.replace(redirect);
    } catch (error) {
      console.error("Logout gagal:", error);
      if (typeof Popup !== 'undefined' && Popup.error) {
        await Popup.error("Gagal logout dari server. Silahkan coba lagi.", "Logout Failed");
      }
      loggingOut = false;
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", (e) => handleLogout(e, logoutBtn));
  }

  if (mobileLogoutBtn) {
    mobileLogoutBtn.addEventListener("click", (e) => handleLogout(e, mobileLogoutBtn));
  }

  // ==========================================
  // 6. INITIAL STATE
  // ==========================================

  if (typeof NovaPS !== 'undefined' && NovaPS.authReady) {
    NovaPS.authReady.then(isAuthenticated => {
      if (!isAuthenticated) {
        closeAllMenus();
      }
    });
  }
})();
