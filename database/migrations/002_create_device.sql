/**
 * @file 002_create_device.sql
 * @description Device Inventory Management
 *
 * Membuat tabel device untuk menyimpan informasi inventaris
 * perangkat PlayStation yang digunakan dalam layanan rental.
 *
 * DEVICE CATEGORIES:
 * - PS3 : PlayStation 3.
 * - PS4 : PlayStation 4.
 *
 * DEVICE STATUS:
 * - Available   : Perangkat dapat dipertimbangkan untuk rental.
 * - Maintenance : Perangkat sedang dalam perawatan.
 *
 * BUSINESS RULES:
 * - Setiap perangkat memiliki serial number yang unik.
 * - Harga sewa harian harus lebih besar dari nol.
 * - Satu hari rental setara dengan 24 jam.
 * - Status Available tidak menjamin jadwal rental tersedia.
 * - Ketersediaan aktual diperiksa berdasarkan jadwal rental,
 *   status booking, dan status pembayaran melalui backend.
 *
 * RELATIONSHIPS:
 * - Direferensikan oleh rental.device_id.
 * - Satu perangkat dapat memiliki banyak riwayat rental.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

-- Harga sewa harian per device; 1 hari = 24 jam.
CREATE TABLE device
(
    -- Identitas unik perangkat.
    device_id      SERIAL PRIMARY KEY,
    device_name    VARCHAR(50)    NOT NULL,

    -- Kategori perangkat yang didukung sistem.
    category       VARCHAR(20)    NOT NULL CHECK (category IN ('PS3', 'PS4')),

    -- Nomor inventaris unik untuk setiap perangkat.
    serial_number  VARCHAR(50)    NOT NULL UNIQUE,

    -- Harga sewa harian dalam Rupiah.
    price_per_day  NUMERIC(10, 2) NOT NULL CHECK (price_per_day > 0),

    -- Status operasional perangkat, bukan status rental.
    status         VARCHAR(20)    NOT NULL DEFAULT 'Available'
        CHECK (status IN ('Available', 'Maintenance'))
);
