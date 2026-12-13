<?php
/**
 * @file index.php
 * @description Dokumentasi inline untuk file index.php
 * 
 * Catatan: Kode asli dipertahankan 100%, hanya ditambahkan dokumentasi komentar inline.
 * @author NovaPS Team
 * @version 1.0.0
 */

declare(strict_types=1);

require_once __DIR__ . '/../app/includes/bootstrap.php';
require_once __DIR__ . '/../app/functions/devices.php';

$devices = [];
$unitsMessage = '';
$deviceLoadFailed = false;

try {
    $devices = get_devices($pdo);

    if (empty($devices)) {
        $unitsMessage = 'No units are listed yet';
    }
} catch (PDOException $e) {
    error_log('Homepage device error' . $e->getMessage());
    $deviceLoadFailed = true;
    $unitsMessage = 'Unable to load units. Please try again shortly';
}

$unitSummary = [];

foreach(['PS3', 'PS4'] as $category) {
    $units = array_filter(
        $devices,
        fn(array $device): bool => $device['category'] === $category);

    $availableUnits = array_filter(
        $units,
        fn(array $device): bool => $device['status'] === 'Available' && !$device['is_rented']);

    $prices = array_column($units, 'price_per_day');

    $priceLabel = '—';

    if (!empty($prices)) {
        $lowestPrice = min($prices);
        $differentPrices = min($prices) !== max($prices);

        $priceLabel = ($differentPrices ? 'From ' : '')
            . 'Rp'
            . number_format($lowestPrice, 0, ',', '.');
    }

    $stockCount = count($availableUnits);

    $stockColor = $stockCount === 0 
        ? '#dc2626'
        : ($stockCount <= 5 ? '#f97316' : '#16a34a');

    $unitSummary[$category] = [
        'stock' => count($availableUnits),
        'stock_label' => $deviceLoadFailed ? 'Unable to load' : 'Available now: ' . $stockCount,
        'stock_color' => $deviceLoadFailed ? '#64748b' : $stockColor,
        'price_label' => $priceLabel,
    ];
}
?>

<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1"/>
    <title>NovaPS - PlayStation Rental</title>
    <link rel="icon" type="image/svg+xml" href="/assets/img/favicon.svg">
    <link rel="preconnect" href="https://fonts.googleapis.com"/>
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Poppins:wght@600;700&display=swap" rel="stylesheet"/>
    <link rel="stylesheet" href="<?= asset('/assets/css/tailwind.css') ?>"/>
    <script src="/assets/js/shared/session.js"></script>
    <script src="/assets/js/shared/api.js" data-api-base="/api" defer></script>

    <?php require __DIR__ . '/../app/partials/popup-assets.php'; ?>
    
    <script src="<?= asset('/assets/js/shared/navbar.js') ?>" defer></script>
    <script src="<?= asset('/assets/js/index.js') ?>" defer></script>
</head>
<body class="bg-white text-slate-800">

<?php require __DIR__ . '/../app/partials/navbar.php'; ?>

