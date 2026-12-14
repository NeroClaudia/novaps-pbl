<?php
/**
 * @file order-detail.php
 * @description Halaman detail pesanan (Order Detail) untuk customer NovaPS PlayStation Rental.
 *              Menampilkan timeline status pesanan, detail booking, item rental, biaya, refund info, dan action buttons.
 *              Mendukung berbagai state: Pending, AwaitingVerification, Paid, Expired, Cancelled, Rejected, serta rental status (Booked, Rented, Overdue, Returned).
 *
 * Catatan: Kode asli dipertahankan 100%, hanya ditambahkan dokumentasi komentar inline.
 * @author NovaPS Team
 * @version 1.0.0
 */

declare(strict_types=1);

// Load bootstrap aplikasi (konfigurasi DB, session, helper functions, dsb.)
require_once __DIR__ . '/../../app/includes/bootstrap.php';
// Load fungsi booking (get_customer_booking, expire_unpaid_bookings, mark_overdue)
require_once __DIR__ . '/../../app/functions/bookings.php';

// Middleware: Memastikan user sudah login sebagai customer
$auth = require_customer_page();

// Header cache control: private + no-store agar halaman detail order tidak di-cache
header('Cache-Control: private, no-store');

// Variabel untuk navbar/active state
$currentPage = 'order-detail';
$showOrderButton = true;

// Ambil booking code dari query parameter ?order=XXXXXXXX
$rawCode = $_GET['order'] ?? null;

// Normalisasi: uppercase + trim, validasi format 8 karakter alphanumeric
$bookingCode = is_string($rawCode)
    ? strtoupper(trim($rawCode))
    : '';

if (!preg_match('/^[A-Z0-9]{8}$/', $bookingCode)) {
    http_response_code(400);
    exit('Invalid booking code.');
}

try {
    // Maintenance: Expire unpaid bookings & mark overdue rentals sebelum load data
    expire_unpaid_bookings($pdo);
    mark_overdue($pdo);

    // Ambil detail booking milik customer ini (authorization check di dalam fungsi)
    $booking = get_customer_booking(
        $pdo,
        (int) $auth['user_id'],
        $bookingCode
    );

    // Booking tidak ditemukan / bukan milik user ini
    if ($booking === null) {
        http_response_code(404);
        exit('Booking not found.');
    }

} catch (Throwable $e) {
    // Catch semua error (PDOException, dll), log dan tampilkan generic error
    error_log('Order Detail Error: ' . $e->getMessage());

    http_response_code(500);
    exit('Unable to load order details.');
}

// ============================================================
// Derived State Calculations (komputasi state turunan untuk UI)
// ============================================================

$status = $booking['payment']['status'];

// Array rental status dari semua item booking
$rentalStatuses = array_column(
    $booking['items'],
    'rental_status'
);

// Flag: apakah ada unit yang overdue
$hasOverdue = in_array(
    'Overdue',
    $rentalStatuses,
    true
);

// Flag: apakah ada unit yang sedang di-rent (Rented)
$hasRented = in_array(
    'Rented',
    $rentalStatuses,
    true
);

// Flag: semua unit sudah returned (semua status Returned)
$allReturned = count($rentalStatuses) > 0
    && count(array_unique($rentalStatuses)) === 1
    && $rentalStatuses[0] === 'Returned';

// Order Timeline Flags
$isQris = $booking['payment_method'] === 'QRIS';

// Terminal states: Expired, Cancelled, Rejected, atau fulfillment Cancelled
$isTerminal = in_array($status, ['Expired', 'Cancelled', 'Rejected'], true) || $booking['fulfillment_status'] === 'Cancelled';

$isPaid = $status === 'Paid';

$isShipped = $isPaid && in_array($booking['fulfillment_status'], ['Shipped', 'Complete'], true);

$isDelivered = $isPaid && $booking['fulfillment_status'] === 'Complete';

$isConfirmed = $isPaid
    && $booking['fulfillment_status'] === 'Confirmed';

$isPreOrder = $booking['scheduled_at'] !== null;

// Format scheduled delivery untuk display
$scheduledDelivery = $isPreOrder
    ? (new DateTimeImmutable($booking['scheduled_at']))
        ->setTimezone(new DateTimeZone('Asia/Jakarta'))
        ->format('d M Y, H:i') . ' WIB'
    : 'As soon as possible';

// Proof submitted: QRIS dan (proof uploaded ATAU status sudah AwaitingVerification/Paid/Rejected)
$proofSubmitted = $isQris && ($booking['payment']['proof_uploaded'] || in_array($status, ['AwaitingVerification', 'Paid', 'Rejected'], true));

// Butuh bantuan payment: terminal state DAN QRIS
$needsPaymentAssistance =
    $isTerminal && $isQris;

// Refund info dari payment data
$refundStatus = $booking['payment']['refund_status'] ?? 'NotRequired';

$refundAmount =
    $booking['payment']['refund_amount'] ?? null;

// Label refund status untuk display
$refundLabel = match ($refundStatus) {
    'UnderReview' => 'Under Review',
    'Pending' => 'Pending Refund',
    'Refunded' => 'Refunded',
    default => 'Not Required'
};

// Pesan refund untuk user
$refundMessage = match ($refundStatus) {
    'UnderReview' =>
        'Our admin needs to confirm whether your payment was received. Please contact us if you have already transferred your payment.',

    'Pending' =>
        'Your payment has been confirmed. Please contact our admin to arrange your manual refund.',

    'Refunded' =>
        'Your refund has been processed manually by our admin.',

    default =>
        'No refund is currently recorded as required. If you believe you have transferred a payment, please contact our admin.'
};

