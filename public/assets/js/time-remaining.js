/**
 * @file time-remaining.js
 * @description NovaPS - Rental Time Remaining
 *
 * PHP SSR + live countdown.
 *
 * Mengelola monitoring durasi rental customer,
 * countdown pengembalian, rental progress,
 * overdue indicator, dan estimasi denda.
 *
 * FEATURES:
 * - Server-based time reference.
 * - Performance clock synchronization.
 * - Live rental countdown.
 * - Dynamic rental status classification.
 * - Rental progress bar.
 * - Rental deadline filtering.
 * - Live overdue duration.
 * - Late fee estimation.
 * - Accessible tab navigation.
 * - Automatic status synchronization.
 *
 * SUPPORTED TABS:
 * - all
 * - 4-hours
 * - 1-hour
 * - overdue
 * - returned
 *
 * DOM DATA ATTRIBUTES:
 * - data-server-timestamp
 * - data-rental-card
 * - data-rental-clock
 * - data-rental-progress
 * - data-progress-fill
 * - data-progress-percent
 * - data-progress-track
 * - data-progress-message
 * - data-late-fee
 * - data-late-fee-amount
 * - data-end
 * - data-duration
 * - data-status
 *
 * BUSINESS RULES:
 * - Rental ending soon: maksimal empat jam tersisa.
 * - Rental urgent: maksimal satu jam tersisa.
 * - Overdue: deadline telah tercapai atau status
 *   rental dari backend adalah Overdue.
 * - Late fee: Rp10.000 per jam keterlambatan penuh.
 * - Denda rental Returned tidak diperbarui.
 *
 * TIME REFERENCE:
 * Timestamp awal disediakan oleh backend.
 * Performance API digunakan untuk menghitung
 * waktu yang telah berlalu sejak halaman dimuat.
 *
 * Catatan:
 * Countdown, progress, dan estimasi denda pada
 * frontend digunakan untuk kebutuhan monitoring.
 *
 * Perubahan status rental dan perhitungan denda
 * aktual tetap menjadi tanggung jawab backend.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {
    const $ = id => document.getElementById(id);

    const tabs = $("tabs");
    const emptyState = $("empty-state");
    const emptyMessage = $("empty-message");
    const emptyCta = $("empty-cta");

    if (!tabs || !emptyState || !emptyMessage) return;

    const cards = Array.from(
        document.querySelectorAll("[data-rental-card]")
    );

    const buttons = Array.from(
        tabs.querySelectorAll('[role="tab"]')
    );
    
    /**
     * Referensi waktu server dalam Unix timestamp.
     *
     * Timestamp disediakan melalui data attribute
     * pada body halaman yang dirender oleh PHP.
     *
     * Nilai ini menjadi dasar perhitungan waktu
     * rental selama halaman digunakan.
     */

    const serverTimestamp = Number(
        document.body.dataset.serverTimestamp
    );

    // Performance clock tidak berubah ketika jam perangkat disetel.
    const loadedAt = performance.now();

    let currentTab = "all";
    let reloading = false;

    const messages = {
        all: "No rental in progress.",
        "4-hours": "No rentals ending within 4 hours.",
        "1-hour": "No rentals ending within 1 hour.",
        overdue: "No overdue rentals.",
        returned: "No returned rentals yet."
    };

    /**
     * Memperkirakan waktu server saat ini.
     *
     * Waktu dihitung dari server timestamp awal
     * ditambah waktu yang telah berlalu berdasarkan
     * performance.now().
     *
     * Mekanisme ini mengurangi ketergantungan
     * countdown terhadap jam lokal perangkat.
     *
     * Fungsi tidak melakukan request sinkronisasi
     * waktu baru ke backend pada setiap pemanggilan.
     *
     * @returns {number} Estimasi Unix timestamp
     * dalam satuan detik.
     */

    function nowSeconds() {
        return serverTimestamp +
            (performance.now() - loadedAt) / 1000;
    }

    /**
     * Menghitung sisa waktu rental.
     *
     * End timestamp dikurangi estimasi waktu server
     * saat ini, kemudian dibulatkan ke atas.
     *
     * Nilai negatif menunjukkan bahwa deadline
     * pengembalian telah terlewati.
     *
     * @param {HTMLElement} card Rental card.
     * @returns {number} Sisa waktu dalam detik.
     */

    function getRemaining(card) {
        return Math.ceil(
            Number(card.dataset.end) - nowSeconds()
        );
    }

    /**
     * Menentukan kategori monitoring rental.
     *
     * CLASSIFICATION PRIORITY:
     * 1. returned : Rental telah dikembalikan.
     * 2. overdue  : Status Overdue atau waktu habis.
     * 3. 1-hour   : Sisa waktu maksimal 3600 detik.
     * 4. 4-hours  : Sisa waktu maksimal 14400 detik.
     * 5. active   : Sisa waktu lebih dari empat jam.
     *
     * Returned memiliki prioritas tertinggi agar
     * rental yang telah dikembalikan tidak dianggap
     * overdue berdasarkan deadline lama.
     *
     * Kategori ini digunakan untuk kebutuhan
     * filtering dan visual monitoring frontend.
     *
     * Fungsi tidak mengubah rental_status
     * pada database.
     *
     * @param {HTMLElement} card Rental card.
     * @returns {string} Kategori monitoring rental.
     */

    function getStatus(card) {
        const status = card.dataset.status;

        if (status === "Returned") {
            return "returned";
        }

        const remaining = getRemaining(card);

        if (status === "Overdue" || remaining <= 0) {
            return "overdue";
        }

        if (remaining <= 3600) {
            return "1-hour";
        }

        if (remaining <= 14400) {
            return "4-hours";
        }

        return "active";
    }

    /**
     * Mengubah durasi detik menjadi format HH:MM:SS.
     *
     * Nilai negatif dibatasi menjadi nol.
     * Setiap komponen waktu memiliki minimal
     * dua digit menggunakan padStart().
     *
     * Jumlah jam dapat melebihi 24 karena rental
     * dapat berlangsung selama beberapa hari.
     *
     * @param {number} seconds Durasi dalam detik.
     * @returns {string} Durasi dalam format HH:MM:SS.
     */

    function formatTime(seconds) {
        const total = Math.max(0, seconds);

        const hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        const remainder = total % 60;

        return [
            hours,
            minutes,
            remainder
        ].map(value =>
            String(value).padStart(2, "0")
        ).join(":");
    }

    /**
     * Memperbarui countdown pada rental card.
     *
     * Rental overdue menampilkan durasi
     * keterlambatan dengan tanda negatif.
     *
     * CLOCK COLORS:
     * - Hijau  : Sisa waktu lebih dari empat jam.
     * - Amber  : Sisa waktu maksimal empat jam.
     * - Oranye : Sisa waktu maksimal satu jam.
     * - Merah  : Rental overdue.
     *
     * Jika elemen countdown tidak tersedia,
     * proses pembaruan dilewati.
     *
     * @param {HTMLElement} card Rental card.
     * @returns {void}
     */

    function updateClock(card) {
        const clock = card.querySelector(
            "[data-rental-clock]"
        );

        if (!clock) return;

        const state = getStatus(card);
        const remaining = getRemaining(card);

        if (state === "overdue") {
            const overdueSeconds = Math.max(0, Math.ceil(nowSeconds() - Number(card.dataset.end)));
            clock.textContent = `-${formatTime(overdueSeconds)}`;
            clock.style.backgroundColor = "#dc2626";
            return;
        }

        clock.textContent = formatTime(remaining);

        if (remaining <= 3600) {
            clock.style.backgroundColor = "#f97316";
        } else if (remaining <= 14400) {
            clock.style.backgroundColor = "#d97706";
        } else {
            clock.style.backgroundColor = "#16a34a";
        }
    }

    /**
     * Memperbarui progress bar rental.
     *
     * Progress menunjukkan persentase waktu
     * rental yang masih tersisa, bukan persentase
     * waktu rental yang telah digunakan.
     *
     * FORMULA:
     * percentage = (remaining / duration) * 100
     *
     * Persentase dibatasi pada rentang 0–100.
     * Rental overdue memiliki persentase nol.
     *
     * Lebar progress fill menggunakan persentase
     * aktual, sedangkan label dibulatkan ke atas.
     *
     * Warna dan deskripsi progress disesuaikan
     * dengan kategori monitoring rental.
     *
     * Atribut aria-valuenow diperbarui agar
     * progress dapat dibaca oleh assistive technology.
     *
     * Pembaruan dilewati apabila elemen progress
     * tidak lengkap atau durasi tidak valid.
     *
     * @param {HTMLElement} card Rental card.
     * @returns {void}
     */

    function updateProgress(card) {
    const progress = card.querySelector(
        "[data-rental-progress]"
    );

    if (!progress) return;

    const fill = progress.querySelector(
        "[data-progress-fill]"
    );

    const percentLabel = progress.querySelector(
        "[data-progress-percent]"
    );

    const track = progress.querySelector(
        "[data-progress-track]"
    );

    const message = progress.querySelector(
        "[data-progress-message]"
    );

    if (!fill || !percentLabel || !track || !message) {
        return;
    }

    const duration = Number(card.dataset.duration);

    if (!Number.isFinite(duration) || duration <= 0) {
        return;
    }

    const state = getStatus(card);

    const remaining = state === "overdue"
        ? 0
        : Math.max(0, getRemaining(card));

    const percentage = Math.min(
        100,
        Math.max(0, (remaining / duration) * 100)
    );

    const displayPercent = Math.ceil(percentage);

    let color = "#16a34a";
    let description = "Rental in progress";

    if (state === "overdue") {
        color = "#dc2626";
        description = "Return deadline exceeded";

    } else if (state === "1-hour") {
        color = "#f97316";
        description = "Less than 1 hour remaining";

    } else if (state === "4-hours") {
        color = "#d97706";
        description = "Rental ending soon";
    }

    fill.style.width = `${percentage}%`;
    fill.style.backgroundColor = color;

    percentLabel.textContent = `${displayPercent}%`;
    percentLabel.style.color = color;

    track.setAttribute(
        "aria-valuenow",
        String(displayPercent)
    );

    message.textContent = description;
    message.style.color = color;

    progress.classList.toggle(
        "is-overdue",
        state === "overdue"
    );
}

    /**
     * Memeriksa kesesuaian rental dengan tab aktif.
     *
     * Tab 4-hours juga mencakup rental dengan
     * kategori 1-hour karena keduanya memiliki
     * sisa waktu maksimal empat jam.
     *
     * Tab overdue dan returned menampilkan
     * kategori rental masing-masing.
     *
     * @param {HTMLElement} card Rental card.
     * @returns {boolean} True jika sesuai filter.
     */

    function matchesTab(card) {
        const state = getStatus(card);

        switch (currentTab) {
            case "all":
                return true;

            case "4-hours":
                return state === "4-hours" ||
                    state === "1-hour";

            case "1-hour":
                return state === "1-hour";

            case "overdue":
                return state === "overdue";

            case "returned":
                return state === "returned";

            default:
                return false;
        }
    }

    /**
     * Memperbarui visibilitas rental card.
     *
     * Filtering dilakukan berdasarkan kategori
     * monitoring rental yang dihitung secara dinamis.
     *
     * Empty state ditampilkan apabila tidak ada
     * rental yang sesuai dengan tab aktif.
     *
     * Pesan empty state dari PHP SSR dipertahankan
     * ketika tab all sedang aktif.
     *
     * @returns {void}
     */

    function render() {
        let visible = 0;

        for (const card of cards) {
            const matches = matchesTab(card);

            card.hidden = !matches;

            if (matches) {
                visible++;
            }
        }

        emptyState.hidden = visible > 0;

        if (visible > 0) return;

        if (currentTab === "all") {
            // Pesan SSR dipertahankan.
            emptyCta.hidden = false;
        } else {
            emptyMessage.textContent =
                messages[currentTab] || "No rentals.";

            emptyCta.hidden = true;
        }
    }

    /**
     * Mengaktifkan tab monitoring rental.
     *
     * Status tab, aria-selected, dan tabIndex
     * disinkronkan sebelum daftar rental
     * dirender ulang.
     *
     * @param {HTMLElement} button Tab yang dipilih.
     * @param {boolean} [focus=false]
     *        Memindahkan fokus ke tab terpilih.
     *
     * @returns {void}
     */

    function selectTab(button, focus = false) {
        currentTab = button.dataset.tab;

        buttons.forEach(tab => {
            const selected = tab === button;

            tab.setAttribute(
                "aria-selected",
                String(selected)
            );

            tab.tabIndex = selected ? 0 : -1;
        });

        if (focus) button.focus();

        render();
    }

    buttons.forEach((button, index) => {
        button.addEventListener("click", () => {
            selectTab(button);
        });

        button.addEventListener("keydown", event => {
            let next = -1;

            if (event.key === "ArrowRight") {
                next = (index + 1) % buttons.length;
            } else if (event.key === "ArrowLeft") {
                next = (
                    index - 1 + buttons.length
                ) % buttons.length;
            } else if (event.key === "Home") {
                next = 0;
            } else if (event.key === "End") {
                next = buttons.length - 1;
            }

            if (next !== -1) {
                event.preventDefault();

                selectTab(buttons[next], true);
            }
        });
    });

    /**
     * Memperbarui estimasi denda keterlambatan.
     *
     * Rental yang telah Returned tidak diproses
     * karena nilai dendanya tidak lagi bertambah.
     *
     * Durasi keterlambatan dihitung dari estimasi
     * waktu server dikurangi end timestamp.
     *
     * FORMULA:
     * overdueSeconds = max(0, now - endTimestamp)
     * lateHours = floor(overdueSeconds / 3600)
     * lateFee = lateHours * 10000
     *
     * Denda dikenakan sebesar Rp10.000 untuk
     * setiap satu jam keterlambatan penuh.
     *
     * Container denda disembunyikan apabila
     * nilai estimasi denda masih nol.
     *
     * Nilai denda ditampilkan dalam format IDR.
     *
     * Catatan:
     * Perhitungan ini merupakan estimasi frontend.
     * Backend tetap menghitung nilai denda aktual.
     *
     * @param {HTMLElement} card Rental card.
     * @returns {void}
     */

    function updateLateFee(card) {
        //Denda rental yang sudah dikembalikan tidak berubah
        if (card.dataset.status === "Returned") {
            return;
        }

        const feeContainer = card.querySelector("[data-late-fee]");

        const feeAmount = card.querySelector("[data-late-fee-amount]");

        if (!feeContainer || !feeAmount) {
            return;
        }

        const endTimestamp = Number(card.dataset.end);

        const overdueSeconds = Math.max(0, nowSeconds() - endTimestamp);

        const lateHours = Math.floor(overdueSeconds / 3600);

        const lateFee = lateHours * 10000;

        feeContainer.hidden = lateFee <= 0;

        feeAmount.textContent = new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
        }).format(lateFee);
    }

    /**
     * Menjalankan siklus monitoring seluruh rental.
     *
     * MONITORING FLOW:
     * 1. Membaca status awal setiap rental card.
     * 2. Memperbarui countdown.
     * 3. Memperbarui progress bar.
     * 4. Memperbarui estimasi denda.
     * 5. Mendeteksi rental yang baru menjadi overdue.
     * 6. Memperbarui filtering dan empty state.
     *
     * Jika rental berstatus Rented telah mencapai
     * deadline, halaman dimuat ulang agar backend
     * dapat menyinkronkan status rental.
     *
     * Reloading state mencegah reload berulang
     * sebelum navigasi selesai.
     *
     * Frontend tidak melakukan UPDATE status rental
     * secara langsung melalui fungsi ini.
     *
     * @returns {void}
     */

    function tick() {
        let newlyOverdue = false;

        for (const card of cards) {
            const previousStatus = card.dataset.status;

            updateClock(card);
            updateProgress(card);
            updateLateFee(card);

            if (
                previousStatus === "Rented" &&
                getStatus(card) === "overdue"
            ) {
                newlyOverdue = true;
            }
        }

        render();

        // Backend harus mengubah Rented menjadi Overdue.
        if (newlyOverdue && !reloading) {
            reloading = true;
            window.location.reload();
        }
    }
    
    /**
     * Inisialisasi rental monitoring.
     *
     * Monitoring dijalankan segera ketika halaman
     * siap dan diulang setiap satu detik.
     *
     * Halaman dimuat ulang ketika dipulihkan dari
     * back-forward cache atau kembali terlihat.
     *
     * Reload membantu memperoleh server timestamp,
     * status rental, dan informasi terbaru dari PHP.
     */

    tick();

    setInterval(tick, 1000);

    window.addEventListener("pageshow", event => {
        if (event.persisted) {
            window.location.reload();
        }
    });

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            window.location.reload();
        }
    });
})();
