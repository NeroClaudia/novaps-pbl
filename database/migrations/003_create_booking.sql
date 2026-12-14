/**
 * @file 003_create_booking.sql
 * @description Booking & Delivery Management
 *
 * Membuat tabel booking untuk menyimpan informasi utama
 * pemesanan, customer, fulfillment, dan pengiriman.
 *
 * FULFILLMENT STATUS:
 * - Pending   : Booking menunggu proses konfirmasi.
 * - Confirmed : Booking telah dikonfirmasi.
 * - Shipped   : Perangkat sedang dalam pengiriman.
 * - Complete  : Proses serah terima telah selesai.
 * - Cancelled : Booking dibatalkan.
 *
 * BOOKING TYPES:
 * - Rent Now  : Pemesanan untuk penyewaan langsung.
 * - Pre-order : Pemesanan berdasarkan jadwal mendatang.
 *
 * BUSINESS RULES:
 * - Setiap booking memiliki booking_code yang unik.
 * - Satu booking dapat memiliki beberapa item rental.
 * - Alamat pengiriman disimpan sebagai snapshot.
 * - Biaya, jarak, dan durasi pengiriman tidak boleh negatif.
 * - Jarak dan durasi pengiriman harus tersedia bersamaan
 *   atau keduanya bernilai NULL.
 *
 * RELATIONSHIPS:
 * - customer_id -> users.user_id.
 * - staff_id    -> users.user_id.
 * - Direferensikan oleh payment dan rental.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

CREATE TABLE booking (

    -- Primary key dan kode referensi booking.
    -- Booking code dibuat otomatis dalam format 8 karakter.
    booking_id              SERIAL PRIMARY KEY,
    booking_code            VARCHAR(8) NOT NULL UNIQUE
        DEFAULT UPPER(SUBSTR(MD5(RANDOM()::text || CLOCK_TIMESTAMP()::text), 1, 8)),

    -- Customer pemilik booking dan staff yang menangani.
    customer_id             INT NOT NULL REFERENCES users(user_id),
    staff_id                INT REFERENCES users(user_id),

    -- Status proses fulfillment booking.
    fulfillment_status      VARCHAR(20) NOT NULL DEFAULT 'Pending'
        CHECK (fulfillment_status IN (
                'Pending',
                'Confirmed',
                'Shipped',
                'Complete',
                'Cancelled'
            )
        ),

    -- Informasi waktu dan biaya pengiriman.
    scheduled_at            TIMESTAMPTZ,
    shipped_at              TIMESTAMPTZ,
    shipping_cost           INTEGER NOT NULL DEFAULT 0,
    completed_at            TIMESTAMPTZ,

    -- Metadata pembuatan dan pembatalan booking.
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancel_reason           VARCHAR(255),
    cancelled_at            TIMESTAMPTZ,

    -- Snapshot alamat saat booking dibuat.
    -- Perubahan alamat profil tidak mengubah alamat booking.
    address_snapshot        TEXT NOT NULL,

    -- Koordinat lokasi tujuan pengiriman.
    delivery_latitude         NUMERIC(10, 7),
    delivery_longitude        NUMERIC(10, 7),

    -- Informasi estimasi perjalanan pengiriman.
    delivery_distance_meters  INTEGER,
    delivery_duration_seconds INTEGER,

    -- Catatan tambahan dari customer.
    additional_notes          VARCHAR(300),

    -- Jarak pengiriman dalam meter tidak boleh negatif.
    CONSTRAINT chk_delivery_distance
        CHECK (delivery_distance_meters >= 0),

    -- Durasi pengiriman dalam detik tidak boleh negatif.
    CONSTRAINT chk_delivery_duration
        CHECK (delivery_duration_seconds >= 0),

    -- Biaya pengiriman tidak boleh negatif.
    CONSTRAINT chk_shipping_cost
        CHECK (shipping_cost >= 0),

    -- Menjaga konsistensi pasangan data jarak dan durasi.
    -- Keduanya harus terisi atau sama-sama NULL.
    CONSTRAINT chk_delivery_route_consistency
        CHECK (
            (delivery_distance_meters IS NULL) =
            (delivery_duration_seconds IS NULL)
        )
);

-- INDEXES
-- Mendukung pencarian riwayat booking berdasarkan customer.
CREATE INDEX idx_booking_customer ON booking(customer_id);

-- Mendukung filtering booking berdasarkan fulfillment status.
CREATE INDEX idx_booking_fulfillment ON booking(fulfillment_status);
