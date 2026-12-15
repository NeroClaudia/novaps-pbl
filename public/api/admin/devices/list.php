<?php
/**
 * @file list.php
 * @description Admin Device List API Endpoint
 *
 * Endpoint untuk admin mengambil daftar semua perangkat PlayStation (PS3/PS4).
 * Menggabungkan data dari get_devices(), serial_number dari tabel device,
 * serta informasi penyewa dan reservasi dari get_admin_device_rentals().
 *
 * FLOW:
 * 1. Validasi HTTP method = GET
 * 2. Admin authorization (require_login + DB role cross-check)
 * 3. Run maintenance: expire_unpaid_bookings() + mark_overdue()
 * 4. Ambil base device data via get_devices()
 * 5. Query serial_number untuk semua device
 * 6. Ambil informasi current rental dan next reservation
 * 7. Merge seluruh informasi ke base device array
 * 8. Return JSON response
 *
 * SECURITY FEATURES:
 * - require_login(['admin', 'owner']) via admin_device_authorize()
 * - Cross-check role dengan database (prevent session tampering)
 * - GET only untuk pengambilan data perangkat
 * - Cache-Control: private, no-store (dari _common.php header)
 * - Informasi penyewa hanya tersedia melalui endpoint admin/owner
 * - Tidak mengembalikan password, dokumen identitas, atau kontak customer
 *
 * REQUEST:
 * GET /api/admin/devices/list.php
 *
 * SUCCESS RESPONSE (200):
 * {
 *   "success": true,
 *   "data": [
 *     {
 *       "device_id": 1,
 *       "device_name": "PS3 - Unit 001",
 *       "category": "PS3",
 *       "serial_number": "NVPS-PS3-001",
 *       "price_per_day": 150000,
 *       "status": "Available",
 *       "is_rented": true,
 *       "end_time": "2026-12-16T14:00:00+07:00",
 *       "current_rental": {
 *         "rental_id": 1,
 *         "username": "customer01",
 *         "full_name": "Customer Example",
 *         "display_name": "customer01",
 *         "booking_code": "A7F3C921",
 *         "rental_status": "Rented",
 *         "fulfillment_status": "Complete",
 *         "payment_status": "Paid",
 *         "start_time": "2026-12-15T14:00:00+07:00",
 *         "end_time": "2026-12-16T14:00:00+07:00"
 *       },
 *       "next_reservation": null
 *     },
 *     ...
 *   ]
 * }
 *
 * ERROR RESPONSES:
 * - 405: METHOD_NOT_ALLOWED
 * - 401: UNAUTHORIZED
 * - 403: FORBIDDEN
 * - 500: SERVER_ERROR
 *
 * MAINTENANCE OPERATIONS (di awal):
 * - expire_unpaid_bookings(): batalkan booking yang expired
 *   (Pending + payment_expired)
 * - mark_overdue(): tandai rental overdue
 *   (Rented + end_time < now)
 *   Ini memastikan status rental konsisten sebelum list ditampilkan.
 *
 * DEVICE DATA SOURCE:
 * - get_devices(): base device info dan status ketersediaan.
 * - SELECT device_id, serial_number FROM device:
 *   mapping serial_number.
 * - get_admin_device_rentals():
 *   mapping current_rental dan next_reservation.
 * - Merge: base device + serial_number + informasi rental.
 *
 * @author NovaPS Team
 * @version 1.1.0
 */

declare(strict_types=1);

/**
 * LOAD COMMON HELPERS
 * ===================
 * Memuat:
 * - bootstrap.php (database, helpers)
 * - _common.php functions: admin_device_authorize,
 *   admin_device_require_csrf, dll
 */
require_once __DIR__ . '/_common.php';

/**
 * VALIDASI HTTP METHOD
 * ====================
 * Hanya GET allowed untuk pengambilan data perangkat.
 */
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_error('METHOD_NOT_ALLOWED', 'Gunakan GET', 405);
}

