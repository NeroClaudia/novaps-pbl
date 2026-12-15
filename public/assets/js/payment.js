
/**
 * @file payment.js
 * @description NovaPS - Payment Confirmation
 *
 * PHP SSR + AJAX + Supabase Storage.
 *
 * Mengelola proses konfirmasi pembayaran customer,
 * pengiriman bukti pembayaran, countdown pembayaran,
 * dan pembatalan pesanan.
 *
 * FEATURES:
 * - Payment deadline countdown.
 * - Payment button state management.
 * - Payment proof validation.
 * - Local image preview.
 * - Payment proof upload.
 * - Cancellation confirmation modal.
 * - Cancellation reason validation.
 * - Session expiration handling.
 * - Payment conflict handling.
 * - Automatic page synchronization.
 *
 * BACKEND ENDPOINTS:
 * - POST /api/bookings/payment-proof.php
 * - POST /api/bookings/cancel.php
 *
 * DOM REFERENCES:
 * - #initial-payment-data
 * - #countdown
 * - #payment-status
 * - #proof
 * - #send-btn
 * - #cancel-btn
 * - #cancelModal
 * - #reason
 * - #confirm-cancel
 *
 * BROWSER APIs:
 * - Fetch API.
 * - FormData.
 * - Performance API.
 * - URL.createObjectURL().
 * - URL.revokeObjectURL().
 * - Page Visibility API.
 *
 * BUSINESS RULES:
 * - Bukti pembayaran menggunakan JPG atau PNG.
 * - Ukuran file maksimal 2 MB.
 * - Pembayaran harus berada dalam batas waktu.
 * - Alasan pembatalan terdiri dari 5–200 karakter.
 *
 * SECURITY:
 * Validasi frontend digunakan untuk memberikan
 * feedback kepada customer sebelum request dikirim.
 *
 * Backend tetap bertanggung jawab atas autentikasi,
 * validasi status pembayaran, batas waktu,
 * validasi file, dan penyimpanan bukti pembayaran.
 *
 * Upload ke Supabase Storage ditangani oleh backend,
 * bukan secara langsung oleh modul JavaScript ini.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {
    const $ = id => document.getElementById(id);

    const initialElement = $("initial-payment-data");

    if (!initialElement) return;

    /**
     * Informasi booking yang disediakan oleh PHP SSR.
     *
     * Data digunakan untuk menampilkan informasi
     * pembayaran, menghitung sisa waktu, dan
     * menentukan ketersediaan tindakan customer.
     *
     * Data frontend bukan sumber otorisasi transaksi.
     */

    const booking = JSON.parse(initialElement.textContent);

    const countdown = $("countdown");
    const status = $("payment-status");
    const sendBtn = $("send-btn");
    const cancelBtn = $("cancel-btn");

    const proof = $("proof");
    const upload = proof.closest("[data-upload]");
    const preview = upload.querySelector("img");
    const proofField = proof.closest("[data-field]");

    const modal = $("cancelModal");
    const reason = $("reason");
    const reasonField = reason.closest("[data-field]");
    const confirmCancel = $("confirm-cancel");

    const detailUrl = "/pages/order-detail.php?order=" + encodeURIComponent(booking.booking_code);

    /**
     * Payment countdown configuration.
     *
     * hasDeadline:
     * Menentukan apakah pembayaran memiliki deadline.
     *
     * initialSeconds:
     * Sisa waktu pembayaran yang diberikan backend.
     *
     * startedAt:
     * Referensi performance clock ketika halaman
     * diinisialisasi.
     *
     * Performance clock digunakan agar countdown
     * tidak bergantung pada perubahan jam perangkat.
     */

    const hasDeadline = booking.payment.seconds_left !== null;
    const initialSeconds = Number(booking.payment.seconds_left);
    const startedAt = performance.now();

    /**
     * Payment interaction state.
     *
     * timer        : Identifier interval countdown.
     * previewUrl   : Object URL preview gambar.
     * selectedFile : Bukti pembayaran yang valid.
     * busy         : Menandai request yang berlangsung.
     * finished     : Menandai proses yang telah selesai.
     *
     * Busy state mencegah tindakan pembayaran dan
     * pembatalan dilakukan secara bersamaan.
     */

    let timer = null;
    let previewUrl = null;
    let selectedFile = null;
    let busy = false;
    let finished = false;

    /**
     * Menghitung sisa waktu pembayaran.
     *
     * Waktu yang telah berlalu dihitung berdasarkan
     * selisih performance.now() dan startedAt.
     *
     * Nilai minimum countdown adalah nol.
     * Infinity digunakan apabila pembayaran
     * tidak memiliki deadline.
     *
     * @returns {number} Sisa waktu dalam detik.
     */

    function secondsLeft() {
        if (!hasDeadline) return Infinity;

        const elapsed = Math.floor(
            (performance.now() - startedAt) / 1000
        );

        return Math.max(0, initialSeconds - elapsed);
    }

    /**
     * Mengakhiri proses pada halaman pembayaran
     * dan mengarahkan customer ke order detail.
     *
     * Countdown dihentikan sebelum redirect.
     * location.replace() mengganti history entry
     * halaman pembayaran yang sedang aktif.
     *
     * @returns {void}
     */

    function goToDetail() {
        finished = true;
        clearInterval(timer);
        location.replace(detailUrl);
    }

    /**
     * Menyesuaikan ketersediaan tindakan customer.
     *
     * Input bukti pembayaran dan tombol pengiriman
     * dikontrol berdasarkan busy state, deadline,
     * status pembayaran, dan file yang dipilih.
     *
     * Tombol pembatalan dinonaktifkan ketika request
     * berlangsung atau deadline telah habis.
     *
     * @returns {void}
     */

    function updateButtons() {
        const expired = secondsLeft() <= 0;

        proof.disabled =
            busy || expired || !booking.is_payable;

        sendBtn.disabled =
            busy || expired ||
            !booking.is_payable || !selectedFile;

        cancelBtn.disabled = busy || expired;
        confirmCancel.disabled = busy || expired;
    }

    /* ---------- Countdown ---------- */

    /**
     * Memperbarui tampilan countdown pembayaran.
     *
     * Countdown ditampilkan dalam format MM:SS.
     *
     * Ketika sisa waktu mencapai 60 detik atau kurang,
     * warna countdown berubah menjadi merah.
     *
     * Animasi pulse digunakan selama countdown
     * mendekati deadline dan belum mencapai nol.
     *
     * Ketika deadline habis:
     * 1. Perbarui ketersediaan tombol.
     * 2. Tunggu request aktif apabila busy.
     * 3. Muat kembali halaman pembayaran.
     * 4. Hentikan interval countdown.
     *
     * Backend menentukan status pembayaran aktual
     * ketika halaman dimuat kembali.
     *
     * @returns {void}
     */

    function tick() {
        if (finished || !hasDeadline) return;

        const remaining = secondsLeft();
        const minutes = Math.floor(remaining / 60);
        const seconds = remaining % 60;

        countdown.textContent =
            String(minutes).padStart(2, "0") + ":" +
            String(seconds).padStart(2, "0");

        countdown.classList.toggle(
            "text-red-600",
            remaining <= 60
        );

        countdown.classList.toggle(
            "animate-pulse",
            remaining > 0 && remaining <= 60
        );

        if (remaining === 0) {
            updateButtons();

            if (!busy) {
                status.textContent = "Checking payment status...";

                // Server memeriksa status sebenarnya.
                location.replace(
                    "/pages/payment.php?order=" +
                    encodeURIComponent(booking.booking_code)
                );
                finished = true;
                clearInterval(timer);
            }
        }
    }

    /* ---------- Error messages ---------- */
    /**
     * Menampilkan atau membersihkan error pada field.
     *
     * Atribut data-invalid digunakan untuk
     * mengatur visual validation state.
     *
     * Pesan ditampilkan melalui elemen data-error.
     *
     * @param {HTMLElement} field Container field.
     * @param {string} message Pesan validasi.
     * @returns {void}
     */

    function setError(field, message) {
        field.toggleAttribute(
            "data-invalid",
            Boolean(message)
        );

        field.querySelector("[data-error]").textContent =
            message;
    }

    /* ---------- API requests ---------- */

    /**
     * Mengirim request POST ke booking API.
     *
     * Mendukung dua jenis payload:
     * - FormData untuk upload bukti pembayaran.
     * - JSON untuk pembatalan pesanan.
     *
     * Content-Type multipart tidak ditetapkan
     * secara manual agar browser dapat membentuk
     * multipart boundary secara otomatis.
     *
     * HTTP 401 mengarahkan customer ke login page.
     *
     * Error response menyertakan HTTP status dan
     * application error code untuk kebutuhan
     * penanganan error oleh caller.
     *
     * @param {string} path Nama endpoint booking.
     * @param {FormData|Object} body Payload request.
     * @param {boolean} [isJson=false]
     *        Menentukan penggunaan JSON payload.
     *
     * @returns {Promise<*>} Data dari response API.
     * @throws {Error} Jika request gagal.
     */

    async function post(path, body, isJson = false) {
        const options = {
            method: "POST",
            credentials: "same-origin",
            body
        };

        if (isJson) {
            options.headers = {
                "Content-Type": "application/json"
            };

            options.body = JSON.stringify(body);
        }

        const response = await fetch(
            `/api/bookings/${path}`,
            options
        );

        if (response.status === 401) {
            location.replace("/pages/login.php");
            throw new Error("Session expired.");
        }

        const result = await response.json();

        if (!response.ok || result.success !== true) {
            const error = new Error(
                result.message || "Request failed."
            );

            error.status = response.status;
            error.code = result.code;

            throw error;
        }

        return result.data;
    }

    /* ---------- Image preview ---------- */
    /**
     * Membersihkan preview bukti pembayaran.
     *
     * Object URL sebelumnya dilepaskan untuk
     * menghindari penggunaan resource yang tidak
     * diperlukan setelah gambar diganti.
     *
     * Preview disembunyikan dan selectedFile
     * dikembalikan menjadi null.
     *
     * @returns {void}
     */

    function clearPreview() {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            previewUrl = null;
        }

        preview.removeAttribute("src");
        preview.style.display = "none";

        upload.removeAttribute("data-has-image");

        selectedFile = null;
    }

    /**
     * Menangani pemilihan bukti pembayaran.
     *
     * VALIDATION:
     * - File harus tersedia.
     * - MIME type harus image/jpeg atau image/png.
     * - Ukuran file harus lebih dari nol.
     * - Ukuran file maksimal 2 MB.
     *
     * Object URL digunakan untuk menampilkan
     * preview lokal tanpa mengunggah file.
     *
     * File baru ditetapkan sebagai selectedFile
     * setelah gambar berhasil dimuat.
     *
     * Jika gambar gagal dimuat, preview dan
     * pilihan file dibersihkan.
     *
     * Validasi file tetap dilakukan kembali
     * oleh backend ketika upload berlangsung.
     */

    proof.addEventListener("change", () => {
        clearPreview();
        setError(proofField, "");

        const file = proof.files[0];

        if (!file) {
            updateButtons();
            return;
        }

        if (!["image/jpeg", "image/png"].includes(file.type)) {
            setError(proofField, "Only JPG and PNG are accepted.");
            proof.value = "";
            updateButtons();
            return;
        }

        if (file.size < 1 || file.size > 2 * 1024 * 1024) {
            setError(proofField, "Maximum image size is 2 MB.");
            proof.value = "";
            updateButtons();
            return;
        }

        previewUrl = URL.createObjectURL(file);

        preview.onload = () => {
            selectedFile = file;

            preview.classList.remove("hidden");
            preview.style.display = "block";
            preview.style.width = "100%";
            preview.style.height = "100%";
            preview.style.objectFit = "contain";

            upload.setAttribute("data-has-image", "");

            updateButtons();
        };

        preview.onerror = () => {
            clearPreview();
            proof.value = "";

            setError(proofField, "Invalid image.");
            updateButtons();
        };

        preview.src = previewUrl;
        updateButtons();
    });

    /* ---------- Payment upload ---------- */

    /**
     * Mengirim bukti pembayaran customer.
     *
     * PAYMENT SUBMISSION FLOW:
     * 1. Periksa busy state.
     * 2. Periksa selectedFile.
     * 3. Periksa status dan deadline pembayaran.
     * 4. Nonaktifkan tindakan selama request.
     * 5. Bentuk multipart FormData.
     * 6. Kirim booking_code dan payment_proof.
     * 7. Hentikan countdown jika upload berhasil.
     * 8. Redirect customer ke receipt page.
     *
     * HTTP 409 menyebabkan halaman dimuat ulang
     * untuk memperoleh status pembayaran terbaru.
     *
     * Jika request gagal, pesan error ditampilkan
     * pada field bukti pembayaran.
     *
     * Pengiriman bukti pembayaran tidak berarti
     * pembayaran telah diverifikasi oleh admin.
     */

    sendBtn.addEventListener("click", async () => {
        if (
            busy ||
            !selectedFile ||
            !booking.is_payable ||
            secondsLeft() <= 0
        ) return;

        busy = true;
        updateButtons();

        sendBtn.textContent = "Sending...";
        setError(proofField, "");

        try {
            const data = new FormData();

            data.append("booking_code", booking.booking_code);
            data.append("payment_proof", selectedFile);

            await post("payment-proof.php", data);

            finished = true;
            clearInterval(timer);

            window.location.replace("/pages/receipt.php?order=" + encodeURIComponent(booking.booking_code));

        } catch (error) {
            setError(proofField, error.message);

            if (error.status === 409) {
                location.reload();
                return;
            }

        } finally {
            busy = false;
            sendBtn.textContent = "Send payment";

            updateButtons();
            tick();
        }
    });

    /* ---------- Cancel order modal ---------- */

    let lastFocus = null;

    /**
     * Mengatur visibilitas modal pembatalan.
     *
     * Data attribute dan aria-hidden disinkronkan
     * dengan kondisi modal.
     *
     * Scroll halaman dikunci ketika modal terbuka.
     * Fokus dipindahkan ke input alasan pembatalan
     * dan dikembalikan ketika modal ditutup.
     *
     * @param {boolean} open Status visibilitas modal.
     * @returns {void}
     */

    function setModal(open) {
        modal.toggleAttribute("data-open", open);
        modal.setAttribute("aria-hidden", String(!open));

        document.body.classList.toggle("overflow-hidden", open);

        if (open) {
            lastFocus = document.activeElement;
            reason.focus();
        } else {
            lastFocus?.focus();
        }
    }

    cancelBtn.addEventListener("click", () => {
        if (busy || secondsLeft() <= 0) return;

        setError(reasonField, "");
        setModal(true);
    });

    modal.addEventListener("click", event => {
        if (
            event.target === modal ||
            event.target.closest("[data-close]")
        ) {
            if (!busy) setModal(false);
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !busy) {
            setModal(false);
        }
    });

    modal.querySelectorAll("[data-reason]").forEach(chip => {
        chip.addEventListener("click", () => {
            reason.value = chip.dataset.reason;
            setError(reasonField, "");
            reason.focus();
        });
    });

    reason.addEventListener("input", () => {
        if (reason.value.trim().length >= 5) {
            setError(reasonField, "");
        }
    });

    /**
     * Mengirim permintaan pembatalan booking.
     *
     * CANCELLATION FLOW:
     * 1. Periksa busy state dan deadline pembayaran.
     * 2. Ambil alasan pembatalan.
     * 3. Validasi panjang alasan 5–200 karakter.
     * 4. Aktifkan busy state.
     * 5. Kirim booking_code dan reason ke backend.
     * 6. Tutup modal jika pembatalan berhasil.
     * 7. Redirect ke halaman order detail.
     *
     * HTTP 409 menyebabkan halaman dimuat ulang
     * untuk menyinkronkan status booking terbaru.
     *
     * Backend menentukan apakah booking masih
     * memenuhi syarat untuk dibatalkan.
     */

    confirmCancel.addEventListener("click", async () => {
        if (busy || secondsLeft() <= 0) return;

        const text = reason.value.trim();

        if (text.length < 5 || text.length > 200) {
            setError(
                reasonField,
                "Please enter a reason (5–200 characters)."
            );

            return;
        }

        busy = true;
        updateButtons();

        confirmCancel.textContent = "Cancelling...";

        try {
            await post(
                "cancel.php",
                {
                    booking_code: booking.booking_code,
                    reason: text
                },
                true
            );

            setModal(false);
            goToDetail();

        } catch (error) {
            setError(reasonField, error.message);

            if (error.status === 409) {
                location.reload();
                return;
            }

        } finally {
            busy = false;
            confirmCancel.textContent = "Cancel order";

            updateButtons();
            tick();
        }
    });

    /* ---------- Initialization ---------- */
    /**
     * Inisialisasi payment interaction state.
     *
     * Countdown dijalankan setiap satu detik
     * apabila pembayaran memiliki deadline.
     *
     * Visibility change digunakan untuk memperbarui
     * countdown ketika customer kembali ke tab.
     *
     * Halaman dimuat ulang apabila dipulihkan dari
     * back-forward cache agar status pembayaran
     * tidak menggunakan data yang sudah kedaluwarsa.
     */
    updateButtons();

    if (hasDeadline) {
        timer = setInterval(tick, 1000);
        tick();
    }

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) tick();
    });

    window.addEventListener("pageshow", event => {
        if (event.persisted) location.reload();
    });
})();
