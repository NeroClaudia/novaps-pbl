<?php
/**
 * @file devices.php
 * @description Fungsi-fungsi untuk mengelola data perangkat (PlayStation) dan ketersediaan rental.
 * Pengembangan tambahan:
 * - Deteksi konflik jadwal rental berdasarkan rentang waktu.
 * - Penyediaan metadata konflik untuk notifikasi customer.
 * - Mempertahankan aturan ketersediaan device yang sudah ada.
 * - Penyediaan informasi penyewa dan reservasi perangkat khusus admin.
 *
 * Catatan: Fungsi ketersediaan perangkat yang sudah ada tetap dipertahankan.
 * @author NovaPS Team
 * @version 1.0.0
 */

declare(strict_types=1);

/**
 * Mengambil daftar semua perangkat beserta status rental aktif saat ini.
 * Menggunakan LEFT JOIN ke subquery untuk menentukan apakah device sedang disewa.
 *
 * @param PDO $pdo Koneksi database.
 * @return array Daftar perangkat dengan flag is_rented dan end_time rental aktif.
 */
function get_devices(PDO $pdo): array
{
    // Query utama untuk mengambil device dan status rental aktif terbaru
    $query = $pdo->query(
        "SELECT
            d.device_id,
            d.device_name,
            d.category,
            d.status,
            d.price_per_day,
            (active_rental.device_id IS NOT NULL) AS is_rented,
            to_char(
                active_rental.end_time,
                'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM'
            ) AS end_time
         FROM device d
         LEFT JOIN (
             SELECT
                 r.device_id,
                 MAX(r.end_time) AS end_time
             FROM v_rental r
             JOIN booking b
                 ON b.booking_id = r.booking_id
             JOIN payment p
                 ON p.booking_id = b.booking_id
            WHERE
                -- Kondisi 1: Rental sedang berlangsung (Rented/Overdue)
                r.rental_status IN ('Rented', 'Overdue')

                OR (
                    -- Kondisi 2: Pre-order sudah dibayar dan dikirim atau confirmed tapi jadwal sudah lewat
                    r.rental_status = 'Booked'
                    AND p.payment_status = 'Paid'
                    AND (
                        b.fulfillment_status = 'Shipped'

                        OR (
                            b.fulfillment_status = 'Confirmed'
                            AND b.scheduled_at IS NOT NULL
                            AND b.scheduled_at <
                                statement_timestamp()
                        )
                    )
                )

                OR (
                    -- Kondisi 3: Waktu rental sudah dimulai (start_time lewat) & payment belum expired
                    r.rental_status = 'Booked'
                    AND r.start_time <= statement_timestamp()
                    AND r.end_time > statement_timestamp()
                    AND p.payment_status IN (
                        'Pending',
                        'AwaitingVerification',
                        'Paid'
                    )
                    AND (
                        p.payment_status <> 'Pending'
                        OR p.payment_expires_at IS NULL
                        OR p.payment_expires_at > statement_timestamp()
                    )
                )
             GROUP BY r.device_id
         ) active_rental
             ON active_rental.device_id = d.device_id
         ORDER BY
             d.category ASC,
             d.device_name ASC,
             d.device_id ASC"
    );

    $devices = [];

    // Memproses hasil query dan mengonversi tipe data
    foreach ($query->fetchAll() as $device) {
        $devices[] = [
            'device_id' => (int) $device['device_id'],
            'device_name' => $device['device_name'],
            'category' => $device['category'],
            'status' => $device['status'],
            'price_per_day' => (float) $device['price_per_day'],
            // Normalisasi boolean dari PostgreSQL (bisa 't', 'f', 1, 0, true, false)
            'is_rented' => in_array(
                $device['is_rented'],
                [true, 1, '1', 't', 'true'],
                true
            ),
            'end_time' => $device['end_time'],
        ];
    }

    return $devices;
}

/**
 * Mengambil informasi penyewa dan reservasi perangkat untuk admin.
 *
 * Digunakan oleh Admin Device List API untuk menampilkan customer
 * yang sedang menyewa perangkat dan reservasi berikutnya.
 *
 * BUSINESS LOGIC:
 * - Current rental mencakup rental aktif, overdue, pengiriman,
 *   dan booking yang sudah memasuki jadwal penyewaan.
 * - Prioritaskan rental yang sedang berlangsung secara fisik.
 * - Next reservation mengambil reservasi mendatang terdekat.
 * - Abaikan booking yang dibatalkan dan pembayaran tidak valid.
 * - Gunakan full_name apabila username tidak tersedia.
 * - Setiap device maksimal memiliki satu current rental dan
 *   satu next reservation dalam hasil query.
 *
 * SECURITY:
 * - Fungsi ini hanya boleh digunakan oleh endpoint admin/owner
 *   yang telah melalui proses authorization.
 * - Jangan gunakan fungsi ini pada public atau customer API.
 *
 * @param PDO $pdo Koneksi database.
 * @return array Mapping informasi rental berdasarkan device_id.
 */

function get_admin_device_rentals(PDO $pdo): array
{
    $query = $pdo->query(
        "WITH valid_rentals AS (
            SELECT
                r.rental_id,
                r.device_id,
                r.rental_status,
                r.start_time,
                r.end_time,
                b.booking_code,
                b.fulfillment_status,
                b.scheduled_at,
                p.payment_status,
                u.username,
                u.full_name
            FROM v_rental r
            JOIN booking b
                ON b.booking_id = r.booking_id
            JOIN payment p
                ON p.booking_id = b.booking_id
            JOIN users u
                ON u.user_id = b.customer_id

            -- Hanya rental dan pembayaran yang masih valid.
            WHERE r.rental_status IN (
                'Booked', 'Rented', 'Overdue'
            )
            AND b.fulfillment_status <> 'Cancelled'
            AND p.payment_status IN (
                'Pending', 'AwaitingVerification', 'Paid'
            )
            AND (
                p.payment_status <> 'Pending'
                OR p.payment_expires_at IS NULL
                OR p.payment_expires_at > statement_timestamp()
            )
        ),

        current_rentals AS (
            SELECT DISTINCT ON (device_id)
                *
            FROM valid_rentals
            WHERE
                -- Rental yang sedang berlangsung secara fisik.
                rental_status IN ('Rented', 'Overdue')

                OR (
                    -- Perangkat sedang dikirim atau terlambat dikirim.
                    rental_status = 'Booked'
                    AND payment_status = 'Paid'
                    AND (
                        fulfillment_status = 'Shipped'
                        OR (
                            fulfillment_status = 'Confirmed'
                            AND scheduled_at IS NOT NULL
                            AND scheduled_at < statement_timestamp()
                        )
                    )
                )

                OR (
                    -- Booking sudah memasuki rentang waktu rental.
                    rental_status = 'Booked'
                    AND start_time <= statement_timestamp()
                    AND end_time > statement_timestamp()
                )

            -- Prioritaskan penyewa fisik sebelum reservasi.
            ORDER BY
                device_id,
                CASE
                    WHEN rental_status = 'Overdue' THEN 1
                    WHEN rental_status = 'Rented' THEN 2
                    WHEN fulfillment_status = 'Shipped' THEN 3
                    ELSE 4
                END,
                start_time ASC,
                rental_id ASC
        ),

        next_reservations AS (
            SELECT DISTINCT ON (vr.device_id)
                vr.*
            FROM valid_rentals vr
            WHERE vr.rental_status = 'Booked'
              AND vr.start_time > statement_timestamp()

              -- Jangan tampilkan current rental sebagai
              -- next reservation untuk device yang sama.
              AND NOT EXISTS (
                  SELECT 1
                  FROM current_rentals cr
                  WHERE cr.rental_id = vr.rental_id
              )

            -- Ambil reservasi mendatang yang paling dekat.
            ORDER BY
                vr.device_id,
                vr.start_time ASC,
                vr.rental_id ASC
        )

        SELECT
            d.device_id,

            -- Informasi penyewa atau booking saat ini.
            cr.rental_id AS current_rental_id,
            cr.username AS current_username,
            cr.full_name AS current_full_name,
            cr.booking_code AS current_booking_code,
            cr.rental_status AS current_rental_status,
            cr.fulfillment_status AS current_fulfillment_status,
            cr.payment_status AS current_payment_status,

            to_char(
                cr.start_time,
                'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM'
            ) AS current_start_time,

            to_char(
                cr.end_time,
                'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM'
            ) AS current_end_time,

            -- Informasi reservasi berikutnya.
            nr.rental_id AS next_rental_id,
            nr.username AS next_username,
            nr.full_name AS next_full_name,
            nr.booking_code AS next_booking_code,
            nr.rental_status AS next_rental_status,
            nr.fulfillment_status AS next_fulfillment_status,
            nr.payment_status AS next_payment_status,

            to_char(
                nr.start_time,
                'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM'
            ) AS next_start_time,

            to_char(
                nr.end_time,
                'YYYY-MM-DD\"T\"HH24:MI:SSTZH:TZM'
            ) AS next_end_time

        FROM device d

        LEFT JOIN current_rentals cr
            ON cr.device_id = d.device_id

        LEFT JOIN next_reservations nr
            ON nr.device_id = d.device_id

        ORDER BY d.device_id ASC"
    );

    $rentals = [];

    foreach ($query->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $deviceId = (int) $row['device_id'];

        // Nilai default apabila device tidak memiliki rental.
        $currentRental = null;
        $nextReservation = null;

        // Susun informasi penyewa atau booking saat ini.
        if ($row['current_rental_id'] !== null) {
            $username = trim(
                (string) ($row['current_username'] ?? '')
            );

            $currentRental = [
                'rental_id' => (int) $row['current_rental_id'],
                'username' => $row['current_username'],
                'full_name' => $row['current_full_name'],

                // Gunakan nama lengkap jika username kosong.
                'display_name' => $username !== ''
                    ? $username
                    : $row['current_full_name'],

                'booking_code' => $row['current_booking_code'],
                'rental_status' => $row['current_rental_status'],
                'fulfillment_status' => $row['current_fulfillment_status'],
                'payment_status' => $row['current_payment_status'],
                'start_time' => $row['current_start_time'],
                'end_time' => $row['current_end_time'],
            ];
        }

        // Susun informasi reservasi mendatang terdekat.
        if ($row['next_rental_id'] !== null) {
            $username = trim(
                (string) ($row['next_username'] ?? '')
            );

            $nextReservation = [
                'rental_id' => (int) $row['next_rental_id'],
                'username' => $row['next_username'],
                'full_name' => $row['next_full_name'],

                'display_name' => $username !== ''
                    ? $username
                    : $row['next_full_name'],

                'booking_code' => $row['next_booking_code'],
                'rental_status' => $row['next_rental_status'],
                'fulfillment_status' => $row['next_fulfillment_status'],
                'payment_status' => $row['next_payment_status'],
                'start_time' => $row['next_start_time'],
                'end_time' => $row['next_end_time'],
            ];
        }

        // Mapping berdasarkan ID untuk memudahkan proses merge.
        $rentals[$deviceId] = [
            'current_rental' => $currentRental,
            'next_reservation' => $nextReservation,
        ];
    }

    return $rentals;
}

/**
 * Mengambil daftar perangkat yang tersedia untuk disewa pada rentang waktu tertentu.
 * Menggunakan NOT EXISTS untuk mengecek konflik jadwal dengan rental yang sudah dibooking.
 *
 * @param PDO $pdo Koneksi database.
 * @param DateTimeImmutable $startTime Waktu mulai sewa.
 * @param DateTimeImmutable $endTime Waktu selesai sewa.
 * @param string|null $category Filter kategori opsional (PS4, PS5, dll).
 * @return array Daftar perangkat yang available dan tidak konflik jadwal.
 */
function get_available_devices(PDO $pdo, DateTimeImmutable $startTime, DateTimeImmutable $endTime,?string $category = null): array
{
    // Persiapkan parameter waktu untuk prepared statement
    $params = [
        'start_time' => $startTime->format('Y-m-d H:i:sP'),
        'end_time' => $endTime->format('Y-m-d H:i:sP'),
    ];

    $categoryFilter = '';

    // Tambahkan filter kategori jika diberikan
    if ($category !== null) {
        $categoryFilter = 'AND d.category = :category';
        $params['category'] = $category;
    }

    // Query kompleks dengan double NOT EXISTS untuk pengecekan ketersediaan
    $query = $pdo->prepare(
        "SELECT
            d.device_id,
            d.device_name,
            d.category,
            d.price_per_day
         FROM device d
         WHERE d.status = 'Available'
           {$categoryFilter}

           -- Cek 1: Device tidak sedang Overdue atau Rented tapi sudah lewat end_time
           AND NOT EXISTS (
               SELECT 1
               FROM v_rental held
               WHERE held.device_id = d.device_id
                 AND (
                     held.rental_status = 'Overdue'
                     OR (
                         held.rental_status = 'Rented'
                         AND held.end_time < statement_timestamp()
                     )
                 )
           )

           -- Cek 2: Device tidak memiliki booking aktif yang tumpang tindih (overlap)
           AND NOT EXISTS (
               SELECT 1
               FROM v_rental r
               JOIN booking b
                   ON b.booking_id = r.booking_id
               JOIN payment p
                   ON p.booking_id = b.booking_id
               WHERE r.device_id = d.device_id
                 AND r.rental_status IN (
                     'Booked', 'Rented', 'Overdue'
                 )
                 AND p.payment_status IN (
                     'Pending', 'AwaitingVerification', 'Paid'
                 )
                 AND (
                     -- Hanya cek expired jika status Pending
                     p.payment_status <> 'Pending'
                     OR p.payment_expires_at IS NULL
                     OR p.payment_expires_at > statement_timestamp()
                 )

                 AND b.fulfillment_status <> 'Cancelled'

                 AND (

                     -- Device sedang dalam pengiriman (Shipped & Paid)
                     (
                         b.fulfillment_status = 'Shipped'
                         AND p.payment_status = 'Paid'
                     )

                     OR

                     -- Pre-order Confirmed tapi jadwal kirim sudah lewat (delayed)
                     (
                         r.rental_status = 'Booked'
                         AND b.fulfillment_status = 'Confirmed'
                         AND p.payment_status = 'Paid'
                         AND b.scheduled_at IS NOT NULL
                         AND b.scheduled_at <
                             statement_timestamp()
                     )

                     OR

                     -- Normal reservation overlap (tumpang tindih waktu sewa)
                     (
                         r.start_time <
                             CAST(:end_time AS TIMESTAMPTZ)

                         AND r.end_time >
                             CAST(:start_time AS TIMESTAMPTZ)
                     )
                 )
           )
         ORDER BY
             d.category ASC,
             d.device_name ASC,
             d.device_id ASC"
    );

    $query->execute($params);

    $devices = [];

    foreach($query->fetchAll() as $device) {
        $devices[] = [
            'device_id' => (int) $device['device_id'],
            'device_name' => $device['device_name'],
            'category' => $device['category'],
            'price_per_day' => (float) $device['price_per_day'],
        ];
    }

    return $devices;
}

/**
 * Menghitung jumlah perangkat yang mengalami konflik jadwal rental
 * pada rentang waktu yang dipilih oleh customer.
 *
 * Digunakan untuk menyediakan metadata konflik pada Availability API
 * dan menampilkan notifikasi di halaman Order Form.
 *
 * BUSINESS LOGIC:
 * - Hanya menghitung device dengan status Available.
 * - Menghitung device unik agar tidak terjadi double counting.
 * - Memeriksa overlap menggunakan interval [start_time, end_time).
 * - Mengabaikan booking yang sudah dibatalkan.
 * - Mengabaikan pembayaran yang expired, rejected, atau cancelled.
 * - Mendukung filter kategori PS3 dan PS4.
 * - Tidak mengembalikan informasi pribadi customer lain.
 *
 * @param PDO $pdo Koneksi database.
 * @param DateTimeImmutable $startTime Waktu mulai sewa.
 * @param DateTimeImmutable $endTime Waktu selesai sewa.
 * @param string|null $category Filter kategori opsional.
 * @return array Metadata konflik jadwal rental.
 */
function get_device_schedule_conflicts(
    PDO $pdo,
    DateTimeImmutable $startTime,
    DateTimeImmutable $endTime,
    ?string $category = null
): array {
    // Persiapkan parameter waktu untuk prepared statement.
    $params = [
        'start_time' => $startTime->format('Y-m-d H:i:sP'),
        'end_time' => $endTime->format('Y-m-d H:i:sP'),
    ];

    $categoryFilter = '';

    // Tambahkan filter kategori jika diberikan.
    if ($category !== null) {
        $categoryFilter = 'AND d.category = :category';
        $params['category'] = $category;
    }

    // Hitung device unik yang memiliki jadwal rental bertabrakan.
    $query = $pdo->prepare(
        "SELECT
            COUNT(DISTINCT d.device_id) AS affected_units
         FROM device d
         JOIN v_rental r
             ON r.device_id = d.device_id
         JOIN booking b
             ON b.booking_id = r.booking_id
         JOIN payment p
             ON p.booking_id = b.booking_id
         WHERE d.status = 'Available'
           {$categoryFilter}

           -- Hanya rental yang masih aktif atau terreservasi.
           AND r.rental_status IN (
               'Booked', 'Rented', 'Overdue'
           )

           -- Abaikan pembayaran yang tidak lagi valid.
           AND p.payment_status IN (
               'Pending', 'AwaitingVerification', 'Paid'
           )

           -- Periksa masa berlaku pembayaran Pending.
           AND (
               p.payment_status <> 'Pending'
               OR p.payment_expires_at IS NULL
               OR p.payment_expires_at > statement_timestamp()
           )

           -- Abaikan booking yang sudah dibatalkan.
           AND b.fulfillment_status <> 'Cancelled'

           -- Deteksi overlap pada rentang waktu rental.
           AND r.start_time <
               CAST(:end_time AS TIMESTAMPTZ)

           AND r.end_time >
               CAST(:start_time AS TIMESTAMPTZ)"
    );

    $query->execute($params);

    $affectedUnits = (int) $query->fetchColumn();

    // Kembalikan metadata tanpa informasi sensitif customer.
    return [
        'has_conflict' => $affectedUnits > 0,
        'affected_units' => $affectedUnits,
    ];
}

/**
 * Mengambil detail harga dan status satu perangkat spesifik berdasarkan ID.
 *
 * @param PDO $pdo Koneksi database.
 * @param int $deviceId ID perangkat.
 * @return array|null Data perangkat atau null jika tidak ditemukan.
 */
function get_device_pricing(PDO $pdo, int $deviceId): ?array
{
    $stmt = $pdo->prepare(
        "SELECT
            device_id,
            device_name,
            category,
            status,
            price_per_day
         FROM device
         WHERE device_id = :device_id"
    );

    $stmt->execute(['device_id' => $deviceId]);

    $device = $stmt->fetch();

    if (!$device) {
        return null;
    }

    return [
        'device_id' => (int) $device['device_id'],
        'device_name' => $device['device_name'],
        'category' => $device['category'],
        'status' => $device['status'],
        'price_per_day' => (float) $device['price_per_day'],
    ];
}
