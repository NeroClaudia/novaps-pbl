/**
 * @file slideshow.js
 * @description NovaPS - Background Slideshow
 *
 * Reusable background crossfade animation.
 *
 * Modul bersama untuk mengelola animasi pergantian
 * background menggunakan dua elemen layer.
 *
 * Pergantian gambar dilakukan dengan memperbarui
 * background pada layer yang tidak aktif, kemudian
 * menukar status aktif kedua layer.
 *
 * Efek crossfade ditangani oleh CSS transition
 * berdasarkan class is-active.
 *
 * FEATURES:
 * - Reusable background slideshow.
 * - Dual-layer background rendering.
 * - Crossfade animation.
 * - Optional gradient overlay.
 * - Configurable slideshow interval.
 * - Automatic image index cycling.
 * - Reduced motion preference support.
 * - Page visibility awareness.
 * - Timer and event listener cleanup.
 *
 * PUBLIC API:
 * - NovaPS.slideshow.create(options)
 *
 * CONFIGURATION:
 * - layerA   : Elemen background layer pertama.
 * - layerB   : Elemen background layer kedua.
 * - images   : Daftar URL gambar background.
 * - gradient : Optional CSS gradient.
 * - interval : Interval pergantian gambar dalam
 *              milidetik, default 5000.
 *
 * BROWSER APIs:
 * - window.matchMedia()
 * - Page Visibility API
 * - setInterval()
 * - clearInterval()
 *
 * CSS DEPENDENCIES:
 * - Class is-active.
 * - CSS transition pada elemen background layer.
 *
 * Catatan:
 * Modul JavaScript menangani state, timer, dan
 * pergantian layer. Styling serta durasi transisi
 * visual tetap menjadi tanggung jawab CSS.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {
    "use strict";


    // ==========================================
    // 1. NAMESPACE INITIALIZATION
    // ==========================================

    // Gunakan namespace NovaPS yang sudah tersedia
    // atau buat namespace baru jika belum ada.
    //
    // Modul lain yang sudah terdaftar pada
    // window.NovaPS tetap dipertahankan.
    const NovaPS = window.NovaPS ||= {};


    // ==========================================
    // 2. SLIDESHOW FACTORY
    // ==========================================

    /**
     * Membuat instance background slideshow.
     *
     * Setiap instance memiliki state, timer,
     * dan event listener yang dikelola secara
     * independen.
     *
     * Fungsi mengembalikan cleanup handler
     * untuk menghentikan slideshow dan
     * menghapus event listener terkait.
     *
     * @param {Object} options Konfigurasi slideshow.
     * @param {HTMLElement} options.layerA Layer pertama.
     * @param {HTMLElement} options.layerB Layer kedua.
     * @param {string[]} options.images Daftar URL gambar.
     * @param {string} [options.gradient=""] CSS gradient.
     * @param {number} [options.interval=5000]
     *        Interval pergantian gambar dalam milidetik.
     *
     * @returns {Function} Cleanup handler.
     *
     * @example
     * const destroy = NovaPS.slideshow.create({
     *     layerA: document.getElementById("layer-a"),
     *     layerB: document.getElementById("layer-b"),
     *     images: ["image-1.jpg", "image-2.jpg"],
     *     interval: 5000
     * });
     *
     * // Hentikan instance ketika tidak diperlukan.
     * destroy();
     */
    function create({
        layerA,
        layerB,
        images,
        gradient = "",
        interval = 5000
    }) {


        // ------------------------------------------
        // 2.1. Configuration Validation
        // ------------------------------------------

        // Pastikan kedua layer tersedia dan daftar
        // gambar memiliki setidaknya satu item.
        //
        // Jika konfigurasi tidak lengkap, kembalikan
        // fungsi kosong agar caller tetap dapat
        // memanggil cleanup handler.
        if (!layerA || !layerB || !images?.length) {
            return () => { };
        }


        // ------------------------------------------
        // 2.2. Slideshow State
        // ------------------------------------------

        // Index gambar yang sedang aktif.
        let currentIndex = 0;

        // Layer yang sedang ditampilkan.
        let activeLayer = layerA;

        // Layer yang disiapkan untuk gambar berikutnya.
        let inactiveLayer = layerB;

        // Menyimpan ID interval slideshow.
        // Null menunjukkan tidak ada timer aktif.
        let timer = null;


        // ------------------------------------------
        // 2.3. Reduced Motion Preference
        // ------------------------------------------

        // Periksa preferensi pengguna terhadap
        // pengurangan animasi pada browser atau OS.
        //
        // Slideshow otomatis tidak dijalankan
        // ketika reduced motion diaktifkan.
        const motionPreference = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );


        // ==========================================
        // 3. BACKGROUND RENDERING
        // ==========================================

        /**
         * Membentuk nilai CSS background-image.
         *
         * Jika gradient tersedia, gradient ditempatkan
         * sebagai background layer di atas gambar.
         *
         * @param {string} image URL gambar background.
         * @returns {string} Nilai CSS background-image.
         */
        function background(image) {
            const url = `url("${image}")`;

            return gradient
                ? `${gradient}, ${url}`
                : url;
        }

        /**
         * Menampilkan gambar berikutnya.
         *
         * Index gambar diperbarui menggunakan modulo
         * agar slideshow kembali ke gambar pertama
         * setelah mencapai gambar terakhir.
         *
         * Background baru diterapkan pada inactiveLayer
         * sebelum status aktif kedua layer ditukar.
         *
         * CSS transition menangani efek crossfade.
         *
         * @returns {void}
         */
        function next() {

            // Hitung index gambar berikutnya.
            // Modulo menjaga index tetap berada
            // dalam rentang daftar gambar.
            currentIndex =
                (currentIndex + 1) % images.length;

            // Siapkan gambar berikutnya pada layer
            // yang sedang tidak aktif.
            inactiveLayer.style.backgroundImage =
                background(images[currentIndex]);

            // Tukar status aktif kedua layer
            // untuk memicu transisi melalui CSS.
            activeLayer.classList.remove("is-active");
            inactiveLayer.classList.add("is-active");

            // Tukar referensi layer agar pergantian
            // berikutnya menggunakan layer yang tepat.
            [activeLayer, inactiveLayer] = [
                inactiveLayer,
                activeLayer
            ];
        }


        // ==========================================
        // 4. TIMER MANAGEMENT
        // ==========================================

        /**
         * Menghentikan interval slideshow.
         *
         * Referensi timer dikembalikan menjadi null
         * setelah interval dihentikan.
         *
         * @returns {void}
         */
        function stop() {
            if (timer !== null) {
                clearInterval(timer);
                timer = null;
            }
        }

        /**
         * Memulai atau memperbarui interval slideshow.
         *
         * Interval sebelumnya dihentikan terlebih
         * dahulu agar tidak terjadi timer ganda.
         *
         * Slideshow otomatis tidak dijalankan jika:
         * - Reduced motion diaktifkan.
         * - Halaman sedang tidak terlihat.
         * - Daftar gambar memiliki kurang dari dua item.
         *
         * @returns {void}
         */
        function start() {

            // Bersihkan interval sebelumnya
            // sebelum membuat interval baru.
            stop();

            // Hindari animasi otomatis apabila
            // kondisi pengguna atau halaman
            // tidak memungkinkan.
            if (
                motionPreference.matches ||
                document.hidden ||
                images.length < 2
            ) {
                return;
            }

            // Jalankan pergantian gambar secara
            // berkala berdasarkan interval konfigurasi.
            timer = setInterval(next, interval);
        }


        // ==========================================
        // 5. INITIAL BACKGROUND RENDERING
        // ==========================================

        // Initialize the first background.
        //
        // Tampilkan gambar pertama sebelum
        // slideshow otomatis dijalankan.
        layerA.style.backgroundImage =
            background(images[0]);

        // Pastikan layer pertama aktif dan
        // layer kedua berada dalam kondisi tidak aktif.
        layerA.classList.add("is-active");
        layerB.classList.remove("is-active");


        // ==========================================
        // 6. LIFECYCLE EVENT LISTENERS
        // ==========================================

        // Evaluasi ulang timer ketika pengguna
        // mengubah preferensi reduced motion.
        motionPreference.addEventListener("change", start);

        // Evaluasi ulang timer ketika visibility
        // halaman berubah.
        //
        // Slideshow berhenti ketika halaman hidden
        // dan dapat berjalan kembali ketika terlihat.
        document.addEventListener(
            "visibilitychange",
            start
        );

        // Jalankan timer setelah background awal
        // dan seluruh event listener tersedia.
        start();


        // ==========================================
        // 7. SLIDESHOW CLEANUP
        // ==========================================

        /**
         * Menghentikan instance slideshow dan
         * membersihkan event listener terkait.
         *
         * Cleanup tidak menghapus elemen layer
         * maupun background yang terakhir ditampilkan.
         *
         * @returns {void}
         */
        return function destroy() {

            // Hentikan interval aktif.
            stop();

            // Hapus listener perubahan preferensi
            // reduced motion.
            motionPreference.removeEventListener(
                "change",
                start
            );

            // Hapus listener perubahan visibility
            // agar instance tidak memulai timer kembali.
            document.removeEventListener(
                "visibilitychange",
                start
            );
        };
    }


    // ==========================================
    // 8. PUBLIC SLIDESHOW API
    // ==========================================

    // Publikasikan factory melalui namespace NovaPS
    // agar slideshow dapat digunakan kembali
    // oleh feature script lainnya.
    NovaPS.slideshow = { create };
})();
