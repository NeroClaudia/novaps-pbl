/**
 * @file password-toggle.js
 * @description Shared Password Visibility Handler
 *
 * Menangani visibilitas password pada form autentikasi
 * customer dan admin menggunakan satu modul bersama.
 *
 * Modul menginisialisasi tombol password visibility
 * secara dinamis tanpa mengharuskan setiap halaman
 * menyediakan wrapper dan tombol secara manual.
 *
 * FEATURES:
 * - Toggle input password dan text.
 * - Ikon eye dan eye-off.
 * - Wrapper dan tombol dibuat secara dinamis.
 * - Accessibility melalui ARIA attributes.
 * - Pengelolaan visibility state secara independen
 *   untuk setiap input password.
 *
 * SUPPORTED FORMS:
 * - Customer Login
 * - Customer Signup
 * - Admin Login
 *
 * DOM REFERENCES:
 * - #login-form
 * - #signup-form
 * - #admin-login-form
 *
 * CSS DEPENDENCIES:
 * - .password-input-wrapper
 * - .password-toggle
 *
 * ACCESSIBILITY:
 * - aria-label    : Menjelaskan tindakan tombol.
 * - aria-pressed  : Menunjukkan visibility state.
 * - aria-controls : Menghubungkan tombol dengan input.
 * - aria-hidden   : Menyembunyikan ikon dekoratif
 *                   dari assistive technology.
 *
 * Catatan:
 * Modul ini hanya mengubah visibilitas password
 * pada sisi antarmuka pengguna.
 *
 * Nilai password, validasi form, dan mekanisme
 * autentikasi backend tidak diubah oleh modul ini.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {
  "use strict";


  // ==========================================
  // 1. PASSWORD INPUT INITIALIZATION
  // ==========================================

  // Inisialisasi password visibility pada form
  // login customer, signup, dan login admin.
  //
  // Hanya input dengan type password pada form
  // yang didukung yang akan diproses.
  const inputs = document.querySelectorAll(
      '#login-form input[type="password"], ' +
      '#signup-form input[type="password"], ' +
      '#admin-login-form input[type="password"]'
  );

  // Hentikan inisialisasi apabila halaman tidak
  // memiliki input password yang sesuai.
  if (!inputs.length) return;


  // ==========================================
  // 2. PASSWORD VISIBILITY ICONS
  // ==========================================

  /**
   * Ikon untuk menampilkan password.
   *
   * Digunakan ketika input masih bertipe password
   * dan nilai password sedang disembunyikan.
   *
   * SVG menggunakan currentColor agar warna ikon
   * mengikuti styling tombol.
   *
   * @type {string}
   */
  const eyeIcon = `
    <svg viewBox="0 0 24 24" width="20" height="20"
         fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round"
         aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  `;

  /**
   * Ikon untuk menyembunyikan password.
   *
   * Digunakan ketika input bertipe text
   * dan nilai password sedang ditampilkan.
   *
   * @type {string}
   */
  const eyeOffIcon = `
    <svg viewBox="0 0 24 24" width="20" height="20"
         fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round"
         aria-hidden="true">
      <path d="M3 3l18 18"/>
      <path d="M10.6 5.1A11.8 11.8 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3.2 4.1"/>
      <path d="M6.2 6.2C3.4 8.1 2 12 2 12s3.5 7 10 7a10.5 10.5 0 0 0 4-.8"/>
      <path d="M10 10a3 3 0 0 0 4 4"/>
    </svg>
  `;


  // ==========================================
  // 3. PASSWORD TOGGLE COMPONENT
  // ==========================================

  // Setiap input memiliki wrapper, tombol,
  // dan event handler masing-masing.
  //
  // Perubahan visibility pada satu input tidak
  // memengaruhi input password lainnya.
  inputs.forEach(input => {


    // ------------------------------------------
    // 3.1. Create Password Wrapper
    // ------------------------------------------

    // Buat container untuk mengelompokkan
    // input password dan tombol visibility.
    const wrapper = document.createElement("div");

    wrapper.className = "password-input-wrapper";

    // Tempatkan wrapper pada posisi input asli,
    // kemudian pindahkan input ke dalam wrapper.
    //
    // Elemen input asli tetap digunakan sehingga
    // atribut dan event listener yang sudah ada
    // tidak perlu dibuat ulang.
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);


    // ------------------------------------------
    // 3.2. Create Toggle Button
    // ------------------------------------------

    const toggle = document.createElement("button");

    // Gunakan type button agar interaksi toggle
    // tidak memicu submit form autentikasi.
    toggle.type = "button";

    toggle.className = "password-toggle";


    // ------------------------------------------
    // 3.3. Accessibility Initialization
    // ------------------------------------------

    // Kondisi awal password adalah tersembunyi.
    // Label menjelaskan tindakan yang tersedia.
    toggle.setAttribute("aria-label", "Show password");

    // False menunjukkan bahwa visibility
    // password belum diaktifkan.
    toggle.setAttribute("aria-pressed", "false");

    // Hubungkan tombol dengan input terkait
    // melalui ID elemen input.
    toggle.setAttribute("aria-controls", input.id);

    // Gunakan ikon eye sebagai tampilan awal.
    toggle.innerHTML = eyeIcon;

    // Tambahkan tombol ke dalam wrapper.
    wrapper.appendChild(toggle);


    // ==========================================
    // 4. PASSWORD VISIBILITY EVENT
    // ==========================================

    /**
     * Menangani perubahan visibility password.
     *
     * Input type password menyembunyikan nilai,
     * sedangkan input type text menampilkan nilai.
     *
     * Ikon dan ARIA attributes diperbarui agar
     * selalu sesuai dengan kondisi input terbaru.
     */
    toggle.addEventListener("click", () => {

      // Periksa visibility state berdasarkan
      // tipe input sebelum perubahan dilakukan.
      const isVisible = input.type === "text";

      // Ubah tipe input tanpa mengubah nilainya.
      input.type = isVisible ? "password" : "text";

      // Perbarui ikon berdasarkan kondisi
      // password setelah visibility diubah.
      toggle.innerHTML = isVisible ? eyeIcon : eyeOffIcon;

      // Perbarui label agar screen reader
      // dapat menjelaskan tindakan berikutnya.
      toggle.setAttribute(
        "aria-label",
        isVisible ? "Show password" : "Hide password"
      );

      // Sinkronkan pressed state dengan
      // visibility password terbaru.
      toggle.setAttribute(
        "aria-pressed",
        String(!isVisible)
      );
    });
  });
})();
