/**
 * @file 006_create_rental_extension.sql
 * @description Rental Extension Management
 *
 * Membuat tabel rental_extension untuk menyimpan pengajuan
 * perpanjangan durasi rental oleh customer.
 *
 * EXTENSION STATUS:
 * - PendingPayment       : Menunggu pembayaran perpanjangan.
 * - AwaitingVerification : Menunggu verifikasi pembayaran.
 * - Approved             : Pengajuan disetujui.
 * - Rejected             : Pengajuan ditolak.
 * - Expired              : Pengajuan telah kedaluwarsa.
 *
 * BUSINESS RULES:
 * - Tambahan durasi setiap pengajuan antara 1 sampai 6 hari.
 * - Setiap rental hanya boleh memiliki satu pengajuan aktif.
 * - Pengajuan Approved dan Rejected wajib memiliki
 *   informasi waktu review dan reviewer.
 * - Bukti pembayaran wajib tersedia pada pengajuan
 *   AwaitingVerification dan Approved.
 * - Validasi total durasi dan konflik jadwal dilakukan
 *   melalui backend sebelum perpanjangan disetujui.
 *
 * FINANCIAL MANAGEMENT:
 * - Perpanjangan yang disetujui diperhitungkan melalui
 *   SQL view v_rental_financials.
 * - Pendapatan rental awal dan perpanjangan dipisahkan
 *   untuk menghindari double counting pada laporan.
 *
 * RELATIONSHIPS:
 * - rental_id   -> rental.rental_id.
 * - reviewed_by -> users.user_id.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

CREATE TABLE rental_extension (

    -- Identitas pengajuan perpanjangan.
    extension_id                    SERIAL PRIMARY KEY,

    -- Rental yang akan diperpanjang.
    rental_id                       INT NOT NULL REFERENCES rental(rental_id),

    -- Tambahan durasi dalam satuan hari.
    extra_days                      INT NOT NULL CHECK (extra_days BETWEEN 1 AND 6),

    -- Status pengajuan perpanjangan.
    status                          VARCHAR(25) NOT NULL
        DEFAULT 'PendingPayment'
        CHECK (status IN (
            'PendingPayment',
            'AwaitingVerification',
            'Approved',
            'Rejected',
            'Expired'
        )),

    -- Lokasi bukti pembayaran perpanjangan.
    payment_proof_url               VARCHAR(255),

    -- Metadata pembuatan dan review pengajuan.
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at                     TIMESTAMPTZ,
    reviewed_by                     INT REFERENCES users(user_id),

    -- Menjaga konsistensi informasi review.
    CONSTRAINT chk_extension_review CHECK (
        (
            -- Pengajuan yang telah diputuskan wajib
            -- memiliki waktu review dan reviewer.
            status IN ('Approved', 'Rejected')
                AND reviewed_at IS NOT NULL
                AND reviewed_by IS NOT NULL
        )
        OR
        (
            -- Pengajuan yang belum diputuskan atau expired
            -- tidak memiliki metadata review.
            status IN (
                'PendingPayment',
                'AwaitingVerification',
                'Expired'
            )
            AND reviewed_at IS NULL
            AND reviewed_by IS NULL
        )
    ),

    -- Bukti pembayaran wajib tersedia ketika pengajuan
    -- menunggu verifikasi atau telah disetujui.
    CONSTRAINT chk_extension_proof CHECK (
        status NOT IN (
            'AwaitingVerification',
            'Approved'
        )
        OR payment_proof_url IS NOT NULL
    )
);

-- INDEXES

-- Partial unique index:
-- Hanya menerapkan aturan unique pada pengajuan aktif.
-- Pengajuan yang sudah selesai tetap dapat disimpan
-- sebagai riwayat perpanjangan.

-- Hanya boleh ada satu pengajuan yang belum selesai untuk setiap rental.
CREATE UNIQUE INDEX uq_active_rental_extension ON rental_extension(rental_id)
WHERE status IN (
    'PendingPayment',
    'AwaitingVerification'
);

-- Mendukung filtering pengajuan berdasarkan status.
CREATE INDEX idx_extension_status ON rental_extension(status);
