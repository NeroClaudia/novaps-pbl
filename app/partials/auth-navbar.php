<?php
/**
 * @file auth-navbar.php
 * @description Navbar partial untuk halaman autentikasi (Login/Signup).
 * Supports responsive layout dengan mobile hamburger menu toggle.
 *
 * @author NovaPS Team
 * @version 1.1.0
 */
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
                <nav class="flex items-center gap-4" aria-label="Account">
                    <?php if ($authPage === 'account'): ?>
                        <a href="/pages/account.php" class="btn btn-outline rounded px-4.5 py-2 text-[15px] font-semibold whitespace-nowrap">
                            My Account
                        </a>
                    <?php elseif ($authPage === 'signup'): ?>
                        <a
                            href="/pages/login.php"
                            class="btn btn-outline rounded px-4.5 py-2 text-[15px] font-semibold whitespace-nowrap"
                        >Login</a>
                    <?php else: ?>
                        <a
                            href="/pages/signup.php"
                            class="btn btn-outline rounded px-4.5 py-2 text-[15px] font-semibold whitespace-nowrap"
                        >Sign Up</a>
                    <?php endif; ?>
                </nav>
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
            <nav class="flex flex-col gap-2.5" aria-label="Mobile Navigation">
                <?php if ($authPage === 'account'): ?>
                    <a href="/pages/account.php" class="btn btn-outline w-full rounded-lg py-2.5 text-center text-sm font-semibold">
                        My Account
                    </a>
                <?php elseif ($authPage === 'signup'): ?>
                    <a
                        href="/pages/login.php"
                        class="btn btn-cyan w-full rounded-lg py-2.5 text-center text-sm font-semibold"
                    >Login</a>
                <?php else: ?>
                    <a
                        href="/pages/signup.php"
                        class="btn btn-cyan w-full rounded-lg py-2.5 text-center text-sm font-semibold"
                    >Sign Up</a>
                <?php endif; ?>
            </nav>
        </div>
    </div>
</header>