<!-- Hero -->
<section id="hero" class="relative overflow-hidden bg-indigo-950 pb-26.5 pt-28 text-white max-sm:py-18"
         style="padding-top: 80px; padding-bottom: 80px;">
    <!-- Background crossfade layers: only these fade, content stays put -->
    <div id="heroBgA" style="position:absolute; inset:0; z-index:0; background-size:cover; background-position:center; opacity:1; transition:opacity 2s ease-in-out;"></div>
    <div id="heroBgB" style="position:absolute; inset:0; z-index:0; background-size:cover; background-position:center; opacity:0; transition:opacity 2s ease-in-out;"></div>
    <!-- Subtle Tech Pattern Overlay -->
    <div class="absolute inset-0 opacity-[0.05] pointer-events-none"
         style="background-image: radial-gradient(#fff 0.5px, transparent 0.5px); background-size: 24px 24px; z-index:1;"></div>

    <script>
        const images = [
            '/assets/img/hero-bg.jpg',
            '/assets/img/hero-slide-1.jpg',
            '/assets/img/hero-slide-2.jpg',
            '/assets/img/hero-slide-4.jpg',
            '/assets/img/hero-slide-5.jpg'
        ];
        let currentIdx = 0;
        let usingA = true;
        const bgA = document.getElementById('heroBgA');
        const bgB = document.getElementById('heroBgB');

        function bgUrl(img) {
            return 'linear-gradient(to right, rgba(30, 27, 75, 0.95) 0%, rgba(30, 27, 75, 0.8) 50%, rgba(30, 27, 75, 0.4) 100%), url("' + img + '")';
        }

        function changeHeroBg() {
            currentIdx = (currentIdx + 1) % images.length;
            const nextUrl = bgUrl(images[currentIdx]);

            // Crossfade: only the background layers fade, section content stays opaque
            if (usingA) {
                bgB.style.backgroundImage = nextUrl;
                bgA.style.opacity = 0;
                bgB.style.opacity = 1;
            } else {
                bgA.style.backgroundImage = nextUrl;
                bgB.style.opacity = 0;
                bgA.style.opacity = 1;
            }
            usingA = !usingA;
        }

        // Initialize layer A with first image
        bgA.style.backgroundImage = bgUrl(images[0]);
        setInterval(changeHeroBg, 5000);
    </script>


    <div class="wrap relative z-10">
        <div class="grid grid-cols-1 items-start gap-8
            min-[901px]:grid-cols-[minmax(0,1.5fr)_minmax(0,0.85fr)]
            min-[901px]:gap-10
            min-[901px]:items-center">

            <!-- Hero Content -->
            <div class="min-w-0">
                <h1 class="mb-3.5 font-display text-5xl font-bold
                           leading-[1.3] max-md:text-4xl"
                    style="text-shadow: 0 4px 12px rgba(0,0,0,0.5);">
                    Rent your PS now,<br/>And Enjoy the Game!
                </h1>

                <p class="mb-6 max-w-180 text-xl">
                    NovaPS is a PlayStation rental shop that offers
                    PS3 and PS4 consoles and has a large selection
                    of games you can play with friends.
                </p>

                <div class="flex flex-wrap gap-6">
                    <a
                        href="/pages/order-form.php"
                        data-order
                        class="btn btn-cyan">
                        Order Now
                    </a>

                    <a href="#steps" class="btn btn-outline">
                        How to order
                    </a>
                </div>
            </div>

            <!-- Location Card -->
            <aside class="w-full max-w-full justify-self-stretch
                    overflow-hidden rounded-2xl bg-white p-3
                    text-slate-800
                    shadow-[0_12px_30px_rgba(0,0,0,0.18)]
                    min-[901px]:max-w-95
                    min-[901px]:justify-self-end">

                <iframe
                    title="Sewa.Psmalang Store Location"
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3951.649629990741!2d112.60829389999999!3d-7.9316133!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2e78830045c8b25d%3A0x98cace39ba6d2244!2sSewa.Psmalang%20By%20MODERATE%20ENTERTAIN!5e0!3m2!1sid!2sid!4v1795484241743!5m2!1sid!2sid"
                    class="block h-55 w-full rounded-[10px] border-0"
                    loading="lazy"
                    allowfullscreen
                    referrerpolicy="strict-origin-when-cross-origin">
                </iframe>

                <div class="px-2 pb-2 pt-4">
                    <h2 class="font-display text-lg font-bold">
                        Our Location
                    </h2>

                    <p class="mt-1 text-sm text-slate-500">
                        Sewa.Psmalang By MODERATE ENTERTAIN
                    </p>

                    <a
                        href="https://www.google.com/maps/search/?api=1&amp;query=Sewa.Psmalang%20By%20MODERATE%20ENTERTAIN"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="mt-4 block rounded-lg bg-indigo-600
                               px-4 py-3 text-center text-sm
                               font-semibold text-white
                               transition-colors hover:bg-indigo-700">
                        Get Directions
                    </a>
                </div>
            </aside>

        </div>
    </div>
</section>