// Tone/warna badge refund
$refundTone = match ($refundStatus) {
    'Refunded' => 'bg-green-100 text-green-800',
    'Pending', 'UnderReview' => 'bg-amber-100 text-amber-800',
    default => 'bg-slate-100 text-slate-600'
};

// Pesan support WhatsApp berdasarkan konteks
$supportMessage = $needsPaymentAssistance
    ? 'Halo admin NovaPS, saya membutuhkan bantuan terkait pembayaran atau pengembalian dana untuk pesanan ' . $bookingCode . '.'
    : 'Halo admin NovaPS, saya membutuhkan bantuan terkait pesanan ' . $bookingCode . '.';

$orderSupportUrl = admin_whatsapp_url(
    $supportMessage
);

// Hitung jumlah unit returned
$returnedCount = count(array_filter($rentalStatuses, static fn(string $value): bool => $value === 'Returned'));

$totalItems = count($rentalStatuses);

// Cari last returned_at (terakhir dikembalikan) jika all returned
$lastReturnedAt = null;

if ($allReturned) {
    foreach ($booking['items'] as $item) {
        if ($item['returned_at'] === null) {
            continue;
        }

        $returnedAt = new DateTimeImmutable($item['returned_at']);

        if ($lastReturnedAt === null || $returnedAt > $lastReturnedAt) {
            $lastReturnedAt = $returnedAt;
        }

    }
}

// ============================================================
// Build Timeline Steps
// ============================================================

$timeline = [];

// Helper closure untuk add step ke timeline array
$addStep = static function(string $title, string $description, string $state, ?string $time = null) use (&$timeline): void {
    $timeline[] = [
        'title' => $title,
        'description' => $description,
        'state' => $state,  // 'done', 'active', 'pending', 'failed'
        'time' => $time
    ];
};

// Step 1: Order Placed (selalu done)
$addStep('Order Placed', 'Your booking has been created', 'done', $booking['created_at']);

// Step 2: Payment Submitted (hanya QRIS, dan bukan terminal tanpa proof)
if ($isQris && (!$isTerminal || $proofSubmitted)) {
    $addStep('Payment Submitted', $proofSubmitted ? 'Your payment proof has been received.' : 'Upload your QRIS payment proof.', $proofSubmitted ? 'done' : 'active');
}

// Terminal booking states (Expired, Cancelled, Rejected)
if ($isTerminal) {
    $terminalTitle = match ($status) {
        'Expired' => 'Payment Expired',
        'Rejected' => 'Order Rejected',
        default => 'Order Cancelled'
    };

    $terminalDescription = match ($status) {
        'Expired' => 'The payment deadline has expired.',
        'Rejected' => 'Your payment was rejected',
        default => 'This booking has been cancelled'
    };

    $addStep($terminalTitle, $terminalDescription, 'failed', $booking['cancelled_at']);

} else {
    // Non-terminal: Payment Verification
    $addStep(
        'Payment Verified',
        $isPaid
            ? 'Your payment has been confirmed.'
            : ($isQris
                ? 'Waiting for admin verification.'
                : 'Waiting for cash payment confirmation.'),
        $isPaid
            ? 'done'
            : ((!$isQris || $proofSubmitted)
                ? 'active'
                : 'pending'),
        $isPaid
            ? $booking['payment']['verified_at']
            : null
    );

    /* Waiting for dispatch */

    $addStep(
        'Waiting for Dispatch',

        $isShipped
            ? 'Your order has been dispatched.'
            : (
                $isPreOrder
                    ? 'Scheduled delivery: ' . $scheduledDelivery
                    : 'Your order is waiting to be dispatched.'
            ),

        $isShipped
            ? 'done'
            : ($isConfirmed ? 'active' : 'pending')
    );

    /* Delivery */

    $addStep(
        'On Delivery',

        $isDelivered
            ? 'Your PlayStation has been delivered.'
            : (
                $isShipped
                    ? 'Your PlayStation is on its way.'
                    : 'Waiting for order dispatch.'
            ),

        $isDelivered
            ? 'done'
            : ($isShipped ? 'active' : 'pending'),

        $isShipped
            ? $booking['shipped_at']
            : null
    );

    /* Rental activation */

    $addStep(
        'Rental Started',
        $isDelivered
            ? 'Your rental period has started.'
            : 'Waiting for delivery confirmation.',
        $isDelivered ? 'done' : 'pending',
        $isDelivered
            ? $booking['completed_at']
            : null
    );

    /* Rental completion */

    $returnDescription = match (true) {
        $allReturned =>
            'All rental units have been returned.',

        $hasOverdue =>
            'One or more units are overdue.',

        $returnedCount > 0 =>
            $returnedCount . ' of ' . $totalItems .
            ' units have been returned.',

        $isDelivered =>
            'Return your units before the deadline.',

        default =>
            'Waiting for rental completion.'
    };

    $addStep(
        'Rental Completed',
        $returnDescription,
        match (true) {
            $allReturned => 'done',
            $hasOverdue => 'failed',
            $isDelivered => 'active',
            default => 'pending'
        },
        $allReturned
            ? $lastReturnedAt?->format(DATE_ATOM)
            : null
    );
}

// ============================================================
// View State Configuration (badge, title, subtitle, dll per status)
// ============================================================

$view = match (true) {
    $status === 'Expired' => [
        'title' => 'Order Canceled',
        'subtitle' => 'The payment deadline has expired.',
        'reason' => 'Payment time expired',
        'note' => 'You can place a new order anytime.',
        'tone' => 'text-red-500',
        'glyph' => 'cross'
    ],

    $status === 'Cancelled' => [
        'title' => 'Order Canceled',
        'subtitle' => 'This order has been canceled.',
        'reason' => $booking['cancel_reason'] ?? '',
        'note' => 'You can place a new order anytime.',
        'tone' => 'text-red-500',
        'glyph' => 'cross'
    ],

    $status === 'Rejected' => [
        'title' => 'Order Rejected',
        'subtitle' => 'Your order could not be processed.',
        'reason' => $booking['cancel_reason'] ?? '',
        'note' => 'Please review the rejection reason and contact our admin for assistance.',
        'tone' => 'text-red-500',
        'glyph' => 'cross'
    ],

    $status === 'AwaitingVerification' => [
        'title' => 'Waiting for Verification',
        'subtitle' => 'Your payment proof was received and is awaiting admin verification.',
        'reason' => '',
        'note' => 'Your rental is not active yet.',
        'tone' => 'text-amber-500',
        'glyph' => 'clock'
    ],

    $status === 'Pending' &&
    $booking['payment_method'] === 'Cash' => [
        'title' => 'Waiting for Payment',
        'subtitle' => 'Waiting for cash payment confirmation.',
        'reason' => '',
        'note' => 'Your rental is not active yet.',
        'tone' => 'text-amber-500',
        'glyph' => 'clock'
    ],

    $status === 'Pending' => [
        'title' => 'Waiting for Payment',
        'subtitle' => 'Please complete your payment before the deadline.',
        'reason' => '',
        'note' => 'Your rental is not active yet.',
        'tone' => 'text-amber-500',
        'glyph' => 'clock'
    ],

    $isConfirmed => [
        'title' => 'Booking Confirmed',

        'subtitle' => $isPreOrder
            ? 'Your reservation has been confirmed.'
            : 'Your payment has been verified.',

        'reason' => '',

        'note' => $isPreOrder
            ? 'Scheduled delivery: ' . $scheduledDelivery
            : 'Your order is waiting to be dispatched.',

        'tone' => 'text-green-500',
        'glyph' => 'check'
    ],

    $status === 'Paid' && $booking['fulfillment_status'] === 'Shipped' => [
        'title' => 'On Delivery',
        'subtitle' => 'Your PlayStation is on its way',
        'reason' => '',
        'note' => 'Your rental starts after delivery confirmation',
        'tone' => 'text-green-500',
        'glyph' => 'check'
    ],

    $status === 'Paid' && $hasOverdue => [
        'title' => 'Rental Overdue',
        'subtitle' => 'One or more rental units have passed their return deadline.',
        'reason' => '',
        'note' => 'Please return overdue units. A late fee of Rp10.000 per unit applies for every completed hour of delay.',
        'tone' => 'text-red-500',
        'glyph' => 'clock'
    ],

    $status === 'Paid' && $hasRented => [
        'title' => 'Rental in Progress',
        'subtitle' => 'Your payment is verified and your rental is active.',
        'reason' => '',
        'note' => 'Check Time Remaining for your rental countdown.',
        'tone' => 'text-green-500',
        'glyph' => 'check'
    ],

    $status === 'Paid' && $allReturned => [
        'title' => 'Rental Completed',
        'subtitle' => 'All rental units have been returned.',
        'reason' => '',
        'note' => 'Thank you for renting with NovaPS!',
        'tone' => 'text-green-500',
        'glyph' => 'check'
    ],

    $status === 'Paid' => [
        'title' => 'Payment Verified',
        'subtitle' => 'Your payment has been verified.',
        'reason' => '',
        'note' => 'Please check the rental status below.',
        'tone' => 'text-green-500',
        'glyph' => 'check'
    ],

    default => [
        'title' => 'Order Status',
        'subtitle' => 'Please check your order information.',
        'reason' => '',
        'note' => '',
        'tone' => 'text-amber-500',
        'glyph' => 'clock'
    ]
};

/**
 * Helper: Escape HTML untuk output aman (XSS prevention)
 * @param string $value
 * @return string
 */
function detail_escape(string $value): string
{
    return htmlspecialchars(
        $value,
        ENT_QUOTES,
        'UTF-8'
    );
}

/**
 * Helper: Format uang (Rupiah) tanpa desimal
 * @param float $amount
 * @return string
 */
function detail_money(float $amount): string
{
    return 'Rp' . number_format($amount, 0, ',', '.');
}

/**
 * Helper: Format tanggal untuk timeline (WIB timezone)
 * @param ?string $value
 * @return string
 */
function detail_timeline_date(?string $value): string
{
    if ($value === null) {
        return '';
    }

    return (new DateTimeImmutable($value))
        ->setTimezone(
            new DateTimeZone('Asia/Jakarta')
        )
        ->format('d M Y, H:i') . ' WIB';
}

/**
 * Helper: Format durasi rental dengan singular/plural.
 *
 * @param int $days Durasi rental dalam hari.
 * @return string Label durasi untuk tampilan customer.
 */
function detail_duration(int $days): string
{
    return $days . ($days === 1 ? ' day' : ' days');
}

/**
 * Helper: Mengubah kategori perangkat menjadi nama
 * yang lebih mudah dipahami oleh customer.
 *
 * @param string $category Kategori perangkat.
 * @return string Nama kategori untuk tampilan.
 */
function detail_device_label(string $category): string
{
    return match ($category) {
        'PS3' => 'PlayStation 3',
        'PS4' => 'PlayStation 4',
        default => $category
    };
}

/**
 * Helper: Konfigurasi label dan warna status pembayaran.
 *
 * Hanya digunakan untuk presentation layer.
 * Tidak mengubah nilai status pembayaran pada database.
 */
