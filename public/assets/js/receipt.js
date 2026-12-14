
/**
 * @file receipt.js
 * @description Customer Receipt Download Handler
 *
 * Menangani proses download receipt dalam format PNG
 * menggunakan library html2canvas.
 *
 * FEATURES:
 * - Capture elemen receipt tanpa tombol navigasi.
 * - Download gambar dengan resolusi tinggi.
 * - Penamaan file berdasarkan booking code.
 * - Loading state selama proses capture.
 * - Pencegahan download ganda.
 * - Error handling ketika proses download gagal.
 *
 * DEPENDENCIES:
 * - html2canvas v1.4.1 (MIT License)
 *   /assets/vendor/html2canvas/html2canvas.min.js
 *
 * Catatan:
 * Library disimpan secara lokal untuk mengurangi
 * ketergantungan terhadap layanan CDN eksternal.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(function () {
    "use strict";

    // ==========================================
    // 1. DOM REFERENCES
    // ==========================================

    const receiptElement = document.getElementById(
        "receipt-content"
    );

    const downloadButton = document.getElementById(
        "download-receipt"
    );

    const statusElement = document.getElementById(
        "receipt-download-status"
    );

    // Hentikan inisialisasi jika elemen utama tidak tersedia.
    if (!receiptElement || !downloadButton) {
        return;
    }

    // Booking code digunakan sebagai nama file receipt.
    const bookingCode = receiptElement.dataset.bookingCode;

    // Simpan label awal tombol untuk dikembalikan
    // setelah proses download selesai.
    const originalButtonText = downloadButton.textContent.trim();

    // Mencegah beberapa proses download berjalan bersamaan.
    let isDownloading = false;


    // ==========================================
    // 2. UI HELPERS
    // ==========================================

    /**
     * Menampilkan informasi proses download.
     *
     * @param {string} message Pesan untuk customer.
     */
    function setStatus(message) {
        if (statusElement) {
            statusElement.textContent = message;
        }
    }

    /**
     * Mengatur kondisi tombol selama proses download.
     *
     * @param {boolean} loading Status proses download.
     */
    function setLoading(loading) {
        isDownloading = loading;

        downloadButton.disabled = loading;

        downloadButton.textContent = loading
            ? "Preparing Receipt..."
            : originalButtonText;

        downloadButton.setAttribute(
            "aria-busy",
            String(loading)
        );
    }


    // ==========================================
    // 3. IMAGE GENERATION
    // ==========================================

    /**
     * Mengubah canvas menjadi Blob PNG.
     *
     * Blob digunakan sebagai alternatif data URL
     * agar tidak perlu membuat string Base64 berukuran besar.
     *
     * @param {HTMLCanvasElement} canvas
     * @returns {Promise<Blob>}
     */
    function canvasToBlob(canvas) {
        return new Promise((resolve, reject) => {
            canvas.toBlob((blob) => {
                if (!blob) {
                    reject(
                        new Error("Unable to generate receipt image.")
                    );

                    return;
                }

                resolve(blob);
            }, "image/png");
        });
    }

    /**
     * Memulai download file PNG melalui browser.
     *
     * @param {Blob} blob File gambar receipt.
     * @param {string} filename Nama file hasil download.
     */
    function downloadImage(blob, filename) {
        const objectUrl = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = objectUrl;
        link.download = filename;

        document.body.appendChild(link);

        try {
            link.click();
        } finally {
            link.remove();

            // Berikan waktu kepada browser untuk memproses
            // download sebelum object URL dibersihkan.
            setTimeout(() => {
                URL.revokeObjectURL(objectUrl);
            }, 1000);
        }
    }


    // ==========================================
    // 4. RECEIPT DOWNLOAD
    // ==========================================

    /**
     * Menghasilkan gambar receipt dan memulai download.
     *
     * Seluruh informasi berasal dari elemen receipt
     * yang telah dirender dan divalidasi oleh backend PHP.
     *
     * Tidak melakukan request API atau query database baru.
     */
    async function downloadReceipt() {
        if (isDownloading) {
            return;
        }

        // Pastikan library berhasil dimuat.
        if (typeof window.html2canvas !== "function") {
            setStatus(
                "Unable to load the receipt download service. " +
                "Please refresh the page and try again."
            );

            return;
        }

        // Validasi booking code sebelum digunakan
        // sebagai nama file.
        if (!/^[A-Z0-9]{8}$/.test(bookingCode || "")) {
            setStatus("Invalid booking code.");

            return;
        }

        setLoading(true);

        setStatus("Preparing your receipt...");

        try {
            // Tunggu hingga font selesai dimuat
            // agar hasil capture lebih konsisten.
            if (document.fonts) {
                await document.fonts.ready;
            }

            // Capture hanya elemen receipt.
            // Tombol navigasi berada di luar elemen ini
            // sehingga tidak ikut masuk ke hasil gambar.
            const canvas = await window.html2canvas(
                receiptElement,
                {
                    scale: 3,
                    backgroundColor: "#ffffff",
                    useCORS: true,
                    logging: false,

                    // Penyesuaian tampilan khusus pada salinan
                    // elemen tanpa mengubah halaman asli.
                    onclone(clonedDocument) {
                        const clonedReceipt =
                            clonedDocument.getElementById(
                                "receipt-content"
                            );

                        if (!clonedReceipt) {
                            return;
                        }

                        clonedReceipt.style.borderRadius = "0";
                        clonedReceipt.style.boxShadow = "none";
                        clonedReceipt.style.backgroundColor = "#ffffff";
                    }
                }
            );

            // Konversi canvas menjadi file PNG.
            const blob = await canvasToBlob(canvas);

            // Nama file mengikuti booking code customer.
            downloadImage(
                blob,
                `receipt-${bookingCode}.png`
            );

            setStatus("Your receipt is ready for download.");

        } catch (error) {
            console.error(
                "Receipt download failed:",
                error
            );

            setStatus(
                "Unable to download your receipt. " +
                "Please try again."
            );

        } finally {
            // Tombol kembali aktif meskipun proses gagal.
            setLoading(false);
        }
    }


    // ==========================================
    // 5. EVENT LISTENERS
    // ==========================================

    downloadButton.addEventListener(
        "click",
        downloadReceipt
    );

})();