<!-- Why choose us -->
<section class="bg-slate-800 pb-16 pt-15.5 text-white relative overflow-hidden">
    <!-- Background gaming: gradient + dot-grid + slash stripes + PS symbols + halftone dots -->
    <div aria-hidden="true" style="position:absolute; inset:0; z-index:0; pointer-events:none; background: linear-gradient(120deg, #0b1226 0%, #172554 48%, #2e1065 100%);"></div>
    <div aria-hidden="true" style="position:absolute; inset:0; z-index:0; pointer-events:none; opacity:0.35; background-image: radial-gradient(rgba(255,255,255,0.13) 1px, transparent 1.6px); background-size:22px 22px;"></div>
    <svg aria-hidden="true" style="position:absolute; top:16px; right:24px; z-index:0; pointer-events:none;" width="170" height="80" viewBox="0 0 170 80" fill="none">
        <path d="M20 72L75 8M45 72L100 8M70 72L125 8" stroke="rgba(255,255,255,0.18)" stroke-width="6" stroke-linecap="round"/>
    </svg>
    <svg aria-hidden="true" style="position:absolute; bottom:12px; left:24px; z-index:0; pointer-events:none;" width="170" height="80" viewBox="0 0 170 80" fill="none">
        <path d="M20 72L75 8M45 72L100 8M70 72L125 8" stroke="rgba(129,140,248,0.22)" stroke-width="6" stroke-linecap="round"/>
    </svg>
    <div aria-hidden="true" style="position:absolute; bottom:0; right:0; width:260px; height:150px; z-index:0; pointer-events:none; opacity:0.5; background-image: radial-gradient(rgba(129,140,248,0.4) 2px, transparent 2.6px); background-size:14px 14px;"></div>
    <svg aria-hidden="true" style="position:absolute; top:52px; right:215px; z-index:0; pointer-events:none;" width="64" height="58" viewBox="0 0 64 58" fill="none">
        <polygon points="32,6 58,52 6,52" stroke="rgba(52,211,153,0.30)" stroke-width="3" stroke-linejoin="round"/>
    </svg>
    <svg aria-hidden="true" style="position:absolute; top:108px; right:-28px; z-index:0; pointer-events:none;" width="88" height="88" viewBox="0 0 88 88" fill="none">
        <circle cx="44" cy="44" r="36" stroke="rgba(248,113,113,0.22)" stroke-width="3"/>
    </svg>
    <svg aria-hidden="true" style="position:absolute; bottom:64px; left:-16px; z-index:0; pointer-events:none;" width="60" height="60" viewBox="0 0 60 60" fill="none">
        <rect x="10" y="10" width="40" height="40" stroke="rgba(244,114,182,0.22)" stroke-width="3" transform="rotate(12 30 30)"/>
    </svg>
    <svg aria-hidden="true" style="position:absolute; bottom:18px; right:52px; z-index:0; pointer-events:none;" width="56" height="56" viewBox="0 0 56 56" fill="none">
        <path d="M12 12L44 44M44 12L12 44" stroke="rgba(96,165,250,0.28)" stroke-width="3" stroke-linecap="round"/>
    </svg>
    <div class="wrap relative z-10">
        <h2 class="mb-10 font-display text-[44px] font-bold max-md:text-4xl">
            Why choose us?
        </h2>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div
                    class="group min-h-41.25 rounded-lg bg-slate-700 px-4 py-8 text-center font-display text-xl font-semibold leading-snug transition-colors duration-200 hover:bg-slate-600"
            >
                <svg
                        class="mx-auto mb-4 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110"
                        width="36"
                        height="36"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#fff"
                        stroke-width="1.2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                >
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M12 6v6l4 2"/>
                </svg>
                Booking 24/7
            </div>
            <div
                    class="group min-h-41.25 rounded-lg bg-slate-700 px-4 py-8 text-center font-display text-xl font-semibold leading-snug transition-colors duration-200 hover:bg-slate-600"
            >
                <svg
                        class="mx-auto mb-4 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110"
                        width="36"
                        height="36"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#fff"
                        stroke-width="1.2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                >
                    <path d="M12 2l3 3-3 3-3-3z"/>
                    <path d="M12 16l3 3-3 3-3-3z"/>
                    <path d="M2 12l3-3 3 3-3 3z"/>
                    <path d="M16 12l3-3 3 3-3 3z"/>
                </svg>
                A large collection of games
            </div>
            <div
                    class="group min-h-41.25 rounded-lg bg-slate-700 px-4 py-8 text-center font-display text-xl font-semibold leading-snug transition-colors duration-200 hover:bg-slate-600"
            >
                <svg
                        class="mx-auto mb-4 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110"
                        width="36"
                        height="36"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#fff"
                        stroke-width="1.2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                >
                    <circle cx="5.5" cy="17.5" r="3.5"/>
                    <circle cx="18.5" cy="17.5" r="3.5"/>
                    <path d="M5.5 17.5L9 10h4l5.5 7.5M9 10L10.5 6h3l-1.5 4M6 17.5h12.5M17 6h3l-1.5 11.5"/>
                </svg>
                Affordable delivery charges
            </div>
            <div
                    class="group min-h-41.25 rounded-lg bg-slate-700 px-4 py-8 text-center font-display text-xl font-semibold leading-snug transition-colors duration-200 hover:bg-slate-600"
            >
                <svg
                        class="mx-auto mb-4 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110"
                        width="36"
                        height="36"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#fff"
                        stroke-width="1.2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                >
                    <rect x="3" y="3" width="7" height="7" rx="1"/>
                    <rect x="14" y="3" width="7" height="7" rx="1"/>
                    <rect x="3" y="14" width="7" height="7" rx="1"/>
                    <path d="M14 14h2v2h-2zM19 14h2M14 19h2M18 18h3v3"/>
                </svg>
                QRIS payments are available
            </div>
        </div>
    </div>
