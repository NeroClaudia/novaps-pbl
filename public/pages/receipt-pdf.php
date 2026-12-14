<?php
/**
 * @file receipt-pdf.php
 * @description Endpoint untuk generate dan download receipt dalam format PDF.
 *              Hanya accessible untuk customer yang memiliki hak pada booking.
 *              Saat diakses, akan langsung mendownload file PDF receipt.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

declare(strict_types=1);

require_once __DIR__ . '/../../app/includes/bootstrap.php';
require_once __DIR__ . '/../../app/functions/bookings.php';

$auth = require_customer_page();

header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');

$code = $_GET['order'] ?? '';
$code = is_string($code) ? strtoupper(trim($code)) : '';

if (!preg_match('/^[A-Z0-9]{8}$/', $code)) {
    http_response_code(400);
    exit('Invalid booking code.');
}

try {
    $booking = get_customer_booking(
        $pdo,
        (int) $auth['user_id'],
        $code
    );
} catch (Throwable $e) {
    error_log('Receipt PDF error: ' . $e->getMessage());
    http_response_code(500);
    exit('Unable to generate receipt PDF.');
}

if ($booking === null) {
    http_response_code(404);
    exit('Receipt not found.');
}

$method = $booking['payment_method'];
$status = $booking['payment']['status'];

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

function receiptEscape(mixed $value): string
{
    return htmlspecialchars(
        (string) $value,
        ENT_QUOTES | ENT_SUBSTITUTE,
        'UTF-8'
    );
}

function receiptMoney(float $value): string
{
    return 'Rp' . number_format($value, 0, ',', '.');
}

$date = (new DateTimeImmutable($booking['created_at']))
    ->setTimezone(new DateTimeZone('Asia/Jakarta'))
    ->format('d M Y, H:i');

$isPreOrder = $booking['scheduled_at'] !== null;

$scheduledDelivery = $isPreOrder
    ? (new DateTimeImmutable($booking['scheduled_at']))
        ->setTimezone(new DateTimeZone('Asia/Jakarta'))
        ->format('d M Y, H:i') . ' WIB'
    : 'As soon as possible';

$statusLabel = match ($status) {
    'Paid' => 'PAID',
    'AwaitingVerification' => 'WAITING VERIFICATION',
    default => 'PENDING CASH PAYMENT'
};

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
    <title>Receipt <?= receiptEscape($code) ?> - NovaPS</title>
    <link rel="stylesheet" href="<?= asset('/assets/css/tailwind.css') ?>">
    <style>
        /* Ukuran kertas struk: 80mm x 180mm (thermal receipt) */
        @page {
            size: 80mm 180mm;
            margin: 0;
        }

        @media print {
            html,
            body {
                width: 80mm !important;
                min-width: 0 !important;
                max-width: 80mm !important;
                height: auto !important;
                margin: 0 !important;
                padding: 0 !important;
                background: white !important;
            }

            main.receipt {
                width: 80mm !important;
                max-width: 80mm !important;
                margin: 0 !important;
                padding: 3mm !important;
                border: none !important;
                border-radius: 0 !important;
                box-shadow: none !important;
                background: white !important;
            }

            .no-print {
                display: none !important;
            }
        }

        body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 0;
            background: #f8fafc;
            width: 80mm;
        }

        main.receipt {
            width: 80mm;
            max-width: 80mm;
            margin: 0 auto;
            padding: 3mm;
            background: white;
            box-sizing: border-box;
        }

        .receipt-divider {
            border-bottom: 1px dashed #cbd5e1;
            margin: 6px 0;
        }

        .receipt-row {
            display: flex;
            justify-content: space-between;
            margin: 4px 0;
            font-size: 13px;
        }

        .receipt-row span:first-child {
            color: #64748b;
        }

        .receipt-row strong,
        .receipt-row span:last-child {
            font-weight: 700;
            color: #0f172a;
        }

        .receipt-total {
            font-size: 16px;
            font-weight: 700;
            margin-top: 8px;
        }

        .receipt-status {
            background: #f8fafc;
            padding: 8px;
            border-radius: 6px;
            text-align: center;
            margin-top: 10px;
        }

        .receipt-footer {
            font-size: 11px;
            color: #64748b;
            text-align: center;
            margin-top: 10px;
            line-height: 1.6;
        }

        .no-print {
            display: none;
        }
    </style>
    <!-- jsPDF + html2canvas via CDN untuk generate PDF di client -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
</head>
<body class="bg-slate-100 px-2 py-2">

<main class="receipt mx-auto max-w-107.5 rounded-[14px] bg-white p-7.5 shadow-[0_8px_28px_rgba(0,0,0,.07)]">
    <header class="text-center">
        <h1 class="m-0 text-3xl font-bold text-indigo-600">NovaPS</h1>
        <p class="my-1.25 text-xs text-slate-500">PLAYSTATION RENTAL</p>
        <p class="my-1.25 text-xs text-slate-500">ORDER RECEIPT</p>
    </header>

    <div class="receipt-divider"></div>

    <div class="receipt-row">
        <span>Booking Code</span>
        <strong><?= receiptEscape($code) ?></strong>
    </div>

    <div class="receipt-row">
        <span>Order Date</span>
        <span><?= receiptEscape($date) ?> WIB</span>
    </div>

    <div class="receipt-row">
        <span>Booking Type</span>
        <span><?= $isPreOrder ? 'Pre-order' : 'Rent Now' ?></span>
    </div>

    <div class="receipt-row">
        <span>Delivery Schedule</span>
        <span><?= receiptEscape($scheduledDelivery) ?></span>
    </div>

    <div class="receipt-row">
        <span>Customer</span>
        <span><?= receiptEscape($booking['customer']['full_name']) ?></span>
    </div>

    <div class="receipt-row">
        <span>Payment Method</span>
        <strong><?= receiptEscape($method) ?></strong>
    </div>

    <div class="receipt-divider"></div>

    <strong>Rental Details</strong>

    <?php foreach ($booking['items'] as $item): ?>
        <div class="receipt-item my-3.5 text-[13px]">
            <div class="receipt-row">
                <strong><?= receiptEscape($item['device_name']) ?></strong>
                <strong><?= receiptMoney((float) $item['total_cost']) ?></strong>
            </div>
            <div class="receipt-item-description mt-1.25 text-slate-500">
                <?= (int) $item['duration_days'] ?> day(s)
                ×
                <?= receiptMoney((float) $item['price_per_day']) ?>
            </div>
        </div>
    <?php endforeach; ?>

    <div class="receipt-divider"></div>

    <div class="receipt-row">
        <span>Rental Subtotal</span>
        <span><?= receiptMoney((float) $booking['rental_subtotal']) ?></span>
    </div>

    <div class="receipt-row">
        <span>Shipping Cost</span>
        <span><?= receiptMoney((float) $booking['shipping_cost']) ?></span>
    </div>

    <?php if ($booking['delivery_distance_meters'] !== null): ?>
        <div class="receipt-row text-slate-500">
            <span>Est. Distance</span>
            <span><?= number_format($booking['delivery_distance_meters'] / 1000, 2, '.', '') ?> km</span>
        </div>
    <?php endif; ?>

    <div class="receipt-divider"></div>

    <div class="receipt-row receipt-total text-lg font-bold">
        <span>TOTAL</span>
        <strong><?= receiptMoney((float) $booking['total_cost']) ?></strong>
    </div>

    <div class="receipt-divider"></div>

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

<script>
    // Tunggu sampai semua font dan resource dimuat, lalu generate PDF otomatis
    window.addEventListener('load', async () => {
        try {
            const receiptElement = document.querySelector('main.receipt');
            if (!receiptElement) return;

            // Render receipt ke canvas dengan skala tinggi untuk kualitas cetak
            const canvas = await html2canvas(receiptElement, {
                scale: 3,
                useCORS: true,
                logging: false,
                letterRendering: true,
                width: receiptElement.offsetWidth,
                height: receiptElement.offsetHeight
            });

            const imgData = canvas.toDataURL('image/png');

            const { jsPDF } = window.jspdf;
            // Ukuran kertas: 80mm x 180mm (sesuai struk thermal)
            const pdf = new jsPDF({
                orientation: 'p',
                unit: 'mm',
                format: [80, 180]
            });

            const imgProps = pdf.getImageProperties(imgData);
            const pdfWidth = 80;
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`receipt-<?= receiptEscape($code) ?>.pdf`);
        } catch (err) {
            console.error('Gagal generate PDF:', err);
            alert('Gagal mengunduh receipt PDF. Silakan coba lagi.');
        }
    });
</script>

</body>
</html>