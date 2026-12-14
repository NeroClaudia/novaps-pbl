<?php
/**
 * @file receipt.php
 * @description Halaman struk/receipt (Order Receipt) untuk customer NovaPS PlayStation Rental.
 *              Menampilkan detail pesanan: booking code, customer, items, biaya, status pembayaran.
 *              Hanya accessible untuk: Cash (Pending/Paid) atau QRIS (AwaitingVerification/Paid).
 *              Mendukung download receipt dalam format PNG menggunakan html2canvas.
 *              Mendukung pencetakan melalui browser dengan CSS @media print styling.
 *
 * Catatan: Tampilan dan proses download menggunakan satu sumber data
 *          untuk menghindari duplikasi markup dan business logic.
 *
 * @author NovaPS Team
 * @version 1.1.0
 */
declare(strict_types=1);

// Load bootstrap aplikasi (konfigurasi DB, session, helper functions, dsb.)
require_once __DIR__ . '/../../app/includes/bootstrap.php';
// Load fungsi booking (get_customer_booking)
require_once __DIR__ . '/../../app/functions/bookings.php';

// Middleware: Memastikan user sudah login sebagai customer
$auth = require_customer_page();

// Header cache control: private + no-store agar receipt tidak di-cache
header('Cache-Control: private, no-store');
// Security header: prevent MIME type sniffing
header('X-Content-Type-Options: nosniff');

// Ambil booking code dari query parameter ?order=XXXXXXXX
$code = $_GET['order'] ?? '';
$code = is_string($code) ? strtoupper(trim($code)) : '';

// Validasi format: 8 karakter alphanumeric uppercase
if (!preg_match('/^[A-Z0-9]{8}$/', $code)) {
    http_response_code(400);
    exit('Invalid booking code.');
}

try {
    // Ambil detail booking milik customer ini (authorization check di dalam fungsi)
    $booking = get_customer_booking(
        $pdo,
        (int) $auth['user_id'],
        $code
    );
} catch (Throwable $e) {
    // Catch semua error (PDOException, dll), log dan tampilkan generic error
    error_log('Receipt error: ' . $e->getMessage());
    http_response_code(500);
    exit('Unable to load receipt.');
}

// Booking tidak ditemukan / bukan milik user ini
if ($booking === null) {
    http_response_code(404);
    exit('Receipt not found.');
}

$method = $booking['payment_method'];
$status = $booking['payment']['status'];

// Authorization logic untuk receipt access:
// - Cash: status Pending atau Paid
// - QRIS: status AwaitingVerification atau Paid (bukti sudah diupload)
$allowed = (
    $method === 'Cash'
    && in_array($status, ['Pending', 'Paid'], true)
) || (
    $method === 'QRIS'
    && in_array($status, ['AwaitingVerification', 'Paid'], true)
);

if (!$allowed) {
    http_response_code(403);
    exit('Receipt is not available for this order.');
}

/**
 * Helper: Escape HTML untuk output aman (XSS prevention)
 * Menggunakan ENT_SUBSTITUTE untuk handle invalid UTF-8 sequences
 * @param mixed $value
 * @return string
 */
function receiptEscape(mixed $value): string
{
    return htmlspecialchars(
        (string) $value,
        ENT_QUOTES | ENT_SUBSTITUTE,
        'UTF-8'
    );
}

/**
 * Helper: Format uang (Rupiah) tanpa desimal
 * @param float $value
 * @return string
 */
function receiptMoney(float $value): string
{
    return 'Rp' . number_format($value, 0, ',', '.');
}

// Format tanggal order (WIB timezone)
$date = (new DateTimeImmutable($booking['created_at']))
    ->setTimezone(new DateTimeZone('Asia/Jakarta'))
    ->format('d M Y, H:i');

// Cek apakah pre-order (scheduled delivery)
$isPreOrder = $booking['scheduled_at'] !== null;