</section>

<!-- Steps -->
<section id="steps" class="bg-white pb-12.5 pt-14 relative overflow-hidden">
    <!-- Background gaming: gradient + dot-grid + slash stripes + PS symbols + halftone dots -->
    <div aria-hidden="true" style="position:absolute; inset:0; z-index:0; pointer-events:none; background: linear-gradient(120deg, #0b1226 0%, #172554 48%, #2e1065 100%); opacity:0.08;"></div>
    <div aria-hidden="true" style="position:absolute; inset:0; z-index:0; pointer-events:none; opacity:0.18; background-image: radial-gradient(rgba(0,0,0,0.06) 1px, transparent 1.6px); background-size:22px 22px;"></div>
    <svg aria-hidden="true" style="position:absolute; top:24px; right:32px; z-index:0; pointer-events:none;" width="170" height="80" viewBox="0 0 170 80" fill="none">
        <path d="M20 72L75 8M45 72L100 8M70 72L125 8" stroke="rgba(0,0,0,0.12)" stroke-width="6" stroke-linecap="round"/>
    </svg>
    <svg aria-hidden="true" style="position:absolute; bottom:20px; left:32px; z-index:0; pointer-events:none;" width="170" height="80" viewBox="0 0 170 80" fill="none">
        <path d="M20 72L75 8M45 72L100 8M70 72L125 8" stroke="rgba(99,102,241,0.14)" stroke-width="6" stroke-linecap="round"/>
    </svg>
    <div aria-hidden="true" style="position:absolute; bottom:0; right:0; width:260px; height:150px; z-index:0; pointer-events:none; opacity:0.35; background-image: radial-gradient(rgba(99,102,241,0.25) 2px, transparent 2.6px); background-size:14px 14px;"></div>
    <svg aria-hidden="true" style="position:absolute; top:60px; right:220px; z-index:0; pointer-events:none;" width="64" height="58" viewBox="0 0 64 58" fill="none">
        <polygon points="32,6 58,52 6,52" stroke="rgba(16,185,129,0.22)" stroke-width="3" stroke-linejoin="round"/>
    </svg>
    <svg aria-hidden="true" style="position:absolute; top:116px; right:-36px; z-index:0; pointer-events:none;" width="88" height="88" viewBox="0 0 88 88" fill="none">
        <circle cx="44" cy="44" r="36" stroke="rgba(239,68,68,0.18)" stroke-width="3"/>
    </svg>
    <svg aria-hidden="true" style="position:absolute; bottom:72px; left:-24px; z-index:0; pointer-events:none;" width="60" height="60" viewBox="0 0 60 60" fill="none">
        <rect x="10" y="10" width="40" height="40" stroke="rgba(236,72,153,0.18)" stroke-width="3" transform="rotate(12 30 30)"/>
    </svg>
    <svg aria-hidden="true" style="position:absolute; bottom:26px; right:60px; z-index:0; pointer-events:none;" width="56" height="56" viewBox="0 0 56 56" fill="none">
        <path d="M12 12L44 44M44 12L12 44" stroke="rgba(147,197,253,0.22)" stroke-width="3" stroke-linecap="round"/>
    </svg>
    <div class="wrap relative z-10">
        <h2 class="mb-10 font-display text-[44px] font-bold max-md:text-4xl">
            3 Easy Step Order
        </h2>
        <div
                class="flex flex-col items-center gap-4 px-2.5 md:flex-row md:items-start md:justify-between"
        >
            <div class="w-45 text-center font-display text-xl font-semibold">
                <div
                        class="mx-auto mb-2 grid size-16 place-items-center rounded-full bg-indigo-500 text-[32px] text-white"
                >
                    1
                </div>
                Select a Unit &amp; Schedule
            </div>
            <svg
                    class="mt-2 hidden shrink-0 text-slate-800 md:block"
                    width="124"
                    height="44"
                    viewBox="0 0 124 44"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.3"
                    aria-hidden="true"
            >
                <path d="M0 22h122M101 1l21 21-21 21"/>
            </svg>
            <svg
                    class="shrink-0 text-slate-800 md:hidden"
                    width="44"
                    height="56"
                    viewBox="0 0 44 56"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.3"
                    aria-hidden="true"
            >
                <path d="M22 0v54M1 33l21 21 21-21"/>
            </svg>
            <div class="w-45 text-center font-display text-xl font-semibold">
                <div
                        class="mx-auto mb-2 grid size-16 place-items-center rounded-full bg-indigo-500 text-[32px] text-white"
                >
                    2
                </div>
                Fill the Form &amp; Pay
            </div>
            <svg
                    class="mt-2 hidden shrink-0 text-slate-800 md:block"
                    width="124"
                    height="44"
                    viewBox="0 0 124 44"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.3"
                    aria-hidden="true"
            >
                <path d="M0 22h122M101 1l21 21-21 21"/>
            </svg>
            <svg
                    class="shrink-0 text-slate-800 md:hidden"
                    width="44"
                    height="56"
                    viewBox="0 0 44 56"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.3"
                    aria-hidden="true"
            >
                <path d="M22 0v54M1 33l21 21 21-21"/>
            </svg>
            <div class="w-45 text-center font-display text-xl font-semibold">
                <div
                        class="mx-auto mb-2 grid size-16 place-items-center rounded-full bg-indigo-500 text-[32px] text-white"
                >
                    3
                </div>
                The PS will be delivered
            </div>
        </div>
    </div>