/**
 * AUTENTIKASI & AUTHORIZATION
 * ===========================
 * admin_device_authorize() melakukan:
 * 1. require_login(['admin', 'owner']) - validasi session & role
 * 2. Cross-check role dengan database (prevent session tampering)
 * 3. Return $auth array
 */
admin_device_authorize($pdo);

try {
    /**
     * MAINTENANCE OPERATIONS
     * ======================
     * Jalankan sebelum ambil data untuk memastikan
     * status rental up-to-date.
     *
     * expire_unpaid_bookings($pdo):
     * - Cari booking Pending dengan payment_expires_at < NOW()
     * - Update: booking.fulfillment_status='Cancelled',
     *   payment.payment_status='Expired'
     * - Lepaskan reservasi perangkat yang sudah expired
     *
     * mark_overdue($pdo):
     * - Cari rental Rented dengan end_time < NOW()
     * - Update: rental_status='Overdue'
     * - Device status tidak berubah, tetapi rental flagged overdue
     */
    expire_unpaid_bookings($pdo);
    mark_overdue($pdo);

    /**
     * LOAD DEVICE FUNCTIONS
     * =====================
     * get_devices() dari app/functions/devices.php:
     * Return array device dengan informasi dasar dan
     * status ketersediaan rental.
     *
     * get_admin_device_rentals():
     * Return mapping informasi penyewa dan reservasi
     * berikutnya berdasarkan device_id.
     */
    require_once __DIR__ . '/../../../../app/functions/devices.php';

    $base = get_devices($pdo);

    /**
     * QUERY SERIAL NUMBER UNTUK SEMUA DEVICE
     * ======================================
     * Ambil mapping device_id -> serial_number dari tabel device.
     * PDO::FETCH_ASSOC return array of:
     * ['device_id' => int, 'serial_number' => string]
     */
    $rows = $pdo->query(
        'SELECT device_id, serial_number FROM device'
    )->fetchAll(PDO::FETCH_ASSOC);

    /**
     * BUILD MAPPING ARRAY
     * ===================
     * $serials[device_id] = serial_number
     * Cast device_id ke int untuk consistent key.
     */
    $serials = [];

    foreach ($rows as $row) {
        $serials[(int) $row['device_id']] = $row['serial_number'];
    }

    /**
     * LOAD ADMIN RENTAL INFORMATION
     * =============================
     * Ambil informasi penyewa dan reservasi berikutnya
     * melalui fungsi khusus admin.
     *
     * Informasi customer tidak ditambahkan ke get_devices()
     * agar response fungsi umum tetap tidak berubah.
     */
    $rentalInformation = get_admin_device_rentals($pdo);

    /**
     * MERGE DEVICE INFORMATION
     * ========================
     * Loop through $base (by reference &$device).
     *
     * Tambahkan:
     * - serial_number
     * - current_rental
     * - next_reservation
     *
     * Gunakan NULL apabila device tidak memiliki rental
     * atau reservasi mendatang.
     */
    foreach ($base as &$device) {
        $deviceId = (int) $device['device_id'];

        $device['serial_number'] =
            $serials[$deviceId] ?? '';

        $device['current_rental'] =
            $rentalInformation[$deviceId]['current_rental'] ?? null;

        $device['next_reservation'] =
            $rentalInformation[$deviceId]['next_reservation'] ?? null;
    }

    /**
     * UNSET REFERENCE
     * ===============
     * Best practice: unset reference setelah loop by-reference.
     * Mencegah accidental modification di kode berikutnya.
     */
    unset($device);

    /**
     * SUCCESS RESPONSE
     * ================
     * Kembalikan daftar perangkat beserta informasi
     * penyewa dan reservasi kepada admin.
     */
    json_response([
        'success' => true,
        'data' => $base,
    ]);

} catch (Throwable $e) {
    error_log('Admin devices list: ' . $e->getMessage());
    json_error('SERVER_ERROR', 'Gagal mengambil perangkat', 500);
}