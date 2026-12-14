/**
 * @file navbar.js
 * @description NovaPS - Shared Navbar
 *
 * Menangani dropdown My Account dan logout.
 * Autentikasi menggunakan PHP Session.
 *
 * Modul bersama untuk mengelola interaksi menu akun
 * pada navbar halaman customer NovaPS.
 *
 * Status autentikasi diperoleh dari shared/session.js,
 * sedangkan proses logout dilakukan melalui backend PHP.
 *
 * FEATURES:
 * - Toggle dropdown My Account.
 * - Pemeriksaan authentication state.
 * - Penutupan dropdown melalui klik di luar menu.
 * - Penutupan dropdown melalui tombol Escape.
 * - Sinkronisasi menu dengan authentication event.
 * - Accessibility melalui atribut aria-expanded.
 * - Logout melalui backend PHP.
 * - Pencegahan proses logout secara bersamaan.
 * - Loading state pada tombol logout.
 * - Redirect setelah logout berhasil.
 * - Penanganan error menggunakan shared popup.
 *
 * DEPENDENCIES:
 * - js/shared/session.js
 *   Menyediakan authentication state dan fungsi logout.
 *
 * - js/shared/popup.js
 *   Menampilkan notifikasi ketika logout gagal.
 *
 * DOM REFERENCES:
 * - #profileBtn : Tombol dropdown My Account.
 * - #logoutBtn  : Tombol logout customer.
 *
 * CUSTOM EVENTS:
 * - novaps:authchange
 *
 * HTML ATTRIBUTES:
 * - data-open            : Status dropdown.
 * - aria-expanded        : Status dropdown untuk accessibility.
 * - data-logout-redirect : URL tujuan setelah logout.
 *
 * Catatan:
 * Modul navbar tidak mengelola PHP Session secara langsung.
 * Proses autentikasi dan logout didelegasikan kepada
 * shared/session.js dan backend PHP.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {


  // ==========================================
  // 1. DOM REFERENCES
  // ==========================================

  // Ambil tombol untuk membuka dropdown akun.
  const profileBtn = document.getElementById("profileBtn");

  // Ambil tombol logout customer.
  const logoutBtn = document.getElementById("logoutBtn");

  // Hentikan inisialisasi jika halaman tidak
  // memiliki elemen navbar yang dibutuhkan.
  if (!profileBtn || !logoutBtn) {
    return;
  }

  // Parent dari tombol profil digunakan
  // sebagai container dropdown akun.
  const profileMenu = profileBtn.parentElement;


  // ==========================================
  // 2. NAVBAR STATE
  // ==========================================

  // Menandai apakah proses logout sedang berjalan.
  // Digunakan untuk mencegah request logout ganda.
  let loggingOut = false;


  // ==========================================
  // 3. DROPDOWN HELPERS
  // ==========================================

  /**
   * Mengatur status dropdown My Account.
   *
   * Atribut data-open digunakan oleh CSS untuk
   * mengatur tampilan dropdown.
   *
   * Atribut aria-expanded memberikan informasi
   * mengenai status dropdown kepada assistive
   * technology seperti screen reader.
   *
   * @param {boolean} open True untuk membuka menu,
   *                       false untuk menutup menu.
   * @returns {void}
   */
  function setOpen(open) {
    profileMenu.toggleAttribute("data-open", open);
    profileBtn.setAttribute("aria-expanded", String(open));
  }

  /**
   * Menutup dropdown My Account.
   *
   * Digunakan kembali oleh beberapa event handler
   * agar proses penutupan menu tetap konsisten.
   *
   * @returns {void}
   */
  function closeMenu() {
    setOpen(false);
  }


  // ==========================================
  // 4. DROPDOWN EVENT LISTENERS
  // ==========================================

  /**
   * Menangani interaksi tombol My Account.
   *
   * Dropdown hanya dapat dibuka apabila
   * authentication state customer aktif.
   */
  profileBtn.addEventListener("click", event => {

    // Cegah event click diteruskan ke document
    // yang memiliki handler untuk menutup menu.
    event.stopPropagation();

    // Jangan membuka dropdown apabila customer
    // belum terautentikasi.
    if (!NovaPS.isLoggedIn()) {
      closeMenu();
      return;
    }

    // Baca status dropdown saat ini dan
    // ubah menjadi kondisi sebaliknya.
    const isOpen = profileMenu.hasAttribute("data-open");
    setOpen(!isOpen);
  });

  // Tutup dropdown ketika event click
  // diteruskan hingga document.
  document.addEventListener("click", closeMenu);

  // Izinkan pengguna menutup dropdown
  // menggunakan tombol Escape.
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });


  // ==========================================
  // 5. AUTHENTICATION STATE SYNCHRONIZATION
  // ==========================================

  // Tutup dropdown apabila session tidak valid.
  //
  // Event novaps:authchange dikirim oleh session.js
  // ketika authentication state diperbarui.
  document.addEventListener("novaps:authchange", () => {
    if (!NovaPS.isLoggedIn()) {
      closeMenu();
    }
  });


  // ==========================================
  // 6. LOGOUT HANDLER
  // ==========================================

  /**
   * Menangani proses logout customer.
   *
   * Proses logout didelegasikan kepada NovaPS.logout()
   * agar session PHP diakhiri melalui backend.
   *
   * Tombol logout dinonaktifkan selama request
   * berlangsung untuk mengurangi kemungkinan
   * pengguna mengirim request berulang.
   */
  logoutBtn.addEventListener("click", async event => {

    // Cegah perilaku bawaan elemen dan
    // hentikan propagasi event click.
    event.preventDefault();
    event.stopPropagation();

    // Abaikan interaksi apabila proses logout
    // sebelumnya masih berlangsung.
    if (loggingOut) {
      return;
    }


    // ------------------------------------------
    // 6.1. Logout Loading State
    // ------------------------------------------

    loggingOut = true;
    logoutBtn.disabled = true;

    // Simpan label awal agar dapat dikembalikan
    // setelah proses logout selesai.
    const originalText = logoutBtn.textContent;

    logoutBtn.textContent = "Logging out...";


    // ------------------------------------------
    // 6.2. Server Logout Request
    // ------------------------------------------

    try {

      // Tunggu server benar-benar menghapus PHP Session.
      //
      // NovaPS.logout() menangani request logout
      // dan membersihkan authentication state.
      await NovaPS.logout();

      closeMenu();


      // ----------------------------------------
      // 6.3. Post-Logout Redirect
      // ----------------------------------------

      // Setelah logout, kembali ke halaman utama.
      //
      // URL tujuan dapat dikonfigurasi melalui
      // atribut data-logout-redirect pada body.
      // Jika tidak tersedia, gunakan /index.php.
      const redirect = document.body.dataset.logoutRedirect || "/index.php";

      // Ganti halaman saat ini dalam browser history.
      window.location.replace(redirect);


    // ------------------------------------------
    // 6.4. Logout Error Handling
    // ------------------------------------------

    } catch (error) {

      // Catat informasi error untuk debugging.
      console.error("Logout gagal:", error);

      // Tampilkan notifikasi kegagalan menggunakan
      // shared popup agar styling tetap konsisten.
      await Popup.error(
        "Gagal logout dari server. " +
        "Silahkan coba lagi.",
        "Logout Failed"
      );


    // ------------------------------------------
    // 6.5. Restore Button State
    // ------------------------------------------

    } finally {

      // Pulihkan status tombol setelah proses
      // selesai, baik berhasil maupun gagal.
      loggingOut = false;
      logoutBtn.disabled = false;
      logoutBtn.textContent = originalText;
    }
  });


  // ==========================================
  // 7. INITIAL AUTHENTICATION CHECK
  // ==========================================

  // Jika session baru kedaluwarsa, tutup dropdown.
  //
  // Tunggu verifikasi awal session selesai agar
  // kondisi dropdown sesuai dengan hasil autentikasi.
  NovaPS.authReady.then(isAuthenticated => {
    if (!isAuthenticated) {
      closeMenu();
    }
  });
})();
