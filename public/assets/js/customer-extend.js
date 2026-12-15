/**
 * @file customer-extend.js
 * @description NovaPS - Customer Rental Extension
 *
 * Mengelola pengajuan perpanjangan rental dan
 * pengiriman bukti pembayaran perpanjangan.
 *
 * FEATURES:
 * - Rental extension modal.
 * - Additional rental duration selection.
 * - Additional cost estimation.
 * - Extension request submission.
 * - Existing extension payment recovery.
 * - Extension payment deadline countdown.
 * - Payment proof validation.
 * - Local payment proof preview.
 * - Extension payment proof upload.
 * - Modal dan timer cleanup.
 *
 * BACKEND ENDPOINTS:
 * - POST /api/rentals/extend-request.php
 * - POST /api/rentals/extension-payment-proof.php
 *
 * DEPENDENCIES:
 * - shared/popup.js
 *
 * DOM REFERENCES:
 * - #extend-modal
 * - #extend-request-form
 * - #extend-payment-form
 * - #extend-days
 * - #extend-price
 * - #extend-payment-timer
 * - #extend-proof
 *
 * BUSINESS FLOW:
 * 1. Customer memilih rental yang akan diperpanjang.
 * 2. Customer menentukan tambahan durasi rental.
 * 3. Frontend menampilkan estimasi biaya tambahan.
 * 4. Backend memproses pengajuan perpanjangan.
 * 5. Customer menerima informasi pembayaran.
 * 6. Customer mengirim bukti pembayaran.
 * 7. Pengajuan menunggu verifikasi admin.
 *
 * BUSINESS RULES:
 * - Pilihan tambahan hari mengikuti data maxDays
 *   yang disediakan oleh halaman PHP.
 * - Bukti pembayaran menggunakan JPG atau PNG.
 * - Ukuran bukti pembayaran maksimal 2 MB.
 * - Pembayaran memiliki batas waktu.
 *
 * SECURITY:
 * Estimasi harga dan countdown pada frontend
 * hanya digunakan untuk kebutuhan antarmuka.
 *
 * Backend tetap menentukan kelayakan perpanjangan,
 * ketersediaan jadwal, biaya, deadline pembayaran,
 * dan status pengajuan rental extension.
 *
 * Pengiriman bukti pembayaran tidak secara langsung
 * mengubah durasi rental menjadi lebih panjang.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const modal = $("extend-modal");

  if (!modal) return;

  const requestForm = $("extend-request-form");
  const paymentForm = $("extend-payment-form");

  /**
   * Rental extension interaction state.
   *
   * rentalId    : ID rental yang dipilih.
   * extensionId : ID pengajuan perpanjangan.
   * deadline    : Timestamp deadline pembayaran.
   * pricePerDay : Harga rental per hari.
   * busy        : Status request yang berlangsung.
   * timerId     : Identifier interval countdown.
   * previewUrl  : Object URL bukti pembayaran.
   *
   * State digunakan bersama oleh request form
   * dan payment form dalam extension modal.
   */

  let rentalId = null;
  let extensionId = null;
  let deadline = 0;
  let pricePerDay = 0;
  let busy = false;
  let timerId = null;
  let previewUrl = null;

  const money = amount =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(amount);
    
  /**
   * Membaca dan memvalidasi response backend.
   *
   * Response dianggap berhasil apabila HTTP status
   * berhasil dan result.success bernilai true.
   *
   * @param {Response} response Fetch API response.
   * @returns {Promise<*>} Data dari response API.
   * @throws {Error} Jika response tidak berhasil.
   */

  async function readJSON(response) {
    const result = await response.json();

    if (!response.ok || result.success !== true) {
      throw new Error(
        result.message || "Permintaan gagal diproses."
      );
    }

    return result.data;
  }

  function showError(message) {
    $("extend-error").textContent = message;
  }

  /**
   * Menghitung estimasi biaya tambahan rental.
   *
   * Biaya dihitung dari harga rental per hari
   * dikalikan jumlah tambahan hari yang dipilih.
   *
   * Hasil ditampilkan dalam format mata uang IDR.
   * Biaya final tetap ditentukan oleh backend.
   *
   * @returns {void}
   */

  function updatePrice() {
    const days = Number($("extend-days").value);

    $("extend-price").textContent =
      `Additional Cost: ${money(pricePerDay * days)}`;
  }

  /**
   * Memperbarui countdown pembayaran perpanjangan.
   *
   * Sisa waktu dihitung berdasarkan selisih
   * deadline dan Date.now().
   *
   * Countdown ditampilkan dalam format MM:SS.
   *
   * Tombol upload dinonaktifkan apabila deadline
   * telah habis atau request sedang berlangsung.
   *
   * Ketika countdown mencapai nol, pesan expiry
   * ditampilkan dan interval dihentikan.
   *
   * Catatan:
   * Countdown ini menggunakan jam perangkat.
   * Validasi deadline aktual tetap dilakukan
   * oleh backend ketika pembayaran diproses.
   *
   * @returns {void}
   */

  function updateTimer() {
    const seconds = Math.max(
      0,
      Math.ceil((deadline - Date.now()) / 1000)
    );

    $("extend-payment-timer").textContent =
      `Payment deadline: ${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

    $("extend-upload-submit").disabled =
      seconds === 0 || busy;

    if (seconds === 0) {
      showError("Batas pembayaran telah habis. Silakan ajukan kembali.");
      clearInterval(timerId);
      timerId = null;
    }
  }

  /**
   * Menampilkan tahap pembayaran rental extension.
   *
   * Extension ID disimpan untuk digunakan ketika
   * customer mengirim bukti pembayaran.
   *
   * Jika backend menyediakan total_cost,
   * nilai tersebut digunakan sebagai biaya pembayaran.
   *
   * Jika tidak tersedia, biaya ditampilkan berdasarkan
   * harga per hari dan jumlah tambahan hari.
   *
   * Deadline diperoleh dari payment_expires_at.
   * Request form disembunyikan dan payment form
   * ditampilkan.
   *
   * Interval sebelumnya dihentikan sebelum
   * countdown pembayaran baru dijalankan.
   *
   * @param {Object} data Informasi rental extension.
   * @param {number|string} data.extension_id
   * @param {number} data.extra_days
   * @param {number|string} [data.total_cost]
   * @param {string} data.payment_expires_at
   *
   * @returns {void}
   */

  function showPayment(data) {
    extensionId = Number(data.extension_id);

    if (data.total_cost !== undefined) {
      $("extend-payment-amount").textContent =
        money(Number(data.total_cost));
    } else {
      $("extend-payment-amount").textContent =
        money(pricePerDay * Number(data.extra_days));
    }

    deadline = Date.parse(data.payment_expires_at);

    requestForm.hidden = true;
    paymentForm.hidden = false;

    clearInterval(timerId);
    timerId = setInterval(updateTimer, 1000);
    updateTimer();
  }

    /**
     * Membersihkan preview bukti pembayaran.
     *
     * Object URL dilepaskan, input file dikosongkan,
     * nama file dihapus, dan preview disembunyikan.
     *
     * Digunakan ketika modal dibuka, ditutup,
     * file dihapus, atau validasi file gagal.
     *
     * @returns {void}
     */

    function clearProofPreview() {
    const image = $("extend-preview-image");

    if (previewUrl !== null) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }

    image.removeAttribute("src");

    $("extend-proof").value = "";
    $("extend-file-name").textContent = "";
    $("extend-preview-wrapper").hidden = true;
    }

    /**
     * Memperbarui preview bukti pembayaran extension.
     *
     * Preview sebelumnya dibersihkan tanpa menghapus
     * file baru yang sedang dipilih.
     *
     * VALIDATION:
     * - MIME type JPG atau PNG.
     * - Ukuran file lebih dari nol.
     * - Ukuran maksimal 2 MB.
     *
     * File yang memenuhi validasi ditampilkan
     * menggunakan object URL.
     *
     * Nama dan ukuran file ditampilkan agar
     * customer dapat meninjau bukti pembayaran
     * sebelum melakukan upload.
     *
     * @returns {void}
     */

    function updateProofPreview() {
    const file = $("extend-proof").files[0];

    // Bersihkan preview lama tanpa menghapus pilihan baru.
    if (previewUrl !== null) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }

    $("extend-preview-image").removeAttribute("src");
    $("extend-preview-wrapper").hidden = true;
    $("extend-file-name").textContent = "";

    if (!file) return;

    const allowedTypes = [
        "image/jpeg",
        "image/png"
    ];

    if (!allowedTypes.includes(file.type)) {
        clearProofPreview();
        showError("File harus berupa JPG atau PNG.");
        return;
    }

    if (file.size === 0 || file.size > 2 * 1024 * 1024) {
        clearProofPreview();
        showError("Ukuran gambar maksimal 2 MB.");
        return;
    }

    showError("");

    previewUrl = URL.createObjectURL(file);

    $("extend-preview-image").src = previewUrl;
    $("extend-file-name").textContent =
        `${file.name} · ${(file.size / 1024).toFixed(1)} KB`;

    $("extend-preview-wrapper").hidden = false;
    }

  /**
   * Membuka modal perpanjangan rental.
   *
   * Informasi rental diperoleh dari data attribute
   * pada tombol yang dipilih customer.
   *
   * DATA ATTRIBUTES:
   * - data-rental-id
   * - data-price
   * - data-device
   * - data-max-days
   * - data-extension-id
   * - data-created-at
   * - data-extra-days
   *
   * Pilihan tambahan durasi dibuat secara dinamis
   * berdasarkan batas hari yang diberikan PHP.
   *
   * Jika terdapat pengajuan extension sebelumnya,
   * modal langsung menampilkan tahap pembayaran.
   *
   * Deadline pengajuan yang dilanjutkan dihitung
   * dari createdAt ditambah lima menit.
   *
   * Jika belum terdapat pengajuan, customer
   * diarahkan untuk memilih tambahan durasi.
   *
   * @param {HTMLElement} button Tombol extension.
   * @returns {void}
   */

  function openModal(button) {
    rentalId = Number(button.dataset.rentalId);
    pricePerDay = Number(button.dataset.price);

    $("extend-device").textContent = button.dataset.device;
    $("extend-error").textContent = "";
    clearProofPreview();

    requestForm.hidden = false;
    paymentForm.hidden = true;

    const select = $("extend-days");
    select.replaceChildren();

    const maxDays = Number(button.dataset.maxDays);

    for (let days = 1; days <= maxDays; days++) {
      const option = new Option(
        `${days} day(s)`,
        String(days)
      );

      select.add(option);
    }

    updatePrice();

    modal.hidden = false;

    if (button.dataset.extensionId) {
      const createdAt = Date.parse(button.dataset.createdAt);

      showPayment({
        extension_id: button.dataset.extensionId,
        extra_days: Number(button.dataset.extraDays),
        payment_expires_at: new Date(
          createdAt + 5 * 60 * 1000
        ).toISOString()
      });
    } else {
      select.focus();
    }
  }

  /**
   * Menutup modal perpanjangan rental.
   *
   * Modal tidak dapat ditutup ketika request
   * sedang berlangsung.
   *
   * Preview dan interval countdown dibersihkan
   * sebelum modal tidak lagi digunakan.
   *
   * Menutup modal tidak membatalkan pengajuan
   * extension yang telah dibuat pada backend.
   *
   * @returns {void}
   */

  function closeModal() {
    if (busy) return;

    clearProofPreview();

    modal.hidden = true;
    clearInterval(timerId);
    timerId = null;
  }

  document.querySelectorAll("[data-extend-open]")
    .forEach(button => {
      button.addEventListener("click", () => openModal(button));
    });

  $("extend-close").addEventListener("click", closeModal);

  $("extend-proof").addEventListener("change", updateProofPreview);

  $("extend-remove-proof").addEventListener("click", clearProofPreview);

  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modal.hidden) {
      closeModal();
    }
  });

  $("extend-days").addEventListener("change", updatePrice);

  /**
   * Mengirim pengajuan perpanjangan rental.
   *
   * REQUEST FLOW:
   * 1. Mencegah submit form bawaan browser.
   * 2. Memeriksa busy state.
   * 3. Menonaktifkan tombol pengajuan.
   * 4. Mengirim rental_id dan extra_days.
   * 5. Memvalidasi response backend.
   * 6. Menampilkan tahap pembayaran.
   *
   * Jika pengajuan gagal, pesan error ditampilkan
   * tanpa menutup modal.
   *
   * Busy state dan tombol pengajuan dipulihkan
   * setelah request selesai.
   *
   * Backend menentukan apakah rental masih
   * memenuhi syarat untuk diperpanjang.
   */

  requestForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;

    busy = true;
    showError("");
    $("extend-request-submit").disabled = true;

    try {
      const response = await fetch(
        "/api/rentals/extend-request.php",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            rental_id: rentalId,
            extra_days: Number($("extend-days").value)
          })
        }
      );

      const data = await readJSON(response);

      showPayment(data);

    } catch (error) {
      showError(error.message);
    } finally {
      busy = false;
      $("extend-request-submit").disabled = false;
      updateTimerIfPaymentOpen();
    }
  });

  /**
   * Memperbarui countdown apabila payment form
   * sedang ditampilkan.
   *
   * Digunakan setelah request selesai agar status
   * tombol upload sesuai dengan busy state dan
   * sisa waktu pembayaran.
   *
   * @returns {void}
   */

  function updateTimerIfPaymentOpen() {
    if (!paymentForm.hidden) updateTimer();
  }

  /**
   * Mengirim bukti pembayaran rental extension.
   *
   * PAYMENT PROOF FLOW:
   * 1. Mencegah submit form bawaan browser.
   * 2. Memeriksa busy state dan extension ID.
   * 3. Memeriksa keberadaan bukti pembayaran.
   * 4. Memvalidasi MIME type dan ukuran file.
   * 5. Membentuk multipart FormData.
   * 6. Mengirim extension_id dan payment_proof.
   * 7. Memvalidasi response backend.
   * 8. Menampilkan notifikasi keberhasilan.
   * 9. Memuat ulang halaman.
   *
   * Jika upload gagal, pesan error ditampilkan
   * dan busy state dipulihkan.
   *
   * Bukti pembayaran yang berhasil dikirim
   * masih membutuhkan verifikasi admin.
   *
   * Backend tetap memvalidasi deadline, status
   * extension, dan kelayakan bukti pembayaran.
   */

  paymentForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy || !extensionId) return;

    const file = $("extend-proof").files[0];

    if (!file) {
      showError("Pilih bukti pembayaran terlebih dahulu.");
      return;
    }

    if (
      file.size > 2 * 1024 * 1024 ||
      !["image/jpeg", "image/png"].includes(file.type)
    ) {
      showError("File harus JPG/PNG maksimal 2 MB.");
      return;
    }

    busy = true;
    showError("");
    $("extend-upload-submit").disabled = true;

    try {
      const formData = new FormData();

      formData.append("extension_id", String(extensionId));
      formData.append("payment_proof", file);

      const response = await fetch(
        "/api/rentals/extension-payment-proof.php",
        {
          method: "POST",
          credentials: "same-origin",
          body: formData
        }
      );

      await readJSON(response);

      await Popup.success(
        "Bukti pembayaran berhasil dikirim. " +
        "Menunggu verifikasi admin.",
        "Payment Proof Submitted"
      );

      location.reload();

    } catch (error) {
      showError(error.message);
    } finally {
      busy = false;
      updateTimerIfPaymentOpen();
    }
  });
})();
