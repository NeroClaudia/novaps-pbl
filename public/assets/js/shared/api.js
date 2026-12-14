/**
 * @file api.js
 * @description Shared API Request Handler
 *
 * Modul bersama untuk melakukan request GET ke backend PHP
 * menggunakan Fetch API.
 *
 * Menyediakan mekanisme pengambilan data yang konsisten
 * sehingga halaman yang menggunakan modul ini tidak perlu
 * mengulang proses validasi response API.
 *
 * FEATURES:
 * - Konfigurasi base URL melalui atribut data-api-base.
 * - Normalisasi URL endpoint.
 * - Pengiriman session cookie pada same-origin request.
 * - Pencegahan penggunaan response dari cache.
 * - Request timeout selama 15 detik.
 * - Validasi HTTP status dan JSON response.
 * - Penanganan error dari backend.
 *
 * PUBLIC API:
 * - NovaPS.api.get(path)
 *
 * RESPONSE FORMAT:
 * {
 *     success: boolean,
 *     data: mixed,
 *     message: string (optional)
 * }
 *
 * Catatan:
 * Modul ini hanya menyediakan request GET.
 * Request POST dan operasi lainnya masih ditangani
 * oleh masing-masing feature script.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {

    // ==========================================
    // 1. CONFIGURATION
    // ==========================================

    // Inisialisasi namespace global NovaPS tanpa
    // menimpa modul lain yang sudah terdaftar.
    window.NovaPS = window.NovaPS || {};

    // Base URL dapat dikonfigurasi melalui atribut
    // data-api-base pada script tag.
    //
    // Jika atribut tidak tersedia, gunakan /api.
    // Trailing slash dihapus untuk mencegah URL
    // endpoint memiliki separator ganda.
    const baseUrl = (
        document.currentScript.dataset.apiBase || "/api"
    ).replace(/\/+$/, "");


    // ==========================================
    // 2. PUBLIC API
    // ==========================================

    NovaPS.api = {

        /**
         * Mengambil data dari endpoint backend menggunakan GET.
         *
         * Request menggunakan session cookie dari origin
         * yang sama untuk mempertahankan autentikasi.
         *
         * Response dianggap berhasil apabila HTTP status
         * berhasil dan properti success bernilai true.
         *
         * @param {string} path Path relatif endpoint API.
         * @returns {Promise<*>} Data dari response API.
         * @throws {Error} Jika response bukan JSON atau
         *                 backend mengembalikan kegagalan.
         *
         * @example
         * const profile = await NovaPS.api.get("me/profile.php");
         */
        async get(path) {

            // Gabungkan base URL dan path endpoint.
            // Leading slash pada path dihapus agar
            // URL tidak memiliki separator ganda.
            const response = await fetch(
                `${baseUrl}/${path.replace(/^\/+/, "")}`,
                {
                    // Sertakan session cookie untuk
                    // request menuju origin yang sama.
                    credentials: "same-origin",

                    // Hindari penggunaan response lama
                    // dari browser cache.
                    cache: "no-store",

                    // Batalkan request jika melebihi
                    // batas waktu 15 detik.
                    signal: AbortSignal.timeout(15000),
                }
            );

            // Periksa Content-Type sebelum parsing JSON.
            // Backend dapat mengembalikan HTML apabila
            // endpoint salah atau terjadi server error.
            const contentType = response.headers.get("content-type") || "";

            if (!contentType.includes("application/json")) {
                throw new Error("Respons server bukan JSON. Periksa alamat API.");
            }

            // Konversi response JSON menjadi object JavaScript.
            const result = await response.json();

            // Validasi HTTP status dan indikator keberhasilan
            // yang dikembalikan oleh backend PHP.
            if (!response.ok || result.success !== true) {
                throw new Error(result.message || "Data gagal dimuat.");
            }

            // Kembalikan payload data agar caller tidak perlu
            // mengakses response wrapper secara manual.
            return result.data;
        },
    };
})();