</section>

<!-- Unit options (both cards stretch to the same height) -->
<section id="units" class="relative overflow-hidden pb-8 pt-9.5"
         style="padding-top: 80px; padding-bottom: 80px;">
    <!-- Background crossfade layers: 5 popular game wallpapers, blended smoothly -->
    <div id="unitsBgA" style="position:absolute; inset:0; z-index:0; background-size:cover; background-position:center; opacity:1; transition:opacity 2s ease-in-out;"></div>
    <div id="unitsBgB" style="position:absolute; inset:0; z-index:0; background-size:cover; background-position:center; opacity:0; transition:opacity 2s ease-in-out;"></div>
    <script>
        const unitsImages = [
            '/assets/img/unit-pes.jpg',
            '/assets/img/unit-gta5.jpg',
            '/assets/img/unit-naruto.jpg',
            '/assets/img/unit-re4.jpg',
            '/assets/img/unit-tekken7.jpg'
        ];
        let unitsIdx = 0;
        let unitsUsingA = true;
        const unitsBgA = document.getElementById('unitsBgA');
        const unitsBgB = document.getElementById('unitsBgB');

        function unitsBgUrl(img) {
            return 'linear-gradient(to right, rgba(248, 250, 252, 0.95) 0%, rgba(248, 250, 252, 0.8) 50%, rgba(248, 250, 252, 0.55) 100%), url("' + img + '")';
        }

        function changeUnitsBg() {
            unitsIdx = (unitsIdx + 1) % unitsImages.length;
            const nextUrl = unitsBgUrl(unitsImages[unitsIdx]);

            if (unitsUsingA) {
                unitsBgB.style.backgroundImage = nextUrl;
                unitsBgA.style.opacity = 0;
                unitsBgB.style.opacity = 1;
            } else {
                unitsBgA.style.backgroundImage = nextUrl;
                unitsBgB.style.opacity = 0;
                unitsBgA.style.opacity = 1;
            }
            unitsUsingA = !unitsUsingA;
        }

        unitsBgA.style.backgroundImage = unitsBgUrl(unitsImages[0]);
        setInterval(changeUnitsBg, 5000);
    </script>
    <div class="absolute inset-0 opacity-[0.05] pointer-events-none"
         style="background-image: radial-gradient(#fff 0.5px, transparent 0.5px); background-size: 24px 24px; z-index:1;"></div>
    <div class="wrap relative z-10">
        <h2 class="text-center font-display text-5xl font-bold max-md:text-4xl">
            Unit Options &amp; Prices
        </h2>
        <p
                id="unitsMessage"
                role="status"
                aria-live="polite"
                class="mt-3 text-center text-sm text-slate-500"
        ><?= htmlspecialchars($unitsMessage) ?></p>
        <div
                class="mt-1 grid grid-cols-[minmax(0,340px)] items-stretch justify-center gap-7 md:grid-cols-[repeat(2,340px)]"
        >
            <!-- PS3 card container with hover effect -->
            <article
                    class="group relative rounded-[10px] border border-slate-200 bg-white p-6 shadow-sm"
                    style="box-shadow: 0 1px 2px rgba(0,0,0,0.05); transition: box-shadow 0.2s cubic-bezier(0.2,0.9,0.3,1.2);"
                    onmouseover="this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1), 0 0 0 1px rgba(99,102,241,0.1)'"
                    onmouseout="this.style.boxShadow='0 1px 2px rgba(0,0,0,0.05)'"
            >
                <div class="flex justify-between text-[15px]">
                    <strong class="font-semibold text-black">PS3</strong
                    ><span data-stock="ps3" style="color: <?= $unitSummary['PS3']['stock_color'] ?>"><?= htmlspecialchars($unitSummary['PS3']['stock_label']) ?></span>
                </div>
                <p class="mb-4.5 mt-9 font-display text-[32px] font-bold text-black">
                    <span data-price="ps3"><?= htmlspecialchars($unitSummary['PS3']['price_label']) ?></span>
                    <small class="font-sans text-base font-normal text-slate-500">
                        /day
                    </small>
                </p>
                <ul class="grid gap-1 text-[15px]">
                    <li class="feature">1 PlayStation console + 2 controller</li>
                    <li class="feature">A large collection of games</li>
                    <li class="feature">HDMI Cable</li>
                </ul>
                <details
                        class="group/games mt-4 w-fit rounded-xl open:w-full open:bg-slate-200 open:px-1.5 open:pb-4 open:pt-1.5"
                >
                    <summary
                            class="cursor-pointer list-none rounded-md bg-slate-200 px-4.5 py-0.75 text-[15px] text-slate-500 transition-colors hover:bg-slate-300 group-open/games:bg-transparent group-open/games:p-0 group-open/games:pb-1.5 group-open/games:hover:bg-transparent [&::-webkit-details-marker]:hidden"
                    >
                        See all game
                    </summary>
                    <ol
                            class="list-decimal pl-8.5 text-[13px] leading-[1.55] text-slate-500"
                    >
                        <li>PES Update Terbaru</li>
                        <li>WWE 2K17 FULL CHARACTER</li>
                        <li>GTA SAN ANDREAS</li>
                        <li>ASSASIN CREED ROGUE</li>
                        <li>GRID AUTO SPORT</li>
                        <li>NASCAR 2014</li>
                        <li>CALL OF DUTY GHOST</li>
                        <li>NEED FOR SPEED RIVAL</li>
                        <li>ANGRY BIRD TRILOGY</li>
                        <li>DEAD ISLAND RIPTIDE</li>
                        <li>FIFA STREET</li>
                        <li>THE AMAZING SPIDERMAN</li>
                        <li>RED DEAD REDEMPTION UNDEAD</li>
                        <li>THE SIMS 3</li>
                        <li>MONOPOLY STREET</li>
                        <li>RESIDENT EVIL 5 GOLD EDITION</li>
                        <li>SAINT ROW 2</li>
                        <li>TIME CRYSIS 4</li>
                        <li>LITTLE BIG PLANET 3</li>
                        <li>GOD OF WAR 3</li>
                        <li>KILLZONE 3 MULTIPLAYER</li>
                        <li>GUNDAM MUSOU 3</li>
                        <li>KAMEN RIDER BATTRIDE</li>
                        <li>TEKKEN 6</li>
                        <li>FIFA 19</li>
                        <li>CALL OF DUTY BLACK OPS 3</li>
                        <li>MOTO GP PAMOT 2021</li>
                        <li>F1 2014</li>
                        <li>NARUTO STORM REVOLUTION</li>
                        <li>SNIPER ELITE 3</li>
                        <li>THE EVIL WITHIN</li>
                        <li>WATCH DOG</li>
                        <li>THE WALKING DEAD TELLTALE</li>
                        <li>GTA V</li>
                        <li>DEVIL MAY CRY 4</li>
                        <li>DARK SOULS</li>
                        <li>CARS 2</li>
                        <li>EA SPORT MMA</li>
                        <li>BLUR</li>
                        <li>SONIC &amp; SEGA ALL STAR RACING</li>
                        <li>ARMY OF TWO: THE 40TH DAY</li>
                        <li>TUROK</li>
                        <li>BATTLEFIELD 4</li>
                        <li>NARUTO ULTIMATE NINJA STORM 3</li>
                        <li>NEED FOR SPEED MOST WANTED</li>
                        <li>MINECRAFT PLAYSTATION 3 EDITION</li>
                        <li>FIGHT NIGHT ROUND</li>
                        <li>AFRO SAMURAI</li>
                        <li>TALES OF XILLIA 2</li>
                        <li>SKATE</li>
                    </ol>
                </details>
                <div class="mt-auto pt-6">
                    <a
                            href="/pages/order-form.php?unit=ps3"
                            data-order
                            data-order-unit="ps3"
                            class="btn btn-indigo w-full py-3"
                    >Choose &amp; Rent</a
                    >
                </div>
            </article>

            <!-- PS4 card container with subtle highlight border -->
            <article
                    class="group relative rounded-[10px] border border-slate-200 bg-white p-6 shadow-sm"
                    style="box-shadow: 0 1px 2px rgba(0,0,0,0.05); border-color: rgba(99,102,241,0.2); transition: box-shadow 0.2s cubic-bezier(0.2,0.9,0.3,1.2);"
                    onmouseover="this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1), 0 0 0 1px rgba(99,102,241,0.15)'"
                    onmouseout="this.style.boxShadow='0 1px 2px rgba(0,0,0,0.05)'"
            >
                <div class="flex justify-between text-[15px]">
                    <strong class="font-semibold text-black">PS4</strong
                    ><span data-stock="ps4" style="color:<?= $unitSummary['PS4']['stock_color'] ?>"><?= htmlspecialchars($unitSummary['PS4']['stock_label']) ?></span
                >
                </div>
                <p class="mb-4.5 mt-9 font-display text-[32px] font-bold text-black">
                    <span data-price="ps4"><?= htmlspecialchars($unitSummary['PS4']['price_label']) ?></span>
                    <small class="font-sans text-base font-normal text-slate-500">
                        /day
                    </small>
                </p>
                <ul class="grid gap-1 text-[15px]">
                    <li class="feature">1 PlayStation console + 2 controller</li>
                    <li class="feature">A large collection of games</li>
                    <li class="feature">HDMI Cable</li>
                    <li class="feature">
                        Best display quality &amp; new additional features
                    </li>
                </ul>
                <details
                        class="group/games mt-4 w-fit rounded-xl open:w-full open:bg-slate-200 open:px-1.5 open:pb-4 open:pt-1.5"
                >
                    <summary
                            class="cursor-pointer list-none rounded-md bg-slate-200 px-4.5 py-0.75 text-[15px] text-slate-500 transition-colors hover:bg-slate-300 group-open/games:bg-transparent group-open/games:p-0 group-open/games:pb-1.5 group-open/games:hover:bg-transparent [&::-webkit-details-marker]:hidden"
                    >
                        See all game
                    </summary>
                    <ol
                            class="list-decimal pl-8.5 text-[13px] leading-[1.55] text-slate-500"
                    >
                        <li>A way out</li>
                        <li>COD modern warfare remaster</li>
                        <li>CTR</li>
                        <li>FC update</li>
                        <li>Ghost of tsushima</li>
                        <li>GOW ragnarok</li>
                        <li>GTA 5</li>
                        <li>It takes two</li>
                        <li>Marvels spiderman - miles morales</li>
                        <li>Moto gp 25</li>
                        <li>Naruto ninja storm 4</li>
                        <li>NBA 2K24</li>
                        <li>Overcooked 2</li>
                        <li>PES update</li>
                        <li>RE 4 remake</li>
                        <li>Tekken 7</li>
                    </ol>
                </details>
                <div class="mt-auto pt-6">
                    <a
                            href="/pages/order-form.php?unit=ps4"
                            data-order
                            data-order-unit="ps4"
                            class="btn btn-indigo w-full py-3"
                    >Choose &amp; Rent</a
                    >
                </div>
            </article>
        </div>
    </div>
</section>

<!-- CTA with curved transition and gradient integration -->
<section class="bg-indigo-500 py-16 text-center text-white"
         style="background: linear-gradient(90deg, #6366f1 0%, #9333ea 100%);">
    <div class="wrap">
        <h2 class="mb-4.5 font-display text-5xl font-bold max-md:text-4xl">
            Ready to play? Book Now!
        </h2>
        <a
                href="/pages/order-form.php"
                data-order
                class="btn bg-white px-6.25 py-3.5 font-semibold text-indigo-500 rounded-full"
                style="transition: background-color 0.3s cubic-bezier(0.2,0.9,0.3,1.2), color 0.3s cubic-bezier(0.2,0.9,0.3,1.2);"
                onmouseover="this.style.backgroundColor='#4f46e5'; this.style.color='white';"
                onmouseout="this.style.backgroundColor='white'; this.style.color='#6366f1';"
        >Order Now</a
        >
    </div>
</section>

<?php require __DIR__ . '/../app/partials/footer.php'; ?>

<!-- Login required pop-up -->
<div
        id="loginModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalTitle"
        aria-hidden="true"
        class="group invisible fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-6 opacity-0 transition-all duration-200 data-open:visible data-open:opacity-100"
>
    <div
            class="w-full max-w-95 translate-y-4 scale-95 rounded-xl bg-white px-7 pb-7 pt-8 text-center transition-transform duration-300 ease-[cubic-bezier(.2,.9,.3,1.2)] group-data-open:translate-y-0 group-data-open:scale-100"
    >
        <div
                class="mx-auto mb-3.5 grid size-14 place-items-center rounded-full bg-indigo-100 text-indigo-500"
        >
            <svg
                    width="28"
                    height="28"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
            >
                <rect x="4" y="11" width="16" height="10" rx="2"/>
                <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
            </svg>
        </div>
        <h2 id="modalTitle" class="mb-1.5 font-display text-2xl font-bold">
            Login required
        </h2>
        <p class="mb-5.5 text-slate-500">
            Please log in first before you place an order.
        </p>
        <div class="flex gap-3">
            <button
                    type="button"
                    data-close
                    class="btn btn-ghost flex-1 px-0 py-2.75 text-base"
            >
                Cancel
            </button>
            <a
                    href="/pages/login.php"
                    class="btn btn-indigo flex-1 px-0 py-2.75 text-base"
            >Login</a
            >
        </div>
    </div>
