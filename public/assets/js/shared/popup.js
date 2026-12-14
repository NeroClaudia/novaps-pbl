/**
 * @file popup.js
 * @description Shared Popup and Notification Handler
 *
 * Modul bersama untuk menampilkan notifikasi dan dialog
 * konfirmasi menggunakan library SweetAlert2.
 *
 * Menyediakan abstraction layer agar feature script
 * tidak perlu mengulang konfigurasi SweetAlert2.
 *
 * FEATURES:
 * - Success notification.
 * - Error notification.
 * - Warning notification.
 * - Information notification.
 * - Confirmation dialog.
 * - Danger confirmation untuk tindakan berisiko.
 * - Penyesuaian styling halaman admin dan customer.
 * - Pencegahan popup yang tampil secara bersamaan.
 * - Penggabungan konfigurasi default dan custom.
 *
 * DEPENDENCIES:
 * - SweetAlert2 (window.Swal).
 * - Custom CSS class novaps-swal-*.
 *
 * PUBLIC API:
 * - Popup.success(message, title)
 * - Popup.error(message, title)
 * - Popup.warning(message, title)
 * - Popup.info(message, title)
 * - Popup.confirm(message, options)
 *
 * Catatan:
 * Modul ini hanya menangani interaksi dan tampilan popup.
 * Validasi serta eksekusi tindakan tetap menjadi
 * tanggung jawab feature script dan backend PHP.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(function () {
    "use strict";


    // ==========================================
    // 1. CONFIGURATION AND POPUP STATE
    // ==========================================

    // Identifikasi halaman admin berdasarkan URL.
    const isAdmin = window.location.pathname.startsWith("/admin/");

    // Gunakan styling tombol sesuai konteks halaman.
    const primaryClass = isAdmin ? "novaps-swal-admin" : "novaps-swal-customer";

    // Menandai apakah terdapat popup yang sedang aktif
    // melalui modul ini.
    let active = false;


    // ==========================================
    // 2. DEFAULT POPUP CONFIGURATION
    // ==========================================

    /**
     * Konfigurasi dasar yang digunakan oleh seluruh popup.
     *
     * Styling tombol bawaan SweetAlert2 dinonaktifkan
     * agar tampilan mengikuti desain NovaPS.
     */
    const baseOption = {
        theme: "light",
        target: "body",
        buttonsStyling: false,

        // Cegah popup tertutup ketika pengguna
        // menekan area di luar dialog.
        allowOutsideClick: false,

        // Izinkan pengguna menutup popup melalui Escape.
        allowEscapeKey: true,

        // Pengaturan event keyboard agar interaksi
        // popup tidak mengganggu elemen halaman lainnya.
        stopKeydownPropagation: true,
        keydownListenerCapture: true,

        // Pertahankan pengaturan tinggi halaman.
        heightAuto: false,

        // Balik urutan tombol bawaan SweetAlert2.
        reverseButtons: true,

        confirmButtonText: "OK",

        // Mapping elemen SweetAlert2 menuju
        // custom CSS class milik NovaPS.
        customClass: {
            container: "novaps-swal-container",
            popup: "novaps-swal-popup",
            title: "novaps-swal-title",
            htmlContainer: "novaps-swal-content",
            icon: "novaps-swal-icon",
            actions: "novaps-swal-actions",
            confirmButton: `novaps-swal-button ${primaryClass}`,
            cancelButton: "novaps-swal-button novaps-swal-cancel"
        }
    };


    // ==========================================
    // 3. CORE POPUP HANDLER
    // ==========================================

    /**
     * Menampilkan popup menggunakan SweetAlert2.
     *
     * Konfigurasi tambahan dari caller digabungkan
     * dengan konfigurasi dasar modul.
     *
     * Jika popup lain dari modul ini masih aktif,
     * permintaan baru tidak akan ditampilkan.
     *
     * Jika SweetAlert2 belum tersedia, fungsi
     * mengembalikan hasil dismissed sebagai fallback.
     *
     * @param {Object} options Konfigurasi tambahan popup.
     * @returns {Promise<Object>} Hasil interaksi popup.
     */
    async function show(options) {

        // Cegah popup baru tampil ketika popup
        // sebelumnya masih aktif.
        if (active) {
            return {
                isConfirmed: false,
                isDismissed: true
            };
        }

        // Pastikan dependency SweetAlert2 sudah dimuat.
        if (!window.Swal) {
            console.error("SweetAlert2 belum dimuat");

            return {
                isConfirmed: false,
                isDismissed: true
            };
        }

        active = true;

        try {

            // Konfigurasi caller dapat menggantikan
            // konfigurasi default pada properti terkait.
            return await window.Swal.fire({
                ...baseOption,
                ...options,

                // Gabungkan customClass secara terpisah
                // agar class default yang tidak diubah
                // tetap dipertahankan.
                customClass: {
                    ...baseOption.customClass,
                    ...(options.customClass || {})
                }
            });

        } finally {

            // Reset status popup setelah dialog selesai,
            // termasuk ketika SweetAlert2 mengalami error.
            active = false;
        }
    }


    // ==========================================
    // 4. NOTIFICATION HELPERS
    // ==========================================

    /**
     * Menampilkan notifikasi keberhasilan.
     *
     * Digunakan untuk memberikan feedback setelah
     * suatu tindakan berhasil dilakukan.
     *
     * @param {string} message Isi notifikasi.
     * @param {string} [title="Success"] Judul notifikasi.
     * @returns {Promise<Object>} Hasil interaksi popup.
     */
    function success(message, title = "Success") {
        return show({
            icon: "success",
            iconColor: "#16a34a",
            titleText: title,
            text: String(message ?? "")
        });
    }

    /**
     * Menampilkan notifikasi kegagalan.
     *
     * Digunakan ketika request, validasi, atau
     * suatu proses mengalami kegagalan.
     *
     * @param {string} message Isi pesan error.
     * @param {string} [title="Something Went Wrong"] Judul.
     * @returns {Promise<Object>} Hasil interaksi popup.
     */
    function error(message, title = "Something Went Wrong") {
        return show({
            icon: "error",
            iconColor: "#dc2626",
            titleText: title,
            text: String(message ?? "")
        });
    }

    /**
     * Menampilkan notifikasi peringatan.
     *
     * Digunakan untuk menyampaikan kondisi yang
     * membutuhkan perhatian pengguna.
     *
     * @param {string} message Isi peringatan.
     * @param {string} [title="Warning"] Judul peringatan.
     * @returns {Promise<Object>} Hasil interaksi popup.
     */
    function warning(message, title = "Warning") {
        return show({
            icon: "warning",
            iconColor: "#d97706",
            titleText: title,
            text: String(message ?? "")
        });
    }

    /**
     * Menampilkan informasi kepada pengguna.
     *
     * @param {string} message Isi informasi.
     * @param {string} [title="Information"] Judul informasi.
     * @returns {Promise<Object>} Hasil interaksi popup.
     */
    function info(message, title = "Information") {
        return show({
            icon: "info",
            iconColor: "#0891b2",
            titleText: title,
            text: String(message ?? "")
        });
    }


    // ==========================================
    // 5. CONFIRMATION DIALOG
    // ==========================================

    /**
     * Menampilkan dialog konfirmasi sebelum
     * pengguna melanjutkan suatu tindakan.
     *
     * Mendukung mode danger untuk memberikan
     * penekanan visual pada tindakan berisiko,
     * seperti pembatalan atau penghapusan.
     *
     * @param {string} message Isi pesan konfirmasi.
     * @param {Object} [options={}] Konfigurasi dialog.
     * @param {boolean} [options.danger=false] Mode danger.
     * @param {string} [options.title="Confirmation"] Judul.
     * @param {string} [options.confirmText="Confirm"] Label konfirmasi.
     * @param {string} [options.cancelText="Cancel"] Label pembatalan.
     * @returns {Promise<boolean>} True jika pengguna
     *                             mengonfirmasi tindakan.
     *
     * @example
     * const confirmed = await Popup.confirm(
     *     "Are you sure you want to cancel this order?",
     *     {
     *         title: "Cancel Order",
     *         danger: true,
     *         confirmText: "Cancel Order"
     *     }
     * );
     */
    async function confirm(message, options = {}) {

        // Mode danger hanya aktif apabila
        // properti danger secara eksplisit bernilai true.
        const danger = options.danger === true;

        const result = await show({
            icon: "warning",

            // Gunakan warna merah untuk tindakan berisiko
            // dan warna amber untuk konfirmasi biasa.
            iconColor: danger ? "#dc2626" : "#d97706",

            titleText: options.title || "Confirmation",
            text: String(message ?? ""),

            // Tampilkan pilihan konfirmasi dan pembatalan.
            showCancelButton: true,
            confirmButtonText: options.confirmText || "Confirm",
            cancelButtonText: options.cancelText || "Cancel",

            // Fokus awal diarahkan ke tombol cancel
            // untuk mengurangi konfirmasi tidak disengaja.
            focusConfirm: false,
            focusCancel: true,

            // Sesuaikan styling tombol konfirmasi
            // berdasarkan tingkat risiko tindakan.
            customClass: {
                confirmButton: "novaps-swal-button " + (danger ? "novaps-swal-danger" : primaryClass)
            }
        });

        // Sederhanakan hasil SweetAlert2 menjadi boolean
        // agar mudah digunakan oleh feature script.
        return result.isConfirmed === true;
    }


    // ==========================================
    // 6. PUBLIC POPUP API
    // ==========================================

    // Publikasikan helper melalui object global Popup.
    //
    // Object.freeze() mencegah penambahan, penghapusan,
    // atau penggantian properti pada object API ini.
    window.Popup = Object.freeze({
        success,
        error,
        warning,
        info,
        confirm
    });
})();