function detail_payment_badge(string $status): array
{
    return match ($status) {
        'Paid' => [
            'label' => 'Paid',
            'tone' => 'success'
        ],
        'AwaitingVerification' => [
            'label' => 'Awaiting Verification',
            'tone' => 'warning'
        ],
        'Pending' => [
            'label' => 'Pending Payment',
            'tone' => 'warning'
        ],
        'Expired' => [
            'label' => 'Expired',
            'tone' => 'danger'
        ],
        'Rejected' => [
            'label' => 'Rejected',
            'tone' => 'danger'
        ],
        'Cancelled' => [
            'label' => 'Cancelled',
            'tone' => 'danger'
        ],
        default => [
            'label' => $status,
            'tone' => 'neutral'
        ]
    };
}

/**
 * Helper: Konfigurasi label dan warna status rental.
 *
 * Status Booked ditampilkan sebagai Reserved agar
 * customer lebih mudah memahami kondisi perangkat.
 */
function detail_rental_badge(string $status): array
{
    return match ($status) {
        'Booked' => [
            'label' => 'Reserved',
            'tone' => 'warning'
        ],
        'Rented' => [
            'label' => 'In Progress',
            'tone' => 'info'
        ],
        'Returned' => [
            'label' => 'Returned',
            'tone' => 'success'
        ],
        'Overdue' => [
            'label' => 'Overdue',
            'tone' => 'danger'
        ],
        'Cancelled' => [
            'label' => 'Cancelled',
            'tone' => 'danger'
        ],
        default => [
            'label' => $status,
            'tone' => 'neutral'
        ]
    };
}

// Konfigurasi badge pembayaran untuk ringkasan order.
$paymentBadge = detail_payment_badge($status);

// Hak akses receipt mengikuti aturan pembayaran sebelumnya.
$canViewReceipt = (
    $booking['payment_method'] === 'Cash'
    && in_array($status, ['Pending', 'Paid'], true)
) || (
    $booking['payment_method'] === 'QRIS'
    && in_array($status, ['AwaitingVerification', 'Paid'], true)
);

?>

