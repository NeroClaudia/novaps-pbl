/**
 * @file session.js
 * @description NovaPS - Customer Session Management
 *
 * Modul bersama untuk mengelola status autentikasi
 * dan informasi profil customer pada frontend.
 *
 * PHP Session is the source of authentication.
 * Customer profile is stored in memory only.
 *
 * Session PHP pada backend merupakan sumber utama
 * status autentikasi customer. Frontend hanya menyimpan
 * representasi status session dan profil dalam memory.
 *
 * Informasi profil tidak disimpan oleh modul ini
 * ke localStorage maupun sessionStorage.
 *
 * FEATURES:
 * - Verifikasi session melalui endpoint profil customer.
 * - Pengelolaan authentication state.
 * - Pencegahan request verifikasi yang berjalan bersamaan.
 * - Sinkronisasi tampilan berdasarkan status autentikasi.
 * - Dispatch custom event ketika authentication state berubah.
 * - Logout melalui backend PHP.
 * - Pengelolaan profil customer dalam memory.
 * - Redirect guest dari halaman yang membutuhkan login.
 * - Penanganan kegagalan verifikasi session.
 *
 * PUBLIC API:
 * - NovaPS.isLoggedIn()
 * - NovaPS.getAuthStatus()
 * - NovaPS.getCurrentUser()
 * - NovaPS.refreshSession()
 * - NovaPS.logout()
 * - NovaPS.profile.get()
 * - NovaPS.profile.set(patch)
 * - NovaPS.authReady
 *
 * CUSTOM EVENTS:
 * - novaps:authchange
 *
 * BACKEND ENDPOINTS:
 * - GET  /api/me/profile.php
 * - POST /api/auth/logout.php
 *
 * Catatan:
 * Pemeriksaan autentikasi pada frontend digunakan
 * untuk kebutuhan UI dan navigasi.
 *
 * Validasi session dan otorisasi tetap harus dilakukan
 * oleh backend PHP pada setiap endpoint yang dilindungi.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {
    "use strict";


    // ==========================================
    // 1. CONFIGURATION AND AUTHENTICATION STATE
    // ==========================================

    // Base URL endpoint backend PHP.
    const API_BASE = "/api";

    // Menyimpan status autentikasi customer
    // berdasarkan hasil verifikasi dari backend.
    let authenticated = false;

    // Menyimpan profil customer dalam memory.
    // Bernilai null ketika customer belum terautentikasi.
    let currentUser = null;

    /**
     * Status autentikasi frontend.
     *
     * checking      : Verifikasi awal belum selesai.
     * authenticated : Session customer berhasil diverifikasi.
     * guest         : Customer dianggap belum login.
     * error         : Terjadi kegagalan verifikasi session.
     */
    let authStatus = "checking";

    // Menyimpan Promise verifikasi yang sedang berjalan
    // agar beberapa pemanggilan verifySession() tidak
    // menghasilkan request yang berjalan bersamaan.
    let pendingCheck = null;

    // URL tujuan login dapat diberikan melalui atribut
    // data-require-login pada script tag.
    const loginUrl =
        document.currentScript?.dataset.requireLogin || null;

    // Halaman dianggap membutuhkan autentikasi apabila
    // URL redirect login telah dikonfigurasi.
    const protectedPage = Boolean(loginUrl);


    // ==========================================
    // 2. AUTHENTICATION STATE HELPERS
    // ==========================================

    /**
     * Menyinkronkan tampilan halaman dengan status autentikasi.
     *
     * Class logged-in pada elemen HTML dapat digunakan
     * oleh CSS untuk menampilkan atau menyembunyikan
     * elemen khusus customer yang sudah login.
     *
     * Custom event novaps:authchange memungkinkan
     * modul lain merespons perubahan authentication state.
     *
     * @returns {void}
     */
    function updateAuthUI() {
        document.documentElement.classList.toggle(
            "logged-in",
            authenticated
        );

        // Publikasikan authentication state terbaru
        // kepada modul lain yang mendengarkan event ini.
        document.dispatchEvent(
            new CustomEvent("novaps:authchange", {
                detail: {
                    authenticated,
                    status: authStatus,
                    user: currentUser
                }
            })
        );
    }

    /**
     * Menghapus informasi autentikasi customer dari memory.
     *
     * Fungsi ini tidak menghapus session PHP pada server.
     * Perubahan authStatus dan pembaruan UI dilakukan
     * oleh fungsi yang memanggil helper ini.
     *
     * @returns {void}
     */
    function clearCustomerState() {
        authenticated = false;
        currentUser = null;
    }

    /**
     * Menerapkan profil customer yang berhasil diverifikasi.
     *
     * Profil berasal dari response endpoint backend
     * dan digunakan sebagai representasi customer
     * pada sisi frontend.
     *
     * @param {Object} profile Data profil customer.
     * @returns {void}
     */
    function applyAuthenticatedProfile(profile) {
        authenticated = true;
        authStatus = "authenticated";

        currentUser = {
            ...profile,

            // Identitas role pada state frontend.
            // Otorisasi sebenarnya tetap ditangani backend.
            role: "customer"
        };

        updateAuthUI();
    }


    // ==========================================
    // 3. SESSION VERIFICATION
    // ==========================================

    /**
     * Memverifikasi session customer melalui backend PHP.
     *
     * Jika terdapat verifikasi yang masih berjalan,
     * pemanggilan berikutnya menggunakan proses tersebut
     * tanpa membuat request baru.
     *
     * HTTP 401, 403, dan 404 diperlakukan sebagai
     * kondisi guest oleh modul ini.
     *
     * Kegagalan jaringan, HTTP error lainnya, atau
     * response profil yang tidak valid menghasilkan
     * authentication state error.
     *
     * @returns {Promise<boolean>} True jika session valid,
     *                             false jika tidak valid
     *                             atau verifikasi gagal.
     */
    async function verifySession() {

        // Gunakan proses verifikasi yang sedang berjalan
        // untuk menghindari request API secara bersamaan.
        if (pendingCheck) {
            return pendingCheck;
        }

        pendingCheck = (async () => {
            try {

                // Backend menentukan validitas session
                // berdasarkan session cookie customer.
                const response = await fetch(
                    `${API_BASE}/me/profile.php`,
                    {
                        method: "GET",
                        credentials: "same-origin",
                        cache: "no-store"
                    }
                );

                // Status berikut diperlakukan sebagai
                // customer yang belum terautentikasi.
                if (
                    response.status === 401 ||
                    response.status === 403 ||
                    response.status === 404
                ) {
                    clearCustomerState();
                    authStatus = "guest";
                    updateAuthUI();

                    return false;
                }

                // HTTP error lainnya dianggap sebagai
                // kegagalan proses verifikasi session.
                if (!response.ok) {
                    throw new Error(
                        `Session check failed: HTTP ${response.status}`
                    );
                }

                const result = await response.json();

                // Normalisasi user ID menjadi number
                // sebelum melakukan validasi profil.
                const userId = Number(
                    result.data?.user_id
                );

                // Pastikan backend mengembalikan response
                // berhasil dan user ID berupa integer positif.
                if (
                    result.success !== true ||
                    !result.data ||
                    !Number.isInteger(userId) ||
                    userId < 1
                ) {
                    throw new Error(
                        "Respons profil customer tidak valid."
                    );
                }

                // Session valid, simpan profil ke memory
                // dan perbarui authentication state.
                applyAuthenticatedProfile(result.data);

                return true;

            } catch (error) {

                // Jangan mempertahankan state autentikasi
                // lama ketika verifikasi mengalami kegagalan.
                clearCustomerState();
                authStatus = "error";

                console.error(
                    "Gagal memverifikasi session:",
                    error
                );

                updateAuthUI();

                return false;

            } finally {

                // Bersihkan referensi Promise agar
                // verifikasi berikutnya dapat dijalankan.
                pendingCheck = null;
            }
        })();

        return pendingCheck;
    }


    // ==========================================
    // 4. PUBLIC AUTHENTICATION API
    // ==========================================

    // Gunakan namespace NovaPS yang sudah tersedia
    // agar modul bersama lainnya tetap dipertahankan.
    const NovaPS = window.NovaPS || {};

    /**
     * Mendapatkan status login customer dari memory.
     *
     * Fungsi ini tidak melakukan request ke backend.
     *
     * @returns {boolean} Status autentikasi customer.
     */
    NovaPS.isLoggedIn = () => authenticated;

    /**
     * Mendapatkan status verifikasi autentikasi.
     *
     * @returns {string} checking, authenticated,
     *                   guest, atau error.
     */
    NovaPS.getAuthStatus = () => authStatus;

    /**
     * Mendapatkan referensi profil customer saat ini.
     *
     * @returns {Object|null} Profil customer atau null.
     */
    NovaPS.getCurrentUser = () => currentUser;

    /**
     * Memverifikasi ulang session melalui backend.
     *
     * @returns {Promise<boolean>} Hasil verifikasi session.
     */
    NovaPS.refreshSession = verifySession;


    // ==========================================
    // 5. LOGOUT HANDLER
    // ==========================================

    /**
     * Mengakhiri session customer melalui backend PHP.
     *
     * Authentication state pada frontend dibersihkan
     * setelah backend mengonfirmasi logout berhasil.
     *
     * @returns {Promise<boolean>} True jika logout berhasil.
     * @throws {Error} Jika request atau response logout gagal.
     */
    NovaPS.logout = async () => {

        // Logout dilakukan melalui POST agar backend
        // dapat mengakhiri session customer.
        const response = await fetch(
            `${API_BASE}/auth/logout.php`,
            {
                method: "POST",
                credentials: "same-origin",
                cache: "no-store"
            }
        );

        // Validasi HTTP status sebelum membaca response.
        if (!response.ok) {
            throw new Error(
                `Logout gagal: HTTP ${response.status}`
            );
        }

        const result = await response.json();

        // Pastikan backend mengonfirmasi keberhasilan logout.
        if (result.success !== true) {
            throw new Error(
                result.message || "Logout gagal."
            );
        }

        // Selesaikan verifikasi yang mungkin masih berjalan.
        if (pendingCheck) {
            await pendingCheck;
        }

        // Bersihkan profil dan ubah status menjadi guest
        // setelah proses logout berhasil.
        clearCustomerState();
        authStatus = "guest";
        updateAuthUI();

        return true;
    };


    // ==========================================
    // 6. CUSTOMER PROFILE HELPERS
    // ==========================================

    NovaPS.profile = {

        /**
         * Mengambil informasi profil customer untuk
         * kebutuhan tampilan dan pengisian form.
         *
         * Nama properti disesuaikan dengan format
         * yang digunakan oleh frontend.
         *
         * @returns {Object} Informasi profil customer,
         *                   atau object kosong jika
         *                   profil belum tersedia.
         */
        get() {
            if (!currentUser) {
                return {};
            }

            return {
                fullname: currentUser.full_name || "",
                phone: currentUser.phone || "",
                email: currentUser.email || "",
                address: currentUser.address || ""
            };
        },

        /**
         * Memperbarui sebagian informasi profil
         * customer yang tersimpan dalam memory.
         *
         * Hanya field yang terdaftar dalam mapping
         * dan tersedia pada patch yang akan diperbarui.
         *
         * Fungsi ini tidak melakukan request API
         * maupun perubahan data pada database.
         *
         * @param {Object} patch Field profil yang diperbarui.
         * @returns {void}
         */
        set(patch) {

            // Profil hanya dapat diperbarui ketika
            // customer memiliki authentication state aktif.
            if (!authenticated || !currentUser) {
                return;
            }

            // Mapping nama field frontend menuju
            // nama properti profil dari backend.
            const fields = {
                fullname: "full_name",
                phone: "phone",
                email: "email",
                address: "address"
            };

            // Perbarui hanya field yang secara eksplisit
            // diberikan melalui object patch.
            Object.entries(fields).forEach(
                ([localKey, backendKey]) => {
                    if (
                        Object.prototype.hasOwnProperty.call(
                            patch,
                            localKey
                        )
                    ) {
                        currentUser[backendKey] =
                            patch[localKey];
                    }
                }
            );
        }
    };

    // Publikasikan namespace NovaPS agar public API
    // dapat digunakan oleh feature script lainnya.
    window.NovaPS = NovaPS;


    // ==========================================
    // 7. PROTECTED PAGE INITIALIZATION
    // ==========================================

    // Prevent protected pages from appearing
    // before session verification.
    //
    // Sembunyikan halaman yang membutuhkan login
    // sampai proses verifikasi session selesai.
    // Mekanisme ini mencegah tampilan halaman muncul
    // sesaat sebelum customer diarahkan ke login.
    if (protectedPage) {
        document.documentElement.style.visibility =
            "hidden";
    }

    /**
     * Promise yang merepresentasikan penyelesaian
     * verifikasi session saat modul diinisialisasi.
     *
     * Feature script dapat menunggu NovaPS.authReady
     * sebelum menggunakan authentication state.
     *
     * Pada protected page:
     * - Guest diarahkan ke halaman login.
     * - Error menampilkan pesan kegagalan verifikasi.
     * - Customer terautentikasi dapat melihat halaman.
     *
     * @type {Promise<boolean>}
     */
    NovaPS.authReady = verifySession().then(
        isAuthenticated => {
            if (protectedPage) {

                // Redirect guest menuju halaman login
                // tanpa menambahkan halaman saat ini
                // ke browser history.
                if (authStatus === "guest") {
                    window.location.replace(loginUrl);

                    return false;
                }

                // Kegagalan verifikasi tidak langsung
                // dianggap sebagai kondisi guest.
                // Tampilkan informasi agar customer
                // dapat memeriksa koneksi dan mencoba lagi.
                if (authStatus === "error") {
                    const message =
                        document.createElement("p");

                    message.textContent =
                        "Tidak dapat memverifikasi sesi. " +
                        "Periksa koneksi lalu muat ulang halaman.";

                    message.style.padding = "24px";

                    // Ganti isi halaman dengan pesan error
                    // apabila elemen body sudah tersedia.
                    document.body?.replaceChildren(message);

                    document.documentElement.style.visibility =
                        "visible";

                    return false;
                }

                // Tampilkan halaman setelah session
                // customer berhasil diverifikasi.
                if (isAuthenticated) {
                    document.documentElement.style.visibility =
                        "visible";
                }
            }

            return isAuthenticated;
        }
    );
})();
