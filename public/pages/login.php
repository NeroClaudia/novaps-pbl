<?php
/**
 * @file login.php
 * @description Dokumentasi inline untuk file login.php
 * 
 * Catatan: Kode asli dipertahankan 100%, hanya ditambahkan dokumentasi komentar inline.
 * @author NovaPS Team
 * @version 1.0.0
 */
 
declare(strict_types=1);

require_once __DIR__ . '/../../app/includes/bootstrap.php';

$auth = $_SESSION['auth'] ?? null;

$isCustomerLoggedIn = is_array($auth) && ($auth['role'] ?? null) === 'customer' && (int) ($auth['user_id'] ?? 0) > 0;

if ($isCustomerLoggedIn) {
    header('Location: /index.php');
    exit;
}

$authPage = 'login';

?>

<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Login - NovaPS</title>
    <link rel="icon" type="image/svg+xml" href="/assets/img/favicon.svg">
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Poppins:wght@600;700&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="<?= asset('/assets/css/tailwind.css') ?>" />
    <script src="/assets/js/shared/session.js"></script>
    <script src="/assets/js/shared/validation.js" defer></script>
    <script src="<?= asset('/assets/js/login.js') ?>" defer></script>
    <script src="/assets/js/shared/password-toggle.js" defer></script>
    <script src="<?= asset('/assets/js/shared/navbar.js') ?>" defer></script>
  </head>
  <body class="min-h-screen bg-slate-50 text-slate-800">

    <?php require __DIR__ . '/../../app/partials/auth-navbar.php'; ?>
    
      <main class="mx-auto mb-16 mt-6 w-[calc(100%-24px)] max-w-md min-[641px]:mt-15 min-[641px]:w-[calc(100%-32px)]">

          <?php require __DIR__ . '/../../app/partials/back-button.php'; ?>

          <section class="rounded-2xl border border-slate-200 bg-white px-5 py-6 min-[641px]:px-10 min-[641px]:py-9 shadow-[0_12px_32px_rgba(15,23,42,0.06)]">
              <!-- Heading -->
              <h1 class="text-center font-display text-[32px]
                        font-bold leading-[1.3] text-black">
                  Login
              </h1>

              <p class="mb-3.5 mt-1.5 text-center leading-tight">
                  Log in to rent and track your order status
              </p>

              <!-- Login Form -->
              <form id="login-form"
                    class="grid grid-cols-1 gap-y-4 min-[641px]:gap-y-4.5"
                    method="post"
                    novalidate>

                  <!-- Email or Phone Number -->
                  <div data-field class="group/field min-w-0">

                      <label for="identifier"
                            class="mb-1.5 block text-base font-medium">
                          Email or Phone Number
                      </label>

                      <input
                          type="text"
                          id="identifier"
                          name="identifier"
                          autocomplete="username"
                          placeholder="Email or phone number"
                          data-validate="required"
                          class="h-11 w-full rounded-lg
                                border border-slate-200 bg-slate-50
                                px-3.5 text-sm transition-all duration-150
                                hover:border-indigo-300
                                focus:border-indigo-500 focus:bg-white
                                focus:outline-none focus:ring-[3px]
                                focus:ring-indigo-500/20
                                group-data-invalid/field:border-red-600"
                      />

                      <p data-error
                        role="alert"
                        class="mt-0.5 text-[11px] text-red-600 empty:hidden">
                      </p>

                  </div>

                  <!-- Password -->
                  <div data-field class="group/field min-w-0">

                      <label for="password"
                            class="mb-1.5 block text-base font-medium">
                          Password
                      </label>

                      <input
                          type="password"
                          id="password"
                          name="password"
                          autocomplete="current-password"
                          data-validate="required"
                          class="h-11 w-full rounded-lg
                                border border-slate-200 bg-slate-50
                                px-3.5 text-sm transition-all duration-150
                                hover:border-indigo-300
                                focus:border-indigo-500 focus:bg-white
                                focus:outline-none focus:ring-[3px]
                                focus:ring-indigo-500/20
                                group-data-invalid/field:border-red-600"
                      />

                      <p data-error
                        role="alert"
                        class="mt-0.5 text-[11px] text-red-600 empty:hidden">
                      </p>

                  </div>

                  <!-- Forgot Password -->
                  <div class="text-right text-xs">
                      <a href="/pages/forgot-password.php"
                        class="text-blue-600 underline
                                underline-offset-[3px]
                                transition-all duration-150
                                hover:text-blue-700
                                hover:underline-offset-[5px]">
                          Forgot password?
                      </a>
                  </div>

                  <!-- Submit Button -->
                  <button
                      type="submit"
                      class="btn btn-indigo mt-2 h-12
                            w-full p-0 text-lg
                            disabled:cursor-wait
                            disabled:opacity-80
                            disabled:hover:translate-y-0
                            disabled:hover:shadow-none"
                  >
                      Login
                  </button>

              </form>

              <!-- Signup Link -->
              <div class="mt-4 grid gap-1.5 text-center text-xs">
                  <p>
                      Don't have an account?

                      <a href="/pages/signup.php"
                        class="ml-2 text-blue-600 underline
                                underline-offset-[3px]
                                transition-all duration-150
                                hover:text-blue-700
                                hover:underline-offset-[5px]">
                          Sign Up
                      </a>
                  </p>
              </div>
          </section>
      </main>
  </body>
</html>