// Format scheduled delivery untuk display
$scheduledDelivery = $isPreOrder
    ? (new DateTimeImmutable($booking['scheduled_at']))
        ->setTimezone(new DateTimeZone('Asia/Jakarta'))
        ->format('d M Y, H:i') . ' WIB'
    : 'As soon as possible';

// Label status pembayaran untuk display di receipt
$statusLabel = match ($status) {
    'Paid' => 'PAID',
    'AwaitingVerification' => 'WAITING VERIFICATION',
    default => 'PENDING CASH PAYMENT'
};

// Catatan status untuk user
$statusNote = match ($status) {
    'Paid' => 'Payment has been verified by NovaPS.',
    'AwaitingVerification' =>
        'Payment proof received. Awaiting admin verification.',
    default =>
        'Please complete your Cash payment with NovaPS staff.'
};

?>
<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="<?= asset('/assets/css/tailwind.css') ?>">
    <!-- Library html2canvas v1.4.1 disimpan secara lokal untuk menghindari ketergantungan pada CDN eksternal. -->
    <script defer src="<?= asset('/assets/vendor/html2canvas/html2canvas.min.js') ?>"></script>
    <!-- Script untuk menangani proses download receipt -->
    <script defer src="<?= asset('/assets/js/receipt.js') ?>"></script>


    <!-- Pengaturan ukuran halaman khusus receipt.
        Tidak memengaruhi halaman laporan admin. -->
    <style>
        /* Ukuran kertas khusus struk pembayaran */
        @page {
            size: 80mm 180mm;
            margin: 0;
        }

        @page novaps-receipt {
            size: 80mm 180mm;
            margin: 0;
        }

        @media print {
            /* Reset layout halaman website agar tidak
            menghasilkan ruang kosong saat dicetak */
            html,
            body.receipt-page {
                display: block !important;
                width: 80mm !important;
                min-width: 0 !important;
                max-width: 80mm !important;

                height: auto !important;
                min-height: 0 !important;

                margin: 0 !important;
                padding: 0 !important;

                background: white !important;
            }

            /* Menempatkan struk dari bagian atas halaman
            dengan padding internal yang minimal */
            body.receipt-page main.receipt {
                display: block !important;
                position: static !important;
                box-sizing: border-box;

                width: 80mm !important;
                max-width: 80mm !important;

                height: auto !important;
                min-height: 0 !important;

                margin: 0 !important;
                padding: 3mm !important;

                border: none !important;
                border-radius: 0 !important;
                box-shadow: none !important;
            }

            /* Menyembunyikan tombol aksi saat dicetak */
            .receipt-action {
                display: none !important;
            }
        }
    </style>

    <title>Receipt <?= receiptEscape($code) ?> - NovaPS</title>
</head>
<body class="receipt-page bg-slate-100 px-4 py-8
             font-[Arial,sans-serif] text-slate-900
             print:bg-white print:p-0">