</div>

<!-- Unpaid order pop-up -->
<div
        id="unpaidModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unpaidTitle"
        aria-hidden="true"
        class="group invisible fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-6 opacity-0 transition-all duration-200 data-open:visible data-open:opacity-100"
>
    <div
            class="w-full max-w-100 translate-y-4 scale-95 rounded-xl bg-white px-7 pb-7 pt-8 text-center transition-transform duration-300 ease-[cubic-bezier(.2,.9,.3,1.2)] group-data-open:translate-y-0 group-data-open:scale-100"
    >
        <div
                class="mx-auto mb-3.5 grid size-14 place-items-center rounded-full bg-amber-100 text-amber-600"
        >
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
                <circle cx="12" cy="12" r="10"/>
                <path d="M12 6v6l4 2"/>
            </svg>
        </div>
        <h2 id="unpaidTitle" class="mb-1.5 font-display text-2xl font-bold">
            Complete your payment
        </h2>
        <p class="text-slate-500">
            You still have an unpaid order. Pay before the time runs out,
            otherwise it is canceled automatically and the unit goes back to
            stock.
        </p>
        <p
                id="unpaidCountdown"
                class="mt-4 font-display text-5xl font-bold text-black"
        >
            05:00
        </p>
        <p id="unpaidInfo" class="mb-5 mt-1 text-sm text-slate-500"></p>
        <div class="flex gap-3">
            <button
                    type="button"
                    data-close
                    class="btn btn-ghost flex-1 px-0 py-2.75 text-base"
            >
                Later
            </button>
            <a
                    id="unpaidPay"
                    href="/pages/payment.php"
                    class="btn btn-indigo flex-1 px-0 py-2.75 text-base"
            >Pay Now</a
            >
        </div>
    </div>
</div>
</body>
</html>
