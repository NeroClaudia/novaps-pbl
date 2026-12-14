/**
 * @file 005_create_rental.sql
 * @description Rental Lifecycle & Schedule Management
 *
 * Membuat tabel rental untuk menyimpan setiap item perangkat
 * yang disewa dalam sebuah booking.
 *
 * RENTAL STATUS:
 * - Booked    : Perangkat telah direservasi.
 * - Rented    : Perangkat sedang disewa customer.
 * - Overdue   : Rental telah melewati batas waktu.
 * - Returned  : Perangkat telah dikembalikan.
 * - Cancelled : Rental dibatalkan.
 *
 * BUSINESS RULES:
 * - Satu record rental merepresentasikan satu perangkat
 *   dalam sebuah booking.
 * - Durasi rental minimal 24 jam dan kelipatan 24 jam.
 * - Harga sewa harian harus lebih besar dari nol.
 * - Perangkat yang sama tidak boleh muncul dua kali
 *   dalam satu booking.
 * - Waktu dan metode pembayaran denda harus konsisten.
 *
 * SCHEDULE MANAGEMENT:
 * - start_time menyimpan waktu mulai rental.
 * - duration_hours menyimpan durasi rental dalam jam.
 * - end_time dihitung melalui SQL view v_rental.
 * - Pencegahan jadwal bertabrakan dilakukan melalui
 *   schedule overlap query dan row-level locking pada backend.
 *
 * FINANCIAL MANAGEMENT:
 * - price_per_day menyimpan harga sewa pada transaksi.
 * - total_cost dihitung melalui SQL view v_rental.
 * - Denda keterlambatan dihitung oleh backend.
 *
 * RELATIONSHIPS:
 * - booking_id -> booking.booking_id.
 * - device_id  -> device.device_id.
 * - Direferensikan oleh rental_extension.rental_id.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

CREATE TABLE rental
(
    -- Identitas item rental.
    rental_id SERIAL PRIMARY KEY,

    -- Relasi booking dan perangkat yang disewa.
    -- Rental ikut terhapus jika booking dihapus.
    booking_id INT NOT NULL REFERENCES booking (booking_id) ON DELETE CASCADE,
    device_id INT NOT NULL REFERENCES device (device_id),

    -- Informasi periode rental.
    -- Durasi disimpan dalam jam dengan satuan 24 jam per hari.
    start_time TIMESTAMPTZ NOT NULL,
    duration_hours INT NOT NULL CHECK (duration_hours >= 24 AND MOD(duration_hours, 24) = 0),

    -- Snapshot harga sewa harian pada transaksi rental.
    price_per_day NUMERIC(10, 2) NOT NULL CHECK (price_per_day > 0),

    -- Status siklus penyewaan perangkat.
    rental_status VARCHAR(20) NOT NULL DEFAULT 'Booked'
        CHECK (rental_status IN (
                              'Booked',
                              'Rented',
                              'Overdue',
                              'Returned',
                              'Cancelled')
        ),

    -- Metadata waktu penyewaan dan pengembalian.
    rented_at TIMESTAMPTZ,
    overdue_at TIMESTAMPTZ,
    returned_at TIMESTAMPTZ,

    -- Catatan kondisi perangkat saat dikembalikan.
    condition_at_return VARCHAR(100),

    -- Informasi pembayaran denda keterlambatan.
    late_fee_paid_at TIMESTAMPTZ,
    late_fee_payment_method VARCHAR(20) CHECK (late_fee_payment_method IN ('Cash', 'QRIS')),

    -- Mencegah perangkat yang sama tercatat dua kali
    -- dalam satu booking.
    CONSTRAINT uq_booking_device UNIQUE (booking_id, device_id),

    -- Waktu dan metode pembayaran denda harus terisi
    -- bersamaan atau sama-sama bernilai NULL.
    CONSTRAINT chk_late_fee_payment_consistency CHECK (
        (late_fee_paid_at IS NULL) = (late_fee_payment_method IS NULL)
    )
);

-- INDEXES
-- Mendukung pencarian item rental berdasarkan booking.
CREATE INDEX idx_rental_booking ON rental (booking_id);

-- Mendukung pencarian riwayat dan jadwal perangkat.
CREATE INDEX idx_rental_device ON rental (device_id);

-- Mendukung filtering berdasarkan status rental.
CREATE INDEX idx_rental_status ON rental (rental_status);

-- Mendukung pencarian dan pengurutan waktu mulai rental.
CREATE INDEX idx_rental_start ON rental (start_time);
