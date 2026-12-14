/**
 * @file validation.js
 * @description Shared Form Validation
 *
 * Modul validasi form bersama untuk halaman login,
 * signup, forgot password, dan profil customer.
 *
 * Menyediakan kumpulan aturan validasi yang dapat
 * digunakan kembali melalui atribut HTML data-validate.
 *
 * FEATURES:
 * - Validasi field wajib diisi.
 * - Validasi format email.
 * - Validasi format nomor WhatsApp Indonesia.
 * - Validasi password.
 * - Validasi konfirmasi password.
 * - Validasi perbedaan password lama dan baru.
 * - Validasi file gambar identitas.
 * - Validasi Recovery PIN.
 * - Validasi konfirmasi Recovery PIN.
 * - Penanganan pesan error pada field.
 * - Validasi form sebelum submit.
 * - Loading state pada tombol submit.
 *
 * DEPENDENCIES:
 * - js/shared/session.js
 *   Menyediakan namespace global NovaPS.
 *
 * PUBLIC API:
 * - NovaPS.rules
 *   Kumpulan aturan validasi.
 *
 * - NovaPS.checkField(input, form)
 *   Memvalidasi satu field dan memperbarui pesan error.
 *
 * - NovaPS.initForm(form, onValid)
 *   Menginisialisasi validasi form dan menjalankan
 *   callback onValid apabila seluruh field valid.
 *
 * HTML ATTRIBUTES:
 * - data-validate : Daftar aturan validasi.
 * - data-field    : Container field dan pesan error.
 * - data-error    : Elemen untuk menampilkan pesan error.
 * - data-invalid  : Penanda field yang tidak valid.
 * - data-match    : Selector field pembanding.
 * - data-other    : Selector field yang harus berbeda.
 *
 * SUPPORTED RULES:
 * required, email, phone, password, match, different,
 * file, recoveryPin, matchPin.
 *
 * Setiap input dapat memiliki beberapa aturan validasi
 * yang dipisahkan dengan spasi. Pesan error berasal
 * dari aturan pertama yang gagal.
 *
 * Catatan:
 * Validasi frontend bertujuan memberikan feedback
 * kepada pengguna sebelum data dikirim ke server.
 *
 * Backend PHP tetap harus melakukan validasi data
 * karena validasi JavaScript dapat dilewati.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(function () {

  // ==========================================
  // 1. VALIDATION RULES
  // ==========================================

  /**
   * Kumpulan fungsi validasi field.
   *
   * Setiap fungsi mengembalikan string kosong
   * apabila nilai valid, atau pesan error apabila
   * nilai tidak memenuhi aturan.
   */
  var rules = {

    /**
     * Memastikan field tidak kosong setelah
     * whitespace pada awal dan akhir dihapus.
     *
     * @param {string} v Nilai field.
     * @returns {string} Pesan error atau string kosong.
     */
    required: function (v) {
      return v.trim() ? "" : "This field is required.";
    },

    /**
     * Memeriksa format dasar alamat email.
     *
     * Validasi ini tidak memastikan bahwa alamat
     * email benar-benar tersedia atau dapat dihubungi.
     *
     * @param {string} v Alamat email.
     * @returns {string} Pesan error atau string kosong.
     */
    email: function (v) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
        ? ""
        : "Enter a valid email address.";
    },

    /**
     * Memvalidasi format nomor WhatsApp Indonesia.
     *
     * Mendukung prefix +62, 62, atau 0 yang
     * diikuti angka 8 dan digit nomor seluler.
     *
     * Spasi dan tanda hubung diabaikan saat validasi.
     * Fungsi ini tidak memeriksa apakah nomor
     * terdaftar pada layanan WhatsApp.
     *
     * @param {string} v Nomor telepon.
     * @returns {string} Pesan error atau string kosong.
     */
    phone: function (v) {
      return /^(\+62|62|0)8\d{7,12}$/.test(v.replace(/[\s-]/g, ""))
        ? ""
        : "Enter a valid WhatsApp number (e.g. 0812-3456-7890).";
    },

    /**
     * Memvalidasi aturan dasar password.
     *
     * Password harus memiliki minimal delapan
     * karakter dan mengandung setidaknya satu angka.
     *
     * @param {string} v Password.
     * @returns {string} Pesan error atau string kosong.
     */
    password: function (v) {
      return /^(?=.*\d).{8,}$/.test(v)
        ? ""
        : "Must have 8 characters & number.";
    },

    /**
     * Memastikan nilai password sama dengan
     * field pembanding pada form.
     *
     * Selector field pembanding diperoleh
     * dari atribut data-match.
     *
     * @param {string} v Nilai password.
     * @param {HTMLElement} el Elemen input.
     * @param {HTMLFormElement} form Form terkait.
     * @returns {string} Pesan error atau string kosong.
     */
    match: function (v, el, form) {
      return v === form.querySelector(el.dataset.match).value
        ? ""
        : "Passwords do not match.";
    },

    /**
     * Memastikan password baru berbeda
     * dari password saat ini.
     *
     * Selector field pembanding diperoleh
     * dari atribut data-other.
     *
     * @param {string} v Nilai password baru.
     * @param {HTMLElement} el Elemen input.
     * @param {HTMLFormElement} form Form terkait.
     * @returns {string} Pesan error atau string kosong.
     */
    different: function (v, el, form) {
      return v !== form.querySelector(el.dataset.other).value
        ? ""
        : "New password must be different from your current password.";
    },

    /**
     * Memvalidasi file gambar identitas customer.
     *
     * Persyaratan:
     * - File harus tersedia.
     * - MIME type harus diawali image/.
     * - Ukuran maksimal 5 MB (5 × 1024 × 1024 byte).
     *
     * Pemeriksaan tipe dan isi file yang sebenarnya
     * tetap menjadi tanggung jawab backend.
     *
     * @param {string} v Nilai input file.
     * @param {HTMLInputElement} el Elemen input file.
     * @returns {string} Pesan error atau string kosong.
     */
    file: function (v, el) {
      var f = el.files[0];

      if (!f) return "Please upload your ID card.";
      if (!/^image\//.test(f.type)) return "The file must be an image.";
      if (f.size > 5 * 1024 * 1024) return "The image must be 5 MB or smaller.";

      return "";
    },

    /**
     * Memvalidasi Recovery PIN customer.
     *
     * Recovery PIN harus terdiri dari enam digit
     * angka dan tidak boleh menggunakan pola
     * lemah yang telah ditentukan.
     *
     * @param {string} v Nilai Recovery PIN.
     * @returns {string} Pesan error atau string kosong.
     */
    recoveryPin: function (v) {

        // Pastikan PIN terdiri dari tepat enam digit.
        if (!/^[0-9]{6}$/.test(v)) {
            return "Recovery PIN must contain 6 digits.";
        }

        // Daftar pola PIN umum yang dianggap
        // terlalu mudah ditebak.
        const weakPins = [
            "123456",
            "654321",
            "012345",
            "543210",
            "121212",
            "112233",
            "123123",
            "696969"
        ];

        // Tolak PIN yang seluruh digitnya sama
        // atau termasuk dalam daftar PIN lemah.
        if (
            new Set(v).size === 1 ||
            weakPins.includes(v)
        ) {
            return "Please choose a stronger recovery PIN.";
        }

        return "";
    },

    /**
     * Memastikan konfirmasi Recovery PIN sama
     * dengan nilai Recovery PIN utama.
     *
     * @param {string} v Nilai konfirmasi PIN.
     * @param {HTMLElement} el Elemen input.
     * @param {HTMLFormElement} form Form terkait.
     * @returns {string} Pesan error atau string kosong.
     */
    matchPin: function (v, el, form) {
        return v === form.querySelector(el.dataset.match).value
            ? ""
            : "Recovery PINs do not match.";
    },
  };


  // ==========================================
  // 2. FIELD VALIDATION
  // ==========================================

  /**
   * Menjalankan seluruh aturan validasi pada satu field.
   *
   * Aturan diperoleh dari atribut data-validate
   * dan dijalankan sesuai urutan yang diberikan.
   *
   * Proses berhenti ketika ditemukan aturan
   * pertama yang menghasilkan pesan error.
   *
   * Hasil validasi digunakan untuk memperbarui
   * atribut data-invalid dan elemen data-error.
   *
   * @param {HTMLElement} el Elemen input.
   * @param {HTMLFormElement} form Form terkait.
   * @returns {boolean} True jika field valid.
   */

  // The [data-invalid] attribute drives the red border through Tailwind
  // (group-data-[invalid]/field:...)
  function checkField(el, form) {

    // Pisahkan daftar aturan berdasarkan spasi.
    var names = el.dataset.validate.split(" ");
    var msg = "";

    // Jalankan aturan hingga ditemukan error pertama.
    for (var i = 0; i < names.length && !msg; i++) {
      msg = rules[names[i]](el.value, el, form);
    }

    // Temukan container field yang menyimpan
    // input dan elemen pesan error.
    var field = el.closest("[data-field]");

    // Atribut data-invalid mengontrol styling error
    // melalui selector Tailwind CSS.
    field.toggleAttribute("data-invalid", !!msg);

    // Tampilkan atau hapus pesan error.
    field.querySelector("[data-error]").textContent = msg;

    return !msg;
  }


  // ==========================================
  // 3. PUBLIC VALIDATION API
  // ==========================================

  // Publikasikan kumpulan aturan validasi
  // agar dapat digunakan oleh feature script lain.
  NovaPS.rules = rules;

  // Publikasikan fungsi validasi individual.
  NovaPS.checkField = checkField;


  // ==========================================
  // 4. FORM INITIALIZATION
  // ==========================================

  /**
   * Menginisialisasi mekanisme validasi pada form.
   *
   * Seluruh field yang memiliki atribut data-validate
   * akan didaftarkan ke dalam mekanisme validasi.
   *
   * Validasi ulang dilakukan ketika:
   * - Input file mengalami perubahan.
   * - Field yang sebelumnya tidak valid diperbarui.
   * - Form akan disubmit.
   *
   * Jika seluruh field valid, tombol submit dinonaktifkan
   * dan callback onValid dijalankan.
   *
   * Callback bertanggung jawab menangani proses submit,
   * response backend, serta pemulihan kondisi tombol
   * apabila proses submit mengalami kegagalan.
   *
   * @param {HTMLFormElement} form Form yang diinisialisasi.
   * @param {Function} onValid Callback setelah form valid.
   * @returns {void}
   */
  NovaPS.initForm = function (form, onValid) {

    // Ambil seluruh field yang menggunakan
    // atribut data-validate.
    var inputs = [].slice.call(form.querySelectorAll("[data-validate]"));


    // ------------------------------------------
    // 4.1. Interactive Field Validation
    // ------------------------------------------

    inputs.forEach(function (el) {

      // Dengarkan perubahan nilai melalui
      // event input dan change.
      ["input", "change"].forEach(function (evt) {
        el.addEventListener(evt, function () {
          var field = el.closest("[data-field]");

          // Validasi file setiap terjadi perubahan.
          // Field lain divalidasi ulang apabila
          // sebelumnya sudah memiliki error.
          if (el.type === "file" || field.hasAttribute("data-invalid")) {
            checkField(el, form);
          }
        });
      });
    });


    // ------------------------------------------
    // 4.2. Form Submit Validation
    // ------------------------------------------

    form.addEventListener("submit", function (e) {

      // Cegah submit form bawaan browser.
      // Proses submit ditangani oleh callback.
      e.preventDefault();

      var ok = true;

      // Validasi seluruh field agar setiap pesan
      // error yang ditemukan dapat ditampilkan.
      inputs.forEach(function (el) {
        if (!checkField(el, form)) ok = false;
      });

      // Hentikan proses submit apabila terdapat
      // field yang tidak memenuhi aturan.
      if (!ok) {

        // Arahkan fokus ke input pertama
        // yang memiliki validation error.
        var bad = form.querySelector("[data-invalid] input");

        if (bad) bad.focus();

        return;
      }


      // ----------------------------------------
      // 4.3. Submit Loading State
      // ----------------------------------------

      // Nonaktifkan tombol untuk mengurangi
      // kemungkinan submit berulang dari pengguna.
      var btn = form.querySelector('button[type="submit"]');

      btn.disabled = true;
      btn.textContent = "Please wait…";

      // Jalankan callback yang disediakan oleh
      // feature script setelah seluruh field valid.
      onValid(form);
    });
  };
})();