<!-- Container receipt sekaligus target capture html2canvas -->
<main
    id="receipt-content"
    data-booking-code="<?= receiptEscape($code) ?>"
    class="receipt mx-auto max-w-107.5
           rounded-[14px] bg-white p-7.5
           shadow-[0_8px_28px_rgba(0,0,0,.07)]">
    <header class="text-center">
        <h1 class="m-0 text-3xl font-bold text-indigo-600">NovaPS</h1>
        <p class="my-1.25 text-xs text-slate-500">PLAYSTATION RENTAL</p>
        <p class="my-1.25 text-xs text-slate-500">ORDER RECEIPT</p>
    </header>

    <div class="receipt-divider"></div>

    <!-- Order Info Rows -->
    <div class="receipt-row">
        <span>Booking Code</span>
        <strong><?= receiptEscape($code) ?></strong>
    </div>

    <div class="receipt-row">
        <span>Order Date</span>

        <span>
            <?= receiptEscape($date) ?> WIB
        </span>
    </div>

    <div class="receipt-row">
        <span>Booking Type</span>

        <span>
            <?= $isPreOrder ? 'Pre-order' : 'Rent Now' ?>
        </span>
    </div>

    <div class="receipt-row">
        <span>Delivery Schedule</span>

        <span>
            <?= receiptEscape($scheduledDelivery) ?>
        </span>
    </div>

    <div class="receipt-row">
        <span>Customer</span>
        <span>
            <?= receiptEscape($booking['customer']['full_name']) ?>
        </span>
    </div>

    <div class="receipt-row">
        <span>Payment Method</span>
        <strong><?= receiptEscape($method) ?></strong>
    </div>

    <div class="receipt-divider"></div>

    <!-- Rental Details Items -->
    <strong>Rental Details</strong>

    <?php foreach ($booking['items'] as $item): ?>
        <div class="receipt-item my-3.5 text-[13px]">
            <div class="receipt-row">
                <strong>
                    <?= receiptEscape($item['device_name']) ?>
                </strong>
                <strong>
                    <?= receiptMoney((float) $item['total_cost']) ?>
                </strong>
            </div>

            <div class="receipt-item-description mt-1.25 text-slate-500">
                <?= (int) $item['duration_days'] ?> day(s)
                ×
                <?= receiptMoney((float) $item['price_per_day']) ?>
            </div>
        </div>
    <?php endforeach; ?>

    <div class="receipt-divider"></div>

    <!-- Cost Breakdown -->
    <div class="receipt-row">
        <span>Rental Subtotal</span>

        <span>
            <?= receiptMoney(
                (float) $booking['rental_subtotal']
            ) ?>
        </span>
    </div>

    <div class="receipt-row">
        <span>Shipping Cost</span>

        <span>
            <?= receiptMoney(
                (float) $booking['shipping_cost']
            ) ?>
        </span>
    </div>

    <!-- Estimated Distance (jika tersedia) -->
    <?php if ($booking['delivery_distance_meters'] !== null): ?>

        <div class="receipt-row text-slate-500">

            <span>Est. Distance</span>

            <span>
                <?= number_format(
                    $booking['delivery_distance_meters'] / 1000,
                    2,
                    '.',
                    ''
                ) ?> km
            </span>

        </div>

    <?php endif; ?>

    <div class="receipt-divider"></div>

    <!-- Total Payment -->
    <div class="receipt-row receipt-total text-lg font-bold">

        <span>TOTAL</span>

        <strong>
            <?= receiptMoney(
                (float) $booking['total_cost']
            ) ?>
        </strong>

    </div>

    <div class="receipt-divider"></div>

    <!-- Status Badge & Note -->
    <div class="receipt-status rounded-lg bg-slate-50 p-3 text-center text-[13px]">
        <strong class="mb-1.25 block"><?= receiptEscape($statusLabel) ?></strong>
        <?= receiptEscape($statusNote) ?>
    </div>

    <p class="receipt-footer my-3 text-center text-xs leading-[1.6] text-slate-500">
        Thank you for choosing NovaPS!
        <br>
        Keep this receipt for your rental records.
    </p>
</main>


<!-- Action Buttons (hidden saat print) -->
<!-- Download receipt dilakukan langsung pada halaman ini
     tanpa redirect ke halaman receipt tambahan. -->
<div class="mx-auto my-5 flex max-w-107.5 justify-center gap-3 print:hidden">

    <!-- Navigasi kembali ke detail pemesanan -->
    <a class="receipt-action bg-white text-slate-700 hover:bg-slate-50" href="/pages/order-detail.php?order=<?= rawurlencode($code) ?>">
        Back to Order
    </a>

    <!-- Tombol download receipt dalam format PNG.
         Event handler dikelola melalui receipt.js. -->
    <button id="download-receipt" class="receipt-action bg-indigo-600 text-white hover:bg-indigo-700" type="button">
        Download Receipt
    </button>

</div>

<!-- Informasi proses download untuk customer.
     aria-live membantu menyampaikan perubahan status
     kepada pengguna screen reader. -->
<p
    id="receipt-download-status"
    class="mx-auto max-w-107.5 text-center text-sm text-slate-500 print:hidden"
    role="status"
    aria-live="polite"
></p>

</body>
</html>