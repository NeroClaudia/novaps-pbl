<?php

/**
 * @file bookings.php
 * @description Customer Booking & Rental Data Functions
 *
 * File berisi kumpulan fungsi untuk mengambil dan memproses
 * data booking, pembayaran, pengiriman, dan rental customer.
 *
 * BERISI HELPER FUNCTIONS:
 * 1. get_unpaid_booking()
 *    - Mengambil booking QRIS yang masih menunggu pembayaran.
 * 2. get_customer_booking()
 *    - Mengambil detail lengkap booking milik customer.
 * 3. get_customer_bookings()
 *    - Mengambil riwayat booking beserta item dan status UI.
 * 4. get_customer_rentals()
 *    - Mengambil daftar rental aktif dan rental yang sudah selesai.
 *
 * DATABASE TABLES:
 * - users   : Informasi customer.
 * - booking : Informasi pemesanan dan pengiriman.
 * - payment : Status pembayaran dan refund.
 * - device  : Informasi perangkat PlayStation.
 *
 * DATABASE VIEWS:
 * - v_rental:
 *   Menyediakan data rental beserta end_time dan total_cost
 *   yang dihitung berdasarkan durasi dan harga sewa harian.
 *
 * - v_booking_summary:
 *   Menyediakan ringkasan booking, status pembayaran,
 *   subtotal rental, biaya pengiriman, dan total biaya.
 *
 * BUSINESS RULES:
 * - Data booking dan rental difilter berdasarkan customer_id.
 * - Satu booking dapat memiliki beberapa item rental.
 * - Satu hari rental setara dengan 24 jam.
 * - Total biaya booking terdiri dari subtotal rental
 *   dan biaya pengiriman, tidak termasuk denda dan refund.
 * - Denda keterlambatan dihitung melalui calculate_late_fee().
 * - Status pembayaran dan fulfillment dipetakan menjadi
 *   status yang digunakan pada antarmuka customer.
 *
 * SECURITY:
 * - Menggunakan PDO prepared statements.
 * - Query dibatasi berdasarkan kepemilikan customer.
 * - Autentikasi dan validasi session dilakukan oleh caller.
 * - Seluruh fungsi bersifat read-only terhadap database.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

declare(strict_types=1);

/**
 * Mengambil satu booking customer yang masih menunggu pembayaran (khusus metode QRIS).
 * Digunakan untuk menampilkan status pembayaran yang sedang berjalan di dashboard/UI.
 *
 * @param PDO $pdo Koneksi database.
 * @param int $customerId ID pelanggan.
 * @return array|null Data booking atau null jika tidak ditemukan.
 */



/* =========================================
   UNPAID BOOKING
   ========================================= */

/**
 * get_unpaid_booking
 * ------------------
 * Mengambil satu booking QRIS milik customer yang masih
 * menunggu pembayaran dan belum melewati batas waktu.
 *
 * @param PDO $pdo Koneksi database.
 * @param int $customerId ID customer pemilik booking.
 * @return array|null Data booking atau null jika tidak ditemukan.
 *
 * BUSINESS LOGIC:
 * - fulfillment_status harus 'Pending'.
 * - payment_status harus 'Pending'.
 * - payment_method harus 'QRIS'.
 * - payment_expires_at harus lebih besar dari waktu query.
 * - Booking dengan deadline terdekat diprioritaskan.
 * - Jika deadline sama, booking_id terkecil diprioritaskan.
 *
 * QUERY:
 * Menggunakan v_booking_summary untuk memperoleh total biaya
 * booking tanpa melakukan agregasi rental secara manual.
 *
 * PAYMENT COUNTDOWN:
 * - EXTRACT(EPOCH FROM interval) menghasilkan selisih detik.
 * - CEIL() membulatkan sisa waktu ke atas.
 * - GREATEST(0, ...) mencegah nilai negatif.
 * - statement_timestamp() menggunakan waktu awal statement.
 *
 * RETURN:
 * - booking_code
 * - payment_method
 * - total_cost
 * - payment:
 *   - status
 *   - expires_at
 *   - seconds_left
 *
 * Mengembalikan null apabila tidak ada booking QRIS
 * yang memenuhi seluruh kondisi.
 */

function get_unpaid_booking(PDO $pdo, int $customerId): ?array
{
    // Ambil booking QRIS yang masih Pending melalui v_booking_summary.
    // Prioritaskan booking dengan batas waktu pembayaran terdekat.
    $stmt = $pdo->prepare(
        "SELECT
            booking_code,
            payment_method,
            payment_status,
            to_char(
                payment_expires_at,
                'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM'
            ) AS expires_at,
            CASE
                WHEN payment_expires_at IS NULL THEN NULL
                ELSE GREATEST(
                    0,
                    CEIL(EXTRACT(EPOCH FROM (
                        payment_expires_at - statement_timestamp()
                    )))
                )::INTEGER
            END AS seconds_left,
            total_cost
        FROM v_booking_summary
        WHERE customer_id = :customer_id
            AND fulfillment_status = 'Pending'
            AND payment_status = 'Pending'
            AND payment_method = 'QRIS'
            AND payment_expires_at > statement_timestamp()
        ORDER BY payment_expires_at ASC, booking_id ASC
        LIMIT 1"
    );

    // Eksekusi query dengan parameter customer_id
    $stmt->execute(['customer_id' => $customerId]);

    // Mengambil hasil fetch pertama
    $booking = $stmt->fetch();

    // Jika tidak ada booking yang sesuai, kembalikan null
    if (!$booking) {
        return null;
    }

    // Susun respons booking dan metadata countdown pembayaran.
    // Konversi nilai numerik database ke tipe data yang sesuai.
    return [
        'booking_code' => (string) $booking['booking_code'],
        'payment_method' => $booking['payment_method'],
        'total_cost' => (float) $booking['total_cost'],
        'payment' => [
            'status' => $booking['payment_status'],
            'expires_at' => $booking['expires_at'],
            'seconds_left' => $booking['seconds_left'] !== null ? (int) $booking['seconds_left'] : null
        ]
    ];
}


/* =========================================
   CUSTOMER BOOKING DETAIL
   ========================================= */

/**
 * get_customer_booking
 * --------------------
 * Mengambil detail lengkap satu booking berdasarkan
 * booking_code dan customer_id pemilik booking.
 *
 * @param PDO $pdo Koneksi database.
 * @param int $customerId ID customer pemilik booking.
 * @param string $bookingCode Kode unik booking.
 * @return array|null Detail booking atau null jika tidak ditemukan.
 *
 * QUERY RELATIONSHIPS:
 * - booking : Data utama booking dan pengiriman.
 * - users   : Nama customer.
 * - payment : Pembayaran, bukti pembayaran, dan refund.
 * - v_rental: Detail rental, end_time, dan total_cost.
 * - device  : Nama dan kategori perangkat.
 *
 * BUSINESS LOGIC:
 * 1. OWNERSHIP:
 *    Booking harus sesuai dengan booking_code dan customer_id.
 *    Customer tidak dapat mengambil booking milik customer lain
 *    selama caller menggunakan ID dari session yang valid.
 *
 * 2. MULTIPLE RENTAL ITEMS:
 *    Satu booking dapat memiliki beberapa perangkat.
 *    Query menghasilkan satu baris untuk setiap item rental.
 *    Informasi header booking diambil dari baris pertama.
 *
 * 3. PAYMENT COUNTDOWN:
 *    - Tanpa deadline: seconds_left = null.
 *    - Memiliki deadline tetapi status bukan Pending: 0.
 *    - Pending dengan deadline: sisa detik, minimal 0.
 *
 * 4. COST CALCULATION:
 *    - Biaya setiap item diperoleh dari v_rental.total_cost.
 *    - rental_subtotal = jumlah biaya seluruh item rental.
 *    - total_cost = rental_subtotal + shipping_cost.
 *    - Denda dan refund disajikan secara terpisah.
 *
 * 5. LATE FEE:
 *    Denda dihitung untuk rental dengan status Rented,
 *    Overdue, atau Returned menggunakan calculate_late_fee().
 *
 * 6. DELIVERY INFORMATION:
 *    Alamat menggunakan address_snapshot dari booking,
 *    bukan alamat customer terbaru pada tabel users.
 *
 * RETURN:
 * - Informasi booking dan fulfillment.
 * - Informasi customer.
 * - Informasi pembayaran dan refund.
 * - Daftar item rental beserta denda keterlambatan.
 * - Subtotal rental, biaya pengiriman, dan total biaya.
 * - Jarak dan estimasi durasi pengiriman.
 */
function get_customer_booking(PDO $pdo, int $customerId, string $bookingCode): ?array
{
    // Gabungkan header booking, customer, payment, dan item rental.
    // Gunakan v_rental untuk memperoleh end_time dan total_cost.
    $stmt = $pdo->prepare(
        "SELECT
            b.booking_code,
            b.created_at,
            b.scheduled_at,
            b.fulfillment_status,
            b.shipped_at,
            b.completed_at,
            b.cancel_reason,
            b.cancelled_at,
            b.address_snapshot,
            b.shipping_cost,
            b.delivery_distance_meters,
            b.delivery_duration_seconds,
            u.full_name,
            p.payment_method,
            p.payment_status,
            p.payment_verified_at,
            p.refund_status,
            p.refund_amount,
            p.refunded_at,
            p.refund_note,
            (p.payment_proof_url IS NOT NULL AND p.payment_proof_url <> '') AS proof_uploaded,
            to_char(
                p.payment_expires_at,
                'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM'
            ) AS expires_at,
            CASE
                WHEN p.payment_expires_at IS NULL THEN NULL
                WHEN p.payment_status <> 'Pending' THEN 0
                ELSE GREATEST(
                    0,
                    CEIL(EXTRACT(EPOCH FROM (
                        p.payment_expires_at - statement_timestamp()
                    )))
                )::INTEGER
            END AS seconds_left,
            r.device_id,
            d.device_name,
            d.category,
            r.duration_hours,
            r.price_per_day,
            r.total_cost,
            r.rental_status,
            r.start_time,
            r.end_time,
            r.rented_at,
            r.overdue_at,
            r.returned_at,
            r.late_fee_paid_at
        FROM booking b
        JOIN users u
            ON u.user_id = b.customer_id
        JOIN payment p
            ON p.booking_id = b.booking_id
        JOIN v_rental r
            ON r.booking_id = b.booking_id
        JOIN device d
            ON d.device_id = r.device_id
        WHERE b.booking_code = :booking_code
          AND b.customer_id = :customer_id
        ORDER BY r.device_id ASC"
    );

    // Eksekusi query
    $stmt->execute(['booking_code' => $bookingCode, 'customer_id' => $customerId]);

    // Mengambil semua baris karena satu booking bisa berisi banyak device
    $rows = $stmt->fetchAll();

    // Jika data tidak ditemukan
    if (!$rows) {
        return null;
    }

    // Informasi header booking sama pada setiap baris hasil JOIN.
    // Gunakan baris pertama sebagai sumber data header booking.
    // Siapkan koleksi item rental dan akumulator subtotal.
    $first = $rows[0];
    $items = [];
    $grandTotal = 0.0;

    // Iterasi setiap item rental dalam booking tersebut
    foreach ($rows as $row) {
        $itemCost = (float) $row['total_cost'];

        // Memetakan detail item ke dalam array
        $items[] = [
            'device_id' => (int) $row['device_id'],
            'device_name' => $row['device_name'],
            'category' => $row['category'],
            'duration_days' => intdiv(
                (int) $row['duration_hours'],
                24
            ),
            'price_per_day' => (float) $row['price_per_day'],
            'total_cost' => $itemCost,
            'rental_status' => $row['rental_status'],
            'start_time' => $row['start_time'],
            'end_time' => $row['end_time'],
            'rented_at' => $row['rented_at'],
            'overdue_at' => $row['overdue_at'],
            'returned_at' => $row['returned_at'],
            // Denda hanya dihitung untuk rental yang sudah berjalan
            // atau sudah dikembalikan (Rented, Overdue, Returned).
            'late_fee' => in_array($row['rental_status'], ['Rented', 'Overdue', 'Returned'], true)
                    ? calculate_late_fee($row['end_time'], $row['returned_at'])
                    : 0,
            'late_fee_paid_at' => $row['late_fee_paid_at']
        ];

        // Akumulasi subtotal rental tanpa biaya pengiriman,
        // denda keterlambatan, maupun pengurangan refund.
        $grandTotal += $itemCost;
    }

    // Gabungkan header booking, customer, pembayaran,
    // pengiriman, dan seluruh item rental dalam satu respons.
    return [
      'booking_code' => (string) $first['booking_code'],
      'fulfillment_status' => $first['fulfillment_status'],
      'scheduled_at' => $first['scheduled_at'],
      'shipped_at' => $first['shipped_at'],
      'completed_at' => $first['completed_at'],
      'created_at' => $first['created_at'],
      'cancel_reason' => $first['cancel_reason'],
      'cancelled_at' => $first['cancelled_at'],
      'customer' => [
        'full_name' => $first['full_name'],
        'address' => $first['address_snapshot']
      ],
      'payment_method' => $first['payment_method'],
      'payment' => [
        'status' => $first['payment_status'],
        'verified_at' => $first['payment_verified_at'],
        'proof_uploaded' => in_array($first['proof_uploaded'], [true, 1, '1', 't', 'true'], true),
        'expires_at' => $first['expires_at'],
        'seconds_left' => $first['seconds_left'] !== null ? (int) $first['seconds_left'] : null,
        'refund_status' => $first['refund_status'],
        'refund_amount' => $first['refund_amount'] !== null
            ? (float) $first['refund_amount']
            : null,
        'refunded_at' => $first['refunded_at'],
        'refund_note' => $first['refund_note'],
      ],
        'items' => $items,
        'rental_subtotal' => $grandTotal,
        'shipping_cost' => (int) $first['shipping_cost'],
        'delivery_distance_meters' =>
            $first['delivery_distance_meters'] !== null
                ? (int) $first['delivery_distance_meters']
                : null,
        'delivery_duration_seconds' =>
            $first['delivery_duration_seconds'] !== null
                ? (int) $first['delivery_duration_seconds']
                : null,
        'total_cost' =>
            $grandTotal + (int) $first['shipping_cost']
    ];
}


/* =========================================
   CUSTOMER BOOKING HISTORY
   ========================================= */

/**
 * get_customer_bookings
 * ---------------------
 * Mengambil seluruh riwayat booking milik customer
 * beserta item rental, pembayaran, dan status antarmuka.
 *
 * @param PDO $pdo Koneksi database.
 * @param int $customerId ID customer pemilik booking.
 * @return array Daftar booking atau array kosong.
 *
 * QUERY STRATEGY:
 * 1. Ambil ringkasan booking melalui v_booking_summary.
 * 2. JOIN booking dan payment untuk memperoleh atribut
 *    tambahan yang belum tersedia pada view.
 * 3. Ambil item rental setiap booking melalui v_rental.
 * 4. Gabungkan header booking dan item rental ke array hasil.
 *
 * DATABASE VIEWS:
 * - v_booking_summary:
 *   Menyediakan rental_subtotal, shipping_cost, total_cost,
 *   serta informasi status booking dan pembayaran.
 *
 * - v_rental:
 *   Menyediakan detail item rental dan total biaya per item.
 *
 * BUSINESS LOGIC:
 * - Hanya mengambil booking milik customer terkait.
 * - Seluruh status booking dapat ditampilkan.
 * - Booking terbaru ditampilkan terlebih dahulu.
 * - Item rental diurutkan berdasarkan rental_id ASC.
 * - Countdown hanya dihitung untuk pembayaran Pending
 *   yang memiliki payment_expires_at.
 * - Status pembayaran dan fulfillment dipetakan menjadi
 *   status UI tanpa mengubah status asli pada database.
 *
 * PERFORMANCE NOTE:
 * Menggunakan pola N+1 query:
 * - Satu query untuk seluruh header booking.
 * - Satu query tambahan untuk setiap booking.
 *
 * Prepared statement item digunakan kembali pada setiap
 * iterasi, tetapi jumlah eksekusi query tetap bergantung
 * pada jumlah booking milik customer.
 *
 * RETURN:
 * Koleksi booking yang mencakup informasi pemesanan,
 * pembayaran, biaya, status UI, dan daftar item rental.
 */
function get_customer_bookings(PDO $pdo, int $customerId): array
{
    // Ambil ringkasan booking melalui v_booking_summary.
    // JOIN booking dan payment untuk melengkapi atribut
    // pengiriman, pembatalan, dan bukti pembayaran.
    $stmt = $pdo->prepare(
        "SELECT
            s.booking_id,
            s.booking_code,
            b.address_snapshot,
            s.created_at,
            s.scheduled_at,
            s.fulfillment_status,
            b.shipped_at,
            b.completed_at,
            b.cancel_reason,
            s.payment_method,
            s.payment_status,
            s.payment_expires_at,
            p.payment_proof_url,
            s.shipping_cost,
            s.rental_subtotal,
            s.total_cost
        FROM v_booking_summary s
            JOIN booking b ON b.booking_id = s.booking_id
            JOIN payment p ON p.booking_id = s.booking_id
        WHERE s.customer_id = :customer_id
        ORDER BY s.created_at DESC, s.booking_id DESC"
    );

    // Eksekusi query utama
    $stmt->execute(['customer_id' => $customerId]);

    // Mengambil semua header booking
    $bookings = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Jika pelanggan tidak memiliki riwayat booking
    if (!$bookings) {
        return [];
    }

    // Siapkan prepared statement untuk mengambil item rental.
    // Statement digunakan kembali untuk setiap booking,
    // sehingga tidak perlu melakukan prepare di dalam loop.
    // Pola pengambilan data ini tetap menggunakan N+1 query.
    $itemStmt = $pdo->prepare(
        "SELECT
            r.device_id,
            d.device_name,
            d.category,
            r.duration_hours,
            r.total_cost,
            r.rental_status
         FROM v_rental r
         JOIN device d ON d.device_id = r.device_id
         WHERE r.booking_id = :booking_id
         ORDER BY r.rental_id ASC"
    );

    $result = [];

    // Iterasi setiap booking untuk memproses detail item dan status UI
    foreach ($bookings as $booking) {
        $itemStmt->execute([
            'booking_id' => (int) $booking['booking_id']
        ]);

        $items = [];
        $rentalStatuses = [];

        // Ambil semua item device dalam booking ini
        foreach ($itemStmt->fetchAll(PDO::FETCH_ASSOC) as $item) {
            $rentalStatuses[] = $item['rental_status'];

            $items[] = [
                'device_id' => (int) $item['device_id'],
                'device_name' => $item['device_name'],
                'category' => $item['category'],
                'duration_days' => intdiv(
                    (int) $item['duration_hours'],
                    24
                ),
                'total_cost' => (float) $item['total_cost'],
                'rental_status' => $item['rental_status']
            ];
        }

        $paymentStatus = $booking['payment_status'];

        // Menghitung sisa waktu pembayaran (deadline)
        $isPending = $paymentStatus === 'Pending';
        $hasDeadline = $booking['payment_expires_at'] !== null;

        $expiresAt = $hasDeadline
            ? new DateTimeImmutable($booking['payment_expires_at'])
            : null;

        $secondsLeft = $isPending && $expiresAt !== null
            ? max(0, $expiresAt->getTimestamp() - time())
            : null;

        $fulfillmentStatus = $booking['fulfillment_status'];


        /**
         * UI STATUS MAPPING
         * =================
         * Memetakan kombinasi payment_status dan
         * fulfillment_status menjadi label status customer.
         *
         * Urutan kondisi menentukan prioritas status.
         * match (true) menggunakan kondisi pertama
         * yang menghasilkan nilai true.
         *
         * STATUS MAPPING:
         * - Rejected                  -> rejected
         * - Cancelled / Expired       -> canceled
         * - Pending (Cash)            -> pending
         * - Pending (non-Cash)        -> not-paid
         * - AwaitingVerification      -> pending
         * - Paid + Confirmed          -> confirmed
         * - Paid + Shipped            -> shipped
         * - Paid + Complete           -> complete
         * - Kondisi lainnya           -> pending
         *
         * Status UI hanya digunakan untuk presentasi data.
         * Tidak melakukan perubahan status pada database.
         */
        $uiStatus = match (true) {
            $paymentStatus === 'Rejected'
                => 'rejected',

            $fulfillmentStatus === 'Cancelled',
            in_array(
                $paymentStatus,
                ['Cancelled', 'Expired'],
                true
            ) => 'canceled',

            $paymentStatus === 'Pending'
                && $booking['payment_method'] === 'Cash'
                => 'pending',

            $paymentStatus === 'Pending'
                => 'not-paid',

            $paymentStatus === 'AwaitingVerification'
                => 'pending',

            $paymentStatus === 'Paid'
                && $fulfillmentStatus === 'Confirmed'
                => 'confirmed',

            $paymentStatus === 'Paid'
                && $fulfillmentStatus === 'Shipped'
                => 'shipped',

            $paymentStatus === 'Paid'
                && $fulfillmentStatus === 'Complete'
                => 'complete',

            default => 'pending'
        };

        // Memasukkan hasil pemrosesan ke array final
        $result[] = [
            'booking_code' => (string) $booking['booking_code'],
            'created_at' => (new DateTimeImmutable(
                $booking['created_at']
            ))->format(DATE_ATOM),
            'address' => $booking['address_snapshot'],
            'cancel_reason' => $booking['cancel_reason'],
            'payment_method' => $booking['payment_method'],
            'payment_status' => $paymentStatus,
            'fulfillment_status' => $fulfillmentStatus,
            'scheduled_at' => $booking['scheduled_at'],
            'shipped_at' =>  $booking['shipped_at'],
            'completed_at' => $booking['completed_at'],
            'status' => $uiStatus,
            'rental_statuses' => $rentalStatuses,
            'shipping_cost' => (int) $booking['shipping_cost'],
            'rental_subtotal' => (float) $booking['rental_subtotal'],
            'total_cost' => (float) $booking['total_cost'],
            'payment' => [
                'expires_at' => $expiresAt?->format(DATE_ATOM),
                'seconds_left' => $secondsLeft,
                'proof_uploaded' => !empty(
                    $booking['payment_proof_url']
                )
            ],
            'items' => $items
        ];
    }

    // Mengembalikan koleksi booking yang sudah diproses
    return $result;
}


/* =========================================
   CUSTOMER RENTAL HISTORY
   ========================================= */

/**
 * get_customer_rentals
 * --------------------
 * Mengambil daftar item rental milik customer yang
 * sedang berjalan atau sudah dikembalikan.
 *
 * @param PDO $pdo Koneksi database.
 * @param int $customerId ID customer pemilik rental.
 * @return array Daftar item rental atau array kosong.
 *
 * QUERY RELATIONSHIPS:
 * - v_rental: Informasi rental, end_time, dan total_cost.
 * - booking : Kepemilikan customer dan alamat pengiriman.
 * - payment : Validasi status pembayaran.
 * - device  : Informasi nama dan kategori perangkat.
 *
 * BUSINESS RULES:
 * - Booking harus dimiliki oleh customer terkait.
 * - payment_status harus 'Paid'.
 * - fulfillment_status harus 'Complete'.
 * - rental_status harus salah satu dari:
 *   - Rented   : Perangkat sedang disewa.
 *   - Overdue  : Rental melewati batas waktu.
 *   - Returned : Perangkat sudah dikembalikan.
 *
 * SORTING:
 * 1. Rental aktif ditampilkan sebelum rental Returned.
 * 2. end_time terdekat diprioritaskan.
 * 3. Jika end_time sama, rental_id terbesar diprioritaskan.
 *
 * TIME HANDLING:
 * - DateTimeImmutable digunakan untuk memproses waktu.
 * - DATE_ATOM digunakan untuk format timestamp ISO 8601.
 * - end_timestamp menggunakan Unix timestamp dalam detik.
 * - returned_at bernilai null jika belum dikembalikan.
 *
 * LATE FEE:
 * - Denda dihitung menggunakan calculate_late_fee().
 * - late_fee_paid_at menunjukkan waktu pembayaran denda.
 * - returned_late bernilai true jika perangkat dikembalikan
 *   setelah end_time, terlepas dari jumlah dendanya.
 *
 * RETURN:
 * Daftar item rental beserta informasi perangkat,
 * durasi, biaya, status, batas waktu, dan denda.
 */
function get_customer_rentals(PDO $pdo, int $customerId): array
{
    // Ambil rental milik customer dari booking yang sudah
    // dibayar dan proses fulfillment-nya telah selesai.
    // Prioritaskan rental aktif sebelum rental Returned.
    $stmt = $pdo->prepare(
        "SELECT
            r.rental_id,
            r.device_id,
            r.rental_status,
            r.duration_hours,
            r.total_cost,
            r.end_time,
            r.rented_at,
            r.overdue_at,
            r.returned_at,
            r.late_fee_paid_at,
            r.price_per_day,
            d.device_name,
            d.category,
            b.booking_code,
            b.address_snapshot
         FROM v_rental r
         JOIN booking b ON b.booking_id = r.booking_id
         JOIN payment p ON p.booking_id = b.booking_id
         JOIN device d ON d.device_id = r.device_id
         WHERE b.customer_id = :customer_id
           AND p.payment_status = 'Paid'
           AND b.fulfillment_status = 'Complete'
           AND r.rental_status IN (
               'Rented', 'Overdue', 'Returned'
           )
         ORDER BY
           CASE WHEN r.rental_status = 'Returned'
               THEN 1 ELSE 0 END,
           r.end_time ASC,
           r.rental_id DESC"
    );

    // Eksekusi query
    $stmt->execute(['customer_id' => $customerId]);

    $result = [];

    // Iterasi hasil fetch
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        // Konversi batas waktu rental untuk kebutuhan
        // timestamp ISO 8601 dan Unix timestamp.
        $endTime = new DateTimeImmutable($row['end_time']);

        // Waktu pengembalian bersifat nullable karena perangkat
        // mungkin masih disewa atau belum dikembalikan.
        $returnedAt = $row['returned_at'] !== null
            ? new DateTimeImmutable($row['returned_at'])
            : null;

        // Pemetaan data rental untuk API response
        $result[] = [
            'rental_id' => (int) $row['rental_id'],
            'booking_code' => (string) $row['booking_code'],
            'device_id' => (int) $row['device_id'],
            'device_name' => (string) $row['device_name'],
            'category' => (string) $row['category'],
            'address' => (string) $row['address_snapshot'],
            'duration_days' => intdiv(
                (int) $row['duration_hours'],
                24
            ),
            'price_per_day' => (float) $row['price_per_day'],
            'total_cost' => (float) $row['total_cost'],
            'rental_status' => (string) $row['rental_status'],
            'end_time' => $endTime->format(DATE_ATOM),
            'end_timestamp' => $endTime->getTimestamp(),
            'returned_at' => $returnedAt?->format(DATE_ATOM),
            // Hitung denda berdasarkan batas waktu rental dan
            // waktu pengembalian melalui helper calculate_late_fee().
            'late_fee' => calculate_late_fee($row['end_time'], $row['returned_at']),
            'late_fee_paid_at' => $row['late_fee_paid_at'],
            // Tandai pengembalian yang melewati batas waktu rental.
            // Flag ini tidak menunjukkan apakah denda sudah dibayar
            // atau apakah keterlambatan menghasilkan nominal denda.
            'returned_late' => $returnedAt !== null
                && $returnedAt->getTimestamp() >
                   $endTime->getTimestamp()
        ];
    }

    // Mengembalikan daftar rental yang sudah diproses
    return $result;
}
