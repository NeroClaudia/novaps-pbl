/**
 * @file order-status.js
 * @description NovaPS - Customer Order Status
 *
 * PHP SSR + AJAX cancellation.
 *
 * Mengelola tampilan daftar pesanan customer,
 * filtering berdasarkan status, countdown pembayaran,
 * dan pembatalan booking.
 *
 * FEATURES:
 * - Order status filtering.
 * - Accessible tab navigation.
 * - Dynamic empty state.
 * - Multiple payment countdowns.
 * - Cancellation confirmation modal.
 * - Cancellation reason validation.
 * - AJAX booking cancellation.
 * - Session expiration handling.
 * - Page state synchronization.
 *
 * SUPPORTED TABS:
 * - all
 * - not-paid
 * - pending
 * - shipped
 * - complete
 * - canceled
 * - rejected
 *
 * BACKEND ENDPOINT:
 * - POST /api/bookings/cancel.php
 *
 * DOM DATA ATTRIBUTES:
 * - data-order-card
 * - data-status
 * - data-tab
 * - data-countdown
 * - data-seconds
 * - data-cancel-order
 * - data-booking-code
 * - data-reason
 *
 * ACCESSIBILITY:
 * - aria-selected untuk status tab aktif.
 * - tabIndex untuk keyboard navigation.
 * - ArrowLeft dan ArrowRight untuk berpindah tab.
 * - Home dan End untuk memilih tab pertama/terakhir.
 * - Focus management pada modal pembatalan.
 *
 * Catatan:
 * Daftar pesanan disediakan oleh PHP SSR.
 * Filtering dilakukan pada elemen yang telah
 * tersedia tanpa request API tambahan.
 *
 * Backend tetap menentukan status booking,
 * payment expiry, dan kelayakan pembatalan.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {
    const $ = id => document.getElementById(id);

    const tabs = $("tabs");
    const cards = Array.from(
        document.querySelectorAll("[data-order-card]")
    );

    const emptyState = $("empty-state");
    const emptyMessage = $("empty-message");
    const emptyCta = $("empty-cta");

    if (!tabs || !emptyState || !emptyMessage || !emptyCta) {
        return;
    }

    const messages = {
        "all": "You haven’t ordered anything yet",
        "not-paid": "No unpaid orders.",
        "pending": "No pending orders.",
        "shipped": "No shipped orders.",
        "complete": "No completed orders yet.",
        "canceled": "No canceled orders.",
        "rejected": "No rejected orders."
    };

    let currentTab = "all";

    /**
     * Menampilkan order card sesuai tab aktif.
     *
     * Filtering menggunakan data-status yang
     * tersedia pada setiap order card.
     *
     * Empty state ditampilkan apabila tidak ada
     * pesanan yang sesuai dengan filter.
     *
     * Empty CTA hanya ditampilkan ketika tab all
     * aktif dan customer belum memiliki pesanan.
     *
     * @returns {void}
     */

    function render() {
        let visible = 0;

        cards.forEach(card => {
            const matches =
                currentTab === "all" ||
                card.dataset.status === currentTab;

            card.hidden = !matches;

            if (matches) visible++;
        });

        emptyState.hidden = visible > 0;

        emptyMessage.textContent =
            messages[currentTab] || "No orders.";

        emptyCta.hidden =
            currentTab !== "all" || cards.length > 0;
    }

    // Tabs: mouse dan keyboard
    const tabButtons = Array.from(
        tabs.querySelectorAll('[role="tab"]')
    );

    /**
     * Mengaktifkan tab status pesanan.
     *
     * Current tab, aria-selected, dan tabIndex
     * diperbarui agar navigasi mouse dan keyboard
     * menggunakan state yang sama.
     *
     * Daftar pesanan dirender ulang setelah
     * tab aktif berubah.
     *
     * @param {HTMLElement} button Tab yang dipilih.
     * @param {boolean} [focus=false]
     *        Memindahkan fokus ke tab yang dipilih.
     *
     * @returns {void}
     */

    function selectTab(button, focus = false) {
        currentTab = button.dataset.tab;

        tabButtons.forEach(tab => {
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

    tabButtons.forEach((tab, index) => {
        tab.addEventListener("click", () => {
            selectTab(tab);
        });

        tab.addEventListener("keydown", event => {
            let next = -1;

            if (event.key === "ArrowRight") {
                next = (index + 1) % tabButtons.length;
            } else if (event.key === "ArrowLeft") {
                next =
                    (index - 1 + tabButtons.length) %
                    tabButtons.length;
            } else if (event.key === "Home") {
                next = 0;
            } else if (event.key === "End") {
                next = tabButtons.length - 1;
            }

            if (next >= 0) {
                event.preventDefault();
                selectTab(tabButtons[next], true);
            }
        });
    });

    /**
     * Kumpulan countdown pembayaran.
     *
     * Setiap countdown memiliki elemen tampilan,
     * sisa waktu awal dari backend, dan referensi
     * performance clock masing-masing.
     *
     * Countdown tidak dihitung dengan mengurangi
     * variabel satu per satu setiap interval.
     *
     * Sisa waktu dihitung berdasarkan waktu aktual
     * yang telah berlalu sejak inisialisasi.
     */
    const clocks = Array.from(
        document.querySelectorAll("[data-countdown]")
    ).map(element => ({
        element,
        seconds: Number(element.dataset.seconds),
        startedAt: performance.now()
    }));

    let refreshingExpired = false;

    /**
     * Memperbarui seluruh countdown pembayaran.
     *
     * Sisa waktu dihitung menggunakan performance
     * clock dan nilai awal yang diberikan backend.
     *
     * Setiap countdown ditampilkan dalam
     * format MM:SS dengan nilai minimum nol.
     *
     * Jika salah satu countdown mencapai nol,
     * halaman dimuat ulang agar backend dapat
     * memproses expiry dan menyediakan status terbaru.
     *
     * refreshingExpired mencegah pemanggilan reload
     * berulang sebelum navigasi selesai.
     *
     * @returns {void}
     */

    function updateCountdowns() {
        let expired = false;

        for (const clock of clocks) {
            const elapsed = Math.floor(
                (performance.now() - clock.startedAt) / 1000
            );

            const remaining = Math.max(
                0,
                clock.seconds - elapsed
            );

            const minutes = Math.floor(remaining / 60);
            const seconds = remaining % 60;

            clock.element.textContent =
                String(minutes).padStart(2, "0") +
                ":" +
                String(seconds).padStart(2, "0");

            if (remaining === 0) {
                expired = true;
            }
        }

        if (expired && !refreshingExpired) {
            refreshingExpired = true;

            // Backend memproses expiry saat halaman dimuat.
            window.location.reload();
        }
    }

    // Modal pembatalan
    const modal = $("cancelModal");
    const reason = $("cancelReason");
    const error = $("cancelError");
    const keepOrder = $("keepOrder");
    const confirmCancel = $("confirmCancel");

    /**
     * Order cancellation state.
     *
     * selectedCode menyimpan booking code dari
     * pesanan yang akan dibatalkan.
     *
     * busy mencegah pengiriman request pembatalan
     * secara berulang.
     *
     * lastFocus menyimpan elemen yang sebelumnya
     * memiliki fokus sebelum modal dibuka.
     */

    let selectedCode = null;
    let busy = false;
    let lastFocus = null;

    /**
     * Mengatur visibilitas modal pembatalan.
     *
     * Data attribute, aria-hidden, dan scroll lock
     * disinkronkan dengan kondisi modal.
     *
     * Fokus diarahkan ke input alasan pembatalan
     * ketika modal dibuka dan dikembalikan
     * ketika modal ditutup.
     *
     * @param {boolean} open Status modal.
     * @returns {void}
     */

    function setModal(open) {
        modal.toggleAttribute("data-open", open);
        modal.setAttribute("aria-hidden", String(!open));

        document.body.classList.toggle(
            "overflow-hidden",
            open
        );

        if (open) {
            lastFocus = document.activeElement;
            reason.focus();
        } else {
            lastFocus?.focus();
        }
    }

    document.querySelectorAll("[data-cancel-order]")
        .forEach(button => {
            button.addEventListener("click", () => {
                if (busy) return;

                selectedCode = button.dataset.bookingCode;

                reason.value = "";
                error.textContent = "";

                setModal(true);
            });
        });

    modal.querySelectorAll("[data-reason]")
        .forEach(button => {
            button.addEventListener("click", () => {
                reason.value = button.dataset.reason;
                error.textContent = "";
                reason.focus();
            });
        });

    keepOrder.addEventListener("click", () => {
        if (!busy) setModal(false);
    });

    modal.addEventListener("click", event => {
        if (event.target === modal && !busy) {
            setModal(false);
        }
    });

    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape" &&
            modal.hasAttribute("data-open") &&
            !busy
        ) {
            setModal(false);
        }
    });

    /**
     * Memproses pembatalan pesanan yang dipilih.
     *
     * CANCELLATION FLOW:
     * 1. Memeriksa busy state dan booking code.
     * 2. Memvalidasi alasan pembatalan.
     * 3. Menonaktifkan tombol modal.
     * 4. Mengirim JSON payload ke booking API.
     * 5. Memeriksa response backend.
     * 6. Redirect ke halaman order detail.
     *
     * Alasan pembatalan harus memiliki panjang
     * antara 5 hingga 200 karakter.
     *
     * HTTP 401 mengarahkan customer ke login page.
     *
     * Jika request gagal, pesan error ditampilkan
     * dan tombol modal diaktifkan kembali.
     *
     * Backend bertanggung jawab menentukan apakah
     * pesanan masih dapat dibatalkan.
     */

    confirmCancel.addEventListener("click", async () => {
        if (busy || !selectedCode) return;

        const cancellationReason = reason.value.trim();

        if (
            cancellationReason.length < 5 ||
            cancellationReason.length > 200
        ) {
            error.textContent =
                "Please enter a reason (5–200 characters).";

            reason.focus();
            return;
        }

        busy = true;
        confirmCancel.disabled = true;
        keepOrder.disabled = true;

        confirmCancel.textContent = "Cancelling...";
        error.textContent = "";

        try {
            const response = await fetch(
                "/api/bookings/cancel.php",
                {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        booking_code: selectedCode,
                        reason: cancellationReason
                    })
                }
            );

            if (response.status === 401) {
                window.location.replace("/pages/login.php");
                return;
            }

            const result = await response.json();

            if (!response.ok || result.success !== true) {
                throw new Error(
                    result.message || "Cancellation failed."
                );
            }

            window.location.replace(
                "/pages/order-detail.php?order=" +
                encodeURIComponent(selectedCode)
            );

        } catch (err) {
            error.textContent = err.message;

        } finally {
            busy = false;
            confirmCancel.disabled = false;
            keepOrder.disabled = false;
            confirmCancel.textContent = "Cancel order";
        }
    });
    
    /**
     * Inisialisasi halaman order status.
     *
     * Daftar pesanan dirender sesuai tab aktif
     * dan countdown pembayaran diperbarui.
     *
     * Interval countdown dijalankan setiap detik.
     *
     * Halaman dimuat ulang ketika dipulihkan dari
     * back-forward cache atau ketika customer
     * kembali ke tab yang sebelumnya tersembunyi.
     *
     * Mekanisme ini membantu menyinkronkan tampilan
     * dengan status booking terbaru dari backend.
     */

    render();
    updateCountdowns();

    setInterval(updateCountdowns, 1000);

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
