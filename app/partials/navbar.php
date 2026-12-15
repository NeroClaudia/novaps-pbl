<?php
/**
 * @file navbar.php
 * @description Header & Navigation bar partial untuk area customer NovaPS.
 * Supports responsive layout dengan mobile hamburger menu toggle.
 *
 * @author NovaPS Team
 * @version 1.1.0
 */

        $currentPage = $currentPage ?? 'home';
        $showOrderButton = $showOrderButton ?? true;
        $isCustomerLoggedIn = ($_SESSION['auth']['role'] ?? null) === 'customer'  && (int) ($_SESSION['auth']['user_id'] ?? 0) > 0;

        $orderBlockReason = null;

        if ($isCustomerLoggedIn) {
            $orderBlockReason = customer_order_block_reason(
                $pdo,
                (int) $_SESSION['auth']['user_id']
            );
        }

        $hasOverdueRental = $orderBlockReason !== null;

        $orderBlockedMessage = match ($orderBlockReason) {
            'overdue' =>
                'You have an overdue rental. Please return your ' .
                'PlayStation to NovaPS and settle any late fee ' .
                'before placing a new order.',

            'unpaid_late_fee' =>
                'Your PlayStation has been returned, but your ' .
                'late fee remains unpaid. Please settle the fee ' .
                'at NovaPS before placing a new order.',

            default => ''
        };
?>

<!-- Navbar -->
<?php
    $orderBlockedFlash = ($_SESSION['order_blocked_flash'] ?? false) == true;
    unset($_SESSION['order_blocked_flash']);
?>
<header class="bg-slate-900 border-b border-slate-800/80 sticky top-0 z-40">
    <div class="wrap">
        <!-- Main Navbar Header Row -->
        <div class="flex h-16 items-center justify-between">
            <!-- Brand Logo -->
            <a
                href="/index.php"
                aria-label="NovaPS home"
                class="group flex items-center gap-2.5 font-display text-2xl font-bold text-white transition-transform duration-150 active:scale-95"
            >
                <span
                    class="grid size-7.5 place-items-center rounded-[7px] bg-cyan-400 transition-transform duration-300 ease-[cubic-bezier(.3,1.6,.5,1)] group-hover:rotate-[-8deg] group-hover:scale-110"
                >
                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#0f172a"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    >
                        <rect x="2" y="6" width="20" height="12" rx="3"/>
                        <path d="M6 12h4M8 10v4"/>
                        <circle cx="15.5" cy="11" r=".6"/>
                        <circle cx="17.5" cy="13" r=".6"/>
                    </svg>
                </span>
                Nova<span class="text-cyan-400">PS</span>
            </a>

            <!-- Desktop Navigation Menu (sm:flex) -->
            <div class="hidden sm:flex sm:items-center sm:gap-4.5">
                <?php if (!$isCustomerLoggedIn): ?>
                    <nav class="flex items-center gap-4" aria-label="Account">
                        <a
                            href="/pages/signup.php"
                            class="btn btn-outline rounded px-4.5 py-2 text-[15px] font-semibold whitespace-nowrap"
                        >Sign Up</a>
                        <a
                            href="/pages/login.php"
                            class="btn btn-cyan rounded px-4.5 py-2 text-[15px] font-semibold whitespace-nowrap"
                        >Login</a>
                    </nav>
                <?php else: ?>
                    <nav class="flex items-center gap-1.5 sm:gap-4.5" aria-label="Account">
                        <!-- Time Remaining Link -->
                        <div class="group/tip relative">
                            <a
                                href="/pages/time-remaining.php"
                                class="icon-btn aria-[current=page]:bg-tip"
                                aria-label="Time Remaining"
                                aria-describedby="tip-time"
                            >
                                <svg
                                    width="24"
                                    height="24"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.6"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <circle cx="12" cy="12" r="10"/>
                                    <path d="M12 6v6l4 2"/>
                                </svg>
                            </a>
                            <span id="tip-time" role="tooltip" class="tooltip">
                                <span class="block text-sm font-medium">Time Remaining</span>
                                <span class="block text-xs text-sky-200">See how much rental time is left</span>
                            </span>
                        </div>

                        <!-- Order Status Link -->
                        <div class="group/tip relative">
                            <a
                                href="/pages/order-status.php"
                                class="icon-btn aria-[current=page]:bg-tip"
                                aria-label="Order Status"
                                aria-describedby="tip-orders"
                            >
                                <svg
                                    width="24"
                                    height="24"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.6"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <rect x="5" y="3" width="14" height="18" rx="2"/>
                                    <path d="M9 3h6v3H9zM9 11h6M9 15h6"/>
                                </svg>
                            </a>
                            <span id="tip-orders" role="tooltip" class="tooltip">
                                <span class="block text-sm font-medium">Order Status</span>
                                <span class="block text-xs text-sky-200">View your order history &amp; status</span>
                            </span>
                        </div>

                        <!-- Profile Dropdown -->
                        <div class="group group/tip relative">
                            <button
                                type="button"
                                id="profileBtn"
                                class="icon-btn w-14 border-white aria-[current=page]:bg-tip"
                                aria-haspopup="true"
                                aria-expanded="false"
                                aria-label="My Account"
                                aria-describedby="tip-account"
                                <?= $currentPage === 'account' ? 'aria-current="page"' : '' ?>
                            >
                                <svg
                                    width="24"
                                    height="24"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.6"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <circle cx="12" cy="8" r="4"/>
                                    <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>
                                </svg>
                            </button>
                            <span
                                id="tip-account"
                                role="tooltip"
                                class="tooltip group-data-open:hidden"
                            >
                                <span class="block text-sm font-medium">My Account</span>
                                <span class="block text-xs text-sky-200">View your account details</span>
                            </span>
                            <div
                                class="invisible absolute right-0 top-12.5 z-10 min-w-35 -translate-y-1.5 rounded-lg bg-white p-1.5 opacity-0 shadow-xl transition-all duration-200 group-data-open:visible group-data-open:translate-y-0 group-data-open:opacity-100"
                            >
                                <a
                                    href="/pages/account.php"
                                    class="block w-full rounded-md px-3 py-2 text-left text-[15px] font-medium text-slate-800 transition-colors hover:bg-slate-100"
                                >My Account</a>
                                <button
                                    type="button"
                                    id="logoutBtn"
                                    class="w-full cursor-pointer rounded-md px-3 py-2 text-left text-[15px] font-medium text-slate-800 transition-colors hover:bg-slate-100"
                                >Logout</button>
                            </div>
                        </div>

                        <!-- Desktop Order Button -->
                        <?php if ($showOrderButton): ?>
                            <a
                                href="/pages/order-form.php"
                                data-order
                                class="btn btn-cyan px-3 py-1.75 text-[15px] sm:px-4.5 sm:text-lg whitespace-nowrap"
                            >Order Now</a>
                        <?php endif; ?>
                    </nav>
                <?php endif; ?>
            </div>

            <!-- Mobile Hamburger Button Toggle -->
            <button
                type="button"
                id="mobileMenuBtn"
                class="grid size-10 place-items-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white focus:outline-none sm:hidden transition-colors"
                aria-label="Toggle navigation menu"
                aria-expanded="false"
            >
                <svg id="menuIconHamburger" class="size-6 block" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="3" y1="6" x2="21" y2="6"/>
                    <line x1="3" y1="12" x2="21" y2="12"/>
                    <line x1="3" y1="18" x2="21" y2="18"/>
                </svg>
                <svg id="menuIconClose" class="size-6 hidden" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
            </button>
        </div>

        <!-- Mobile Dropdown Menu Content -->
        <div
            id="mobileMenu"
            class="hidden pb-5 pt-3 border-t border-slate-800/80 sm:hidden"
            data-open="false"
        >
            <?php if (!$isCustomerLoggedIn): ?>
                <nav class="flex flex-col gap-2.5" aria-label="Mobile Navigation">
                    <a
                        href="/pages/login.php"
                        class="btn btn-cyan w-full rounded-lg py-2.5 text-center text-sm font-semibold"
                    >Login</a>
                    <a
                        href="/pages/signup.php"
                        class="btn btn-outline w-full rounded-lg py-2.5 text-center text-sm font-semibold"
                    >Sign Up</a>
                </nav>
            <?php else: ?>
                <nav class="flex flex-col gap-1 text-slate-200" aria-label="Mobile Navigation">
                    <a
                        href="/pages/time-remaining.php"
                        class="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
                    >
                        <svg class="size-5 text-cyan-400 shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>
                        </svg>
                        Time Remaining
                    </a>
                    <a
                        href="/pages/order-status.php"
                        class="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
                    >
                        <svg class="size-5 text-cyan-400 shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h6"/>
                        </svg>
                        Order Status
                    </a>
                    <a
                        href="/pages/account.php"
                        class="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
                    >
                        <svg class="size-5 text-cyan-400 shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>
                        </svg>
                        My Account
                    </a>
                    <button
                        type="button"
                        id="mobileLogoutBtn"
                        class="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium text-red-400 transition-colors hover:bg-slate-800 hover:text-red-300 cursor-pointer"
                    >
                        <svg class="size-5 shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
                        </svg>
                        Logout
                    </button>

                    <?php if ($showOrderButton): ?>
                        <div class="pt-2">
                            <a
                                href="/pages/order-form.php"
                                data-order
                                class="btn btn-cyan block w-full rounded-lg py-2.5 text-center text-sm font-semibold"
                            >Order Now</a>
                        </div>
                    <?php endif; ?>
                </nav>
            <?php endif; ?>
        </div>
    </div>
</header>

<?php if ($hasOverdueRental): ?>
    <div
        id="overdue-warning"
        role="alert"
        style="
            background:#b91c1c;
            color:#fff;
            padding:14px 20px;
        "
    >
        <div
            class="wrap"
            style="
                display:flex;
                align-items:flex-start;
                gap:12px;
            "
        >
            <span aria-hidden="true">⚠</span>

            <div>
                <strong>
                    <?= $orderBlockReason === 'overdue' ? 'You have an overdue rental!' : 'You have an unpaid late fee!' ?>
                </strong>

                <p style="margin:4px 0 8px">
                        <?= htmlspecialchars($orderBlockedMessage, ENT_QUOTES, 'UTF-8') ?>
                </p>

                <a
                    href="/pages/time-remaining.php"
                    style="
                        color:#fff;
                        font-weight:600;
                        text-decoration:underline;
                    "
                >
                    View Time Remaining
                </a>
            </div>
        </div>
    </div>
<?php endif; ?>

<?php if ($isCustomerLoggedIn): ?>
<div
    id="overdue-order-modal"
    class="overdue-modal"
    role="dialog"
    aria-modal="true"
    aria-labelledby="overdue-modal-title"
    aria-describedby="overdue-modal-description"
    aria-hidden="true"
>
    <div class="overdue-modal-card">
        <div class="overdue-modal-icon">
            <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <path d="M12 3 2 21h20L12 3Z"/>
                <path d="M12 9v5"/>
                <path d="M12 17h.01"/>
            </svg>
        </div>

        <h2 id="overdue-modal-title" class="overdue-modal-title">
            <?= $orderBlockReason === 'unpaid_late_fee' ? 'Unpaid Late Fee' : 'Rental Overdue' ?>
        </h2>

        <p id="overdue-modal-description" class="overdue-modal-description">
                <?= htmlspecialchars($orderBlockedMessage, ENT_QUOTES, 'UTF-8') ?>
        </p>

        <div class="overdue-modal-actions">
            <button
                type="button"
                id="overdue-modal-cancel"
                class="overdue-modal-cancel"
            >
                Cancel
            </button>

            <a
                href="/pages/time-remaining.php"
                class="overdue-modal-primary"
            >
                Time Remaining
            </a>
        </div>
    </div>
</div>

<script>
(() => {
    "use strict";

    const blocked = <?= $hasOverdueRental ? 'true' : 'false' ?>;
    const showFlash = <?= $orderBlockedFlash ? 'true' : 'false' ?>;

    const modal = document.getElementById(
        "overdue-order-modal"
    );

    const cancelButton = document.getElementById(
        "overdue-modal-cancel"
    );

    let previousFocus = null;

    function openModal() {
        if (!modal || modal.hasAttribute("data-open")) {
            return;
        }

        previousFocus = document.activeElement;

        modal.setAttribute("data-open", "");
        modal.setAttribute("aria-hidden", "false");

        document.body.style.overflow = "hidden";
        cancelButton.focus();
    }

    function closeModal() {
        if (!modal) return;

        modal.removeAttribute("data-open");
        modal.setAttribute("aria-hidden", "true");

        document.body.style.overflow = "";
        previousFocus?.focus();
    }

    cancelButton?.addEventListener(
        "click",
        closeModal
    );

    modal?.addEventListener("click", event => {
        if (event.target === modal) {
            closeModal();
        }
    });

    document.addEventListener("keydown", event => {
        if (!modal?.hasAttribute("data-open")) {
            return;
        }

        if (event.key === "Escape") {
            event.preventDefault();
            closeModal();
        }

        if (event.key === "Tab") {
            const primary = modal.querySelector(
                ".overdue-modal-primary"
            );

            if (
                event.shiftKey &&
                document.activeElement === cancelButton
            ) {
                event.preventDefault();
                primary.focus();
            } else if (
                !event.shiftKey &&
                document.activeElement === primary
            ) {
                event.preventDefault();
                cancelButton.focus();
            }
        }
    });

    if (blocked) {
        document.addEventListener("click", event => {
            const link = event.target.closest("a[href]");
            if (!link) return;

            const url = new URL(link.href, location.href);

            if (
                url.origin === location.origin &&
                url.pathname === "/pages/order-form.php"
            ) {
                event.preventDefault();
                event.stopImmediatePropagation();
                openModal();
            }
        }, true);
    }

    if (showFlash) {
        if (document.readyState === "loading") {
            document.addEventListener(
                "DOMContentLoaded",
                openModal,
                { once: true }
            );
        } else {
            openModal();
        }
    }
})();
</script>
<?php endif; ?>