<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Order Detail - NovaPS</title>
    <link rel="icon" type="image/svg+xml" href="/assets/img/favicon.svg">
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Poppins:wght@600;700&display=swap" rel="stylesheet"/>
    <link rel="stylesheet" href="<?= asset('/assets/css/tailwind.css') ?>" />
    <link rel="stylesheet" href="<?= asset('/assets/css/customer-order-detail.css') ?>">
    <script src="/assets/js/shared/session.js" data-require-login="/pages/login.php"></script>

    <?php require __DIR__ . '/../../app/partials/popup-assets.php'; ?>

    <script src="<?= asset('/assets/js/shared/navbar.js') ?>" defer></script>
  </head>
  <body
    class="min-h-screen bg-slate-50 text-slate-800"
    data-logout-redirect="/index.php"
  >
    <?php require __DIR__ . '/../../app/partials/navbar.php'; ?>
    <main class="customer-order-detail">

      <?php require __DIR__ . '/../../app/partials/back-button.php'; ?>

      <section class="cod-container">
        <!-- Status Badge SVG (circle dengan glyph cross/check/clock) -->
        <svg
          id="badge"
          viewBox="0 0 100 100"
          aria-hidden="true"
          class="mx-auto size-32.5 transition-colors duration-300 <?= $view['tone'] ?>"
        >
          <path
            d="M95.2 50.0 L94.9 51.8 L94.1 53.5 L92.9 55.1 L91.5 56.6 L90.0 58.0 L88.6 59.3 L87.6 60.6 L86.9 62.0 L86.6 63.5 L86.7 65.2 L87.0 67.1 L87.4 69.1 L87.7 71.1 L87.7 73.1 L87.4 75.0 L86.6 76.6 L85.3 77.8 L83.7 78.7 L81.7 79.3 L79.7 79.7 L77.7 79.9 L75.8 80.2 L74.2 80.7 L72.8 81.4 L71.7 82.5 L70.8 83.9 L69.9 85.6 L69.1 87.4 L68.1 89.3 L66.9 90.9 L65.6 92.2 L64.0 93.0 L62.2 93.3 L60.3 93.0 L58.4 92.4 L56.6 91.5 L54.8 90.5 L53.1 89.6 L51.5 89.0 L50.0 88.8 L48.5 89.0 L46.9 89.6 L45.2 90.5 L43.4 91.5 L41.6 92.4 L39.7 93.0 L37.8 93.3 L36.0 93.0 L34.4 92.2 L33.1 90.9 L31.9 89.3 L30.9 87.4 L30.1 85.6 L29.2 83.9 L28.3 82.5 L27.2 81.4 L25.8 80.7 L24.2 80.2 L22.3 79.9 L20.3 79.7 L18.3 79.3 L16.3 78.7 L14.7 77.8 L13.4 76.6 L12.6 75.0 L12.3 73.1 L12.3 71.1 L12.6 69.1 L13.0 67.1 L13.3 65.2 L13.4 63.5 L13.1 62.0 L12.4 60.6 L11.4 59.3 L10.0 58.0 L8.5 56.6 L7.1 55.1 L5.9 53.5 L5.1 51.8 L4.8 50.0 L5.1 48.2 L5.9 46.5 L7.1 44.9 L8.5 43.4 L10.0 42.0 L11.4 40.7 L12.4 39.4 L13.1 38.0 L13.4 36.5 L13.3 34.8 L13.0 32.9 L12.6 30.9 L12.3 28.9 L12.3 26.9 L12.6 25.0 L13.4 23.4 L14.7 22.2 L16.3 21.3 L18.3 20.7 L20.3 20.3 L22.3 20.1 L24.2 19.8 L25.8 19.3 L27.2 18.6 L28.3 17.5 L29.2 16.1 L30.1 14.4 L30.9 12.6 L31.9 10.7 L33.1 9.1 L34.4 7.8 L36.0 7.0 L37.8 6.7 L39.7 7.0 L41.6 7.6 L43.4 8.5 L45.2 9.5 L46.9 10.4 L48.5 11.0 L50.0 11.2 L51.5 11.0 L53.1 10.4 L54.8 9.5 L56.6 8.5 L58.4 7.6 L60.3 7.0 L62.2 6.7 L64.0 7.0 L65.6 7.8 L66.9 9.1 L68.1 10.7 L69.1 12.6 L69.9 14.4 L70.8 16.1 L71.7 17.5 L72.8 18.6 L74.2 19.3 L75.8 19.8 L77.7 20.1 L79.7 20.3 L81.7 20.7 L83.7 21.3 L85.3 22.2 L86.6 23.4 L87.4 25.0 L87.7 26.9 L87.7 28.9 L87.4 30.9 L87.0 32.9 L86.7 34.8 L86.6 36.5 L86.9 38.0 L87.6 39.4 L88.6 40.7 L90.0 42.0 L91.5 43.4 L92.9 44.9 L94.1 46.5 L94.9 48.2Z"
            fill="currentColor"
            fill-opacity=".12"
            stroke="currentColor"
            stroke-width="1"
          />
          <g
            id="glyph"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          ><?php if ($view['glyph'] === 'cross'): ?>
                <path d="M36 36l28 28M64 36l-28 28"/>
            <?php elseif ($view['glyph'] === 'check'): ?>
                <path d="M30 52l14 14 27-30"/>
            <?php else: ?>
                <circle cx="50" cy="50" r="17"/>
                <path d="M50 40v11l8 5"/>
            <?php endif; ?>
        </g>
        </svg>
        <h1
          id="title"
          class="mt-2 text-center font-display text-[32px] font-bold text-black"
        ><?= detail_escape($view['title']) ?></h1>
        <p
          id="subtitle"
          class="mx-auto mt-2 max-w-sm text-center text-slate-500"
        ><?= detail_escape($view['subtitle']) ?></p>
        <div id="pay-box" hidden class="mt-4 text-center">
          <p id="countdown" class="font-display text-4xl font-bold text-black">
            05:00
          </p>
          <p id="pay-box-label" class="text-[11px] text-slate-400">
            Time left to pay
          </p>
        </div>

        <!-- Order Timeline -->
        <section
            class="order-timeline"
            aria-labelledby="timeline-title"
        >
            <div class="timeline-header">
                <h2 id="timeline-title">
                    Order Progress
                </h2>

                <span class="timeline-method">
                    <?= detail_escape(
                        $booking['payment_method']
                    ) ?>
                </span>
            </div>

            <ol class="timeline-list">

                <?php foreach ($timeline as $step): ?>

                    <li
                        class="timeline-step is-<?= detail_escape(
                            $step['state']
                        ) ?>"
                        <?= $step['state'] === 'active'
                            ? 'aria-current="step"'
                            : '' ?>
                    >
                        <div
                            class="timeline-marker"
                            aria-hidden="true"
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >

                                <?php if ($step['state'] === 'done'): ?>

                                    <path d="m5 12 4 4L19 6"/>

                                <?php elseif ($step['state'] === 'failed'): ?>

                                    <path d="M12 8v4"/>
                                    <path d="M12 16h.01"/>

                                <?php elseif ($step['state'] === 'active'): ?>

                                    <circle cx="12" cy="12" r="9"/>
                                    <path d="M12 7v5l3 2"/>

                                <?php else: ?>

                                    <circle cx="12" cy="12" r="4"/>

                                <?php endif; ?>

                            </svg>
                        </div>

                        <div class="timeline-content">

                            <div class="timeline-title">
                                <?= detail_escape($step['title']) ?>
                            </div>

                            <p class="timeline-description">
                                <?= detail_escape(
                                    $step['description']
                                ) ?>
                            </p>

                            <?php if ($step['time'] !== null): ?>

                                <time
                                    class="timeline-date"
                                    datetime="<?= detail_escape(
                                        (new DateTimeImmutable(
                                            $step['time']
                                        ))->format(DATE_ATOM)
                                    ) ?>"
                                >
                                    <?= detail_escape(
                                        detail_timeline_date(
                                            $step['time']
                                        )
                                    ) ?>
                                </time>

                            <?php endif; ?>

                        </div>
                    </li>

                <?php endforeach; ?>

            </ol>
        </section>

        <!-- Order Details Rows -->
        <!-- Informasi order dikelompokkan berdasarkan konteks
            agar lebih mudah dipahami oleh customer. -->
        <div id="rows" class="cod-details">

            <!-- ==========================================
                Booking Overview
                ========================================== -->
            <section class="cod-card" aria-labelledby="booking-heading">

                <div class="cod-card-header">

                    <div>
                        <h2 id="booking-heading" class="cod-eyebrow">
                            Order Details
                        </h2>

                        <p class="cod-booking-code">
                            #<?= detail_escape($bookingCode) ?>
                        </p>

                        <p class="cod-muted">
                            Placed on
                            <?= detail_escape(
                                detail_timeline_date($booking['created_at'])
                            ) ?>
                        </p>
                    </div>

                    <!-- Status pembayaran -->
                    <span
                        class="cod-badge"
                        data-tone="<?= detail_escape($paymentBadge['tone']) ?>"
                    >
                        <?= detail_escape($paymentBadge['label']) ?>
                    </span>

                </div>

                <!-- Informasi jadwal pengiriman.
                    Booking yang sudah dikirim atau selesai tetap
                    menampilkan jadwal awal sebagai informasi order. -->
                <div class="cod-schedule">

                    <div class="cod-schedule-icon" aria-hidden="true">
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <rect x="3" y="5" width="18" height="16" rx="2"/>
                            <path d="M16 3v4M8 3v4M3 10h18"/>
                            <path d="M8 15h2m4 0h2"/>
                        </svg>
                    </div>

                    <div class="cod-schedule-content">

                        <span class="cod-schedule-label">
                            <?= $isPreOrder
                                ? 'Scheduled Delivery'
                                : 'Delivery Schedule' ?>
                        </span>

                        <strong class="cod-schedule-date">
                            <?= detail_escape($scheduledDelivery) ?>
                        </strong>

                    </div>

                    <span class="cod-booking-type">
                        <?= $isPreOrder ? 'Pre-order' : 'Rent Now' ?>
                    </span>

                </div>

                <!-- Alasan pembatalan atau penolakan jika tersedia -->
                <?php if ($view['reason'] !== ''): ?>

                    <div class="cod-alert" data-tone="danger">

                        <strong>Reason</strong>

                        <p>
                            <?= detail_escape($view['reason']) ?>
                        </p>

                    </div>

                <?php endif; ?>

            </section>

            <!-- ==========================================
                Delivery Information
                ========================================== -->
            <section class="cod-card" aria-labelledby="delivery-heading">

                <div class="cod-section-heading">

                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/>
                        <circle cx="12" cy="10" r="3"/>
                    </svg>

                    <h2 id="delivery-heading">
                        Delivery Information
                    </h2>

                </div>

                <dl class="cod-delivery-details">

                    <div class="cod-field">

                        <dt>Recipient</dt>

                        <dd>
                            <?= detail_escape(
                                $booking['customer']['full_name']
                            ) ?>
                        </dd>

                    </div>

                    <!-- Alamat ditampilkan secara vertikal agar
                        alamat panjang tidak dipaksa rata kanan. -->
                    <div class="cod-field">

                        <dt>Delivery Address</dt>

                        <dd class="cod-address">
                            <?= detail_escape(
                                $booking['customer']['address']
                            ) ?>
                        </dd>

                    </div>

                    <!-- Estimated Distance (jika tersedia) -->
                    <?php if ($booking['delivery_distance_meters'] !== null): ?>

                        <div class="cod-field">

                            <dt>Estimated Delivery Distance</dt>

                            <dd>
                                <?= number_format(
                                    $booking['delivery_distance_meters'] / 1000,
                                    2,
                                    '.',
                                    ''
                                ) ?> km
                            </dd>

                        </div>

                    <?php endif; ?>

                </dl>

            </section>

            <!-- ==========================================
                Rental Details
                ========================================== -->
            <section class="cod-card" aria-labelledby="rental-heading">

                <div class="cod-card-header">

                    <div class="cod-section-heading">

                        <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <rect x="2" y="6" width="20" height="12" rx="5"/>
                            <path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/>
                        </svg>

                        <h2 id="rental-heading">
                            Rental Details
                        </h2>

                    </div>

                    <span class="cod-muted">
                        <?= $totalItems ?>
                        <?= $totalItems === 1 ? 'unit' : 'units' ?>
                    </span>

                </div>

                <div class="cod-rental-list">

                    <!-- Items Loop -->
                    <?php foreach ($booking['items'] as $index => $item): ?>

                        <?php
                        $rentalStatus = $item['rental_status'];

                        // Konfigurasi badge berdasarkan rental status.
                        $rentalBadge = detail_rental_badge($rentalStatus);

                        $durationLabel = detail_duration(
                            (int) $item['duration_days']
                        );

                        // Rent Now yang belum dikirim belum memiliki
                        // waktu mulai rental aktual.
                        $startsUponDelivery =
                            $rentalStatus === 'Booked' && !$isPreOrder;
                        ?>

                        <article class="cod-rental-item">

                            <!-- Identitas perangkat dan biaya rental -->
                            <div class="cod-rental-header">

                                <div class="cod-device-icon" aria-hidden="true">

                                    <svg
                                        width="26"
                                        height="26"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="1.8"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    >
                                        <rect x="2" y="6" width="20" height="12" rx="5"/>
                                        <path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/>
                                    </svg>

                                </div>

                                <div class="cod-device-info">

                                    <h3>
                                        <?= detail_escape(
                                            detail_device_label($item['category'])
                                        ) ?>
                                    </h3>

                                    <p class="cod-muted">
                                        Unit #<?= $index + 1 ?>
                                        &middot;
                                        <?= detail_escape($durationLabel) ?>
                                    </p>

                                </div>

                                <div class="cod-device-price">

                                    <strong>
                                        <?= detail_money(
                                            (float) $item['total_cost']
                                        ) ?>
                                    </strong>

                                    <span
                                        class="cod-badge"
                                        data-tone="<?= detail_escape(
                                            $rentalBadge['tone']
                                        ) ?>"
                                    >
                                        <?= detail_escape(
                                            $rentalBadge['label']
                                        ) ?>
                                    </span>

                                </div>

                            </div>

                            <!-- Periode rental.
                                Informasi jadwal disembunyikan jika
                                item rental telah dibatalkan. -->
                            <?php if ($rentalStatus !== 'Cancelled'): ?>

                                <dl class="cod-rental-schedule">

                                    <div class="cod-field">

                                        <dt>
                                            <?= $rentalStatus === 'Booked'
                                                ? 'Expected Start'
                                                : 'Rental Start' ?>
                                        </dt>

                                        <dd>
                                            <?php if ($startsUponDelivery): ?>

                                                Upon delivery

                                            <?php else: ?>

                                                <?= detail_escape(
                                                    detail_timeline_date(
                                                        $item['start_time']
                                                    )
                                                ) ?>

                                            <?php endif; ?>
                                        </dd>

                                    </div>

                                    <div class="cod-field">

                                        <dt>
                                            <?= $rentalStatus === 'Booked'
                                                ? 'Expected Return'
                                                : 'Return Deadline' ?>
                                        </dt>

                                        <dd>
                                            <?php if ($startsUponDelivery): ?>

                                                <?= detail_escape(
                                                    $durationLabel
                                                ) ?> after delivery

                                            <?php else: ?>

                                                <?= detail_escape(
                                                    detail_timeline_date(
                                                        $item['end_time']
                                                    )
                                                ) ?>

                                            <?php endif; ?>
                                        </dd>

                                    </div>

                                </dl>

                            <?php endif; ?>

                            <!-- Waktu pengembalian aktual -->
                            <?php if ($item['returned_at'] !== null): ?>

                                <div class="cod-return-info">

                                    <span>Returned At</span>

                                    <strong>
                                        <?= detail_escape(
                                            detail_timeline_date(
                                                $item['returned_at']
                                            )
                                        ) ?>
                                    </strong>

                                </div>

                            <?php endif; ?>

                            <!-- Informasi denda keterlambatan.
                                Nominal dan status tetap menggunakan
                                hasil perhitungan backend sebelumnya. -->
                            <?php if ($item['late_fee'] > 0): ?>

                                <div class="cod-late-fee">

                                    <div class="cod-summary-row">

                                        <span>Late Fee</span>

                                        <strong>
                                            <?= detail_money(
                                                (float) $item['late_fee']
                                            ) ?>
                                        </strong>

                                    </div>

                                    <div class="cod-summary-row">

                                        <span>Late Fee Status</span>

                                        <span
                                            class="cod-badge"
                                            data-tone="<?= $item['late_fee_paid_at'] !== null
                                                ? 'success'
                                                : 'danger' ?>"
                                        >
                                            <?= $item['late_fee_paid_at'] !== null
                                                ? 'Paid'
                                                : 'Unpaid' ?>
                                        </span>

                                    </div>

                                </div>

                            <?php endif; ?>

                        </article>

                    <?php endforeach; ?>

                </div>

            </section>

            <!-- ==========================================
                Payment Summary
                ========================================== -->
            <section class="cod-card" aria-labelledby="payment-heading">

                <div class="cod-section-heading">

                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <rect x="2" y="5" width="20" height="14" rx="2"/>
                        <path d="M2 10h20M6 15h4"/>
                    </svg>

                    <h2 id="payment-heading">
                        Payment Summary
                    </h2>

                </div>

                <dl class="cod-payment-breakdown">

                    <div class="cod-summary-row">

                        <dt>Payment Method</dt>

                        <dd>
                            <?= detail_escape($booking['payment_method']) ?>
                        </dd>

                    </div>

                    <div class="cod-summary-row">

                        <dt>Rental Subtotal</dt>

                        <dd>
                            <?= detail_money(
                                (float) $booking['rental_subtotal']
                            ) ?>
                        </dd>

                    </div>

                    <div class="cod-summary-row">

                        <dt>Shipping Cost</dt>

                        <dd>
                            <?= detail_money(
                                (float) $booking['shipping_cost']
                            ) ?>
                        </dd>

                    </div>

                </dl>

                <!-- Order Total merupakan total biaya pesanan,
                    bukan nominal pembayaran yang telah diterima.
                    Denda keterlambatan ditampilkan secara terpisah. -->
                <div class="cod-payment-total">

                    <div>

                        <span class="cod-total-label">
                            Order Total
                        </span>

                        <p class="cod-muted">
                            <?= $isPaid
                                ? 'Payment verified'
                                : detail_escape($paymentBadge['label']) ?>
                        </p>

                    </div>

                    <strong class="cod-total-amount">
                        <?= detail_money(
                            (float) $booking['total_cost']
                        ) ?>
                    </strong>

                </div>

            </section>

        </div>


        <!-- Informasi tambahan berdasarkan kondisi order.
            Jadwal pre-order yang sudah ditampilkan pada
            Booking Overview tidak perlu ditampilkan ulang. -->
        <?php if (
            $view['note'] !== ''
            && !($isConfirmed && $isPreOrder)
        ): ?>

            <div id="note" class="cod-order-note">

                <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="9"/>
                    <path d="M12 11v5M12 8h.01"/>
                </svg>

                <p>
                    <?= detail_escape($view['note']) ?>
                </p>

            </div>

        <?php endif; ?>

        <!-- Refund Information Section (hanya jika needsPaymentAssistance) -->
        <?php if ($needsPaymentAssistance): ?>

            <section class="cod-card cod-refund space-y-3">

                <h3 class="cod-section-title">
                    Refund Information
                </h3>

                <div class="flex items-center justify-between gap-3">

                    <span class="text-sm text-slate-500">
                        Refund Status
                    </span>

                    <span class="rounded-full px-3 py-1 text-xs font-semibold <?= detail_escape($refundTone) ?>">

                        <?= detail_escape($refundLabel) ?>

                    </span>

                </div>

                <?php if ($refundAmount !== null): ?>

                    <div class="flex items-center justify-between gap-3">

                        <span class="text-sm text-slate-500">
                            Refund Amount
                        </span>

                        <strong>
                            <?= detail_money($refundAmount) ?>
                        </strong>

                    </div>

                <?php endif; ?>

                <?php if (
                    $refundStatus === 'Refunded' &&
                    !empty($booking['payment']['refunded_at'])
                ): ?>

                    <div class="flex items-center justify-between gap-3">

                        <span class="text-sm text-slate-500">
                            Refunded At
                        </span>

                        <span class="text-sm">

                            <?= detail_escape(
                                (new DateTimeImmutable(
                                    $booking['payment']['refunded_at']
                                ))
                                    ->setTimezone(
                                        new DateTimeZone('Asia/Jakarta')
                                    )
                                    ->format('d M Y, H:i') . ' WIB'
                            ) ?>

                        </span>

                    </div>

                <?php endif; ?>

                <p class="text-sm leading-relaxed text-slate-600">

                    <?= detail_escape($refundMessage) ?>

                </p>

                <?php if (!empty($booking['payment']['refund_note'])): ?>

                    <div class="rounded-md bg-slate-50 p-3">

                        <p class="mb-1 text-xs font-semibold text-slate-500">
                            Admin Note
                        </p>

                        <p class="wrap-anywhere text-sm text-slate-700">

                            <?= detail_escape(
                                $booking['payment']['refund_note']
                            ) ?>

                        </p>

                    </div>

                <?php endif; ?>

            </section>

        <?php endif; ?>

        <!-- Action Buttons -->
        <!-- Tombol utama disesuaikan dengan kondisi transaksi
            agar customer mengetahui tindakan berikutnya. -->
        <section class="cod-card cod-actions">

            <h2 class="cod-section-title">
                Order Actions
            </h2>

            <!-- ==========================================
                Primary Action
                ========================================== -->
            <div class="cod-primary-actions">

                <?php if (
                    $status === 'Pending'
                    && $booking['payment_method'] === 'QRIS'
                ): ?>

                    <!-- Melanjutkan pembayaran QRIS -->
                    <a
                        href="/pages/payment.php?order=<?= rawurlencode($bookingCode) ?>"
                        class="cod-button cod-button-primary"
                    >
                        Pay Now
                    </a>

                <?php elseif (
                    $isPaid && ($hasRented || $hasOverdue)
                ): ?>

                    <!-- Rental aktif atau overdue -->
                    <a
                        href="/pages/time-remaining.php"
                        class="cod-button cod-button-primary"
                    >
                        Time Remaining
                    </a>

                <?php elseif (
                    $needsPaymentAssistance
                    && in_array(
                        $refundStatus,
                        ['UnderReview', 'Pending'],
                        true
                    )
                    && $orderSupportUrl !== null
                ): ?>

                    <!-- Bantuan refund menjadi prioritas utama -->
                    <a
                        href="<?= detail_escape($orderSupportUrl) ?>"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="cod-button cod-button-support"
                    >
                        Contact Admin for Refund
                    </a>

                <?php elseif ($isTerminal): ?>

                    <!-- Booking yang sudah tidak dapat dilanjutkan -->
                    <a
                        href="/pages/order-form.php"
                        class="cod-button cod-button-primary"
                    >
                        Order Again
                    </a>

                    <?php elseif ($canViewReceipt): ?>

                        <!-- Membuka halaman receipt untuk melihat
                            dan mengunduh struk pemesanan. -->
                        <a
                            href="/pages/receipt.php?order=<?= rawurlencode($bookingCode) ?>"
                            class="cod-button cod-button-primary"
                        >
                            <svg
                                width="19"
                                height="19"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/>
                                <path d="M14 2v6h6"/>
                                <path d="M8 13h8M8 17h8"/>
                            </svg>

                            View Receipt
                        </a>

                    <?php endif; ?>

            </div>

            <!-- ==========================================
                Secondary Actions
                ========================================== -->
            <div class="cod-secondary-actions">

                <a
                    href="/pages/order-status.php"
                    class="cod-button cod-button-secondary"
                >
                    My Orders
                </a>

                <?php if ($orderSupportUrl !== null): ?>

                    <a
                        href="<?= detail_escape($orderSupportUrl) ?>"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="cod-button cod-button-whatsapp"
                    >
                        <svg
                            width="19"
                            height="19"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.4-4.6A9 9 0 1 1 21 11.5Z"/>
                            <path d="M8 10h8M8 14h5"/>
                        </svg>

                        Contact Admin
                    </a>

                <?php endif; ?>

                <!-- Receipt tetap dapat diakses saat tombol utama
                    digunakan untuk Time Remaining. -->
                <?php if (
                    $canViewReceipt
                    && $isPaid
                    && ($hasRented || $hasOverdue)
                ): ?>

                    <a
                        href="/pages/receipt.php?order=<?= rawurlencode($bookingCode) ?>"
                        class="cod-button cod-button-secondary"
                    >
                        View Receipt
                    </a>

                <?php endif; ?>

                <!-- Order Again tetap tersedia ketika bantuan
                    refund menjadi tindakan utama. -->
                <?php if (
                    $isTerminal
                    && $needsPaymentAssistance
                    && in_array(
                        $refundStatus,
                        ['UnderReview', 'Pending'],
                        true
                    )
                    && $orderSupportUrl !== null
                ): ?>

                    <a
                        href="/pages/order-form.php"
                        class="cod-button cod-button-secondary"
                    >
                        Order Again
                    </a>

                <?php endif; ?>

            </div>

            <!-- Fallback jika WhatsApp belum dikonfigurasi -->
            <?php if ($orderSupportUrl === null): ?>

                <p class="cod-muted cod-support-note">
                    WhatsApp support is currently unavailable.
                </p>

            <?php endif; ?>

            <!-- Navigasi kembali ke homepage -->
            <a href="/index.php" class="cod-home-link">
                Back to homepage
            </a>

        </section>
      </section>
    </main>
  </body>
</html>