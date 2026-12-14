/**
 * @file 004_create_payment.sql
 * @description Payment & Refund Management
 *
 * Membuat tabel payment untuk menyimpan informasi pembayaran,
 * verifikasi pembayaran, dan pengembalian dana customer.
 *
 * PAYMENT METHODS:
 * - QRIS : Pembayaran melalui QRIS.
 * - Cash : Pembayaran tunai.
 *
 * PAYMENT STATUS:
 * - Pending              : Menunggu pembayaran.
 * - AwaitingVerification : Menunggu verifikasi pembayaran.
 * - Paid                 : Pembayaran telah diverifikasi.
 * - Expired              : Batas waktu pembayaran terlewati.
 * - Rejected             : Pembayaran ditolak.
 * - Cancelled            : Pembayaran dibatalkan.
 *
 * REFUND STATUS:
 * - NotRequired : Pengembalian dana tidak diperlukan.
 * - UnderReview : Admin sedang memeriksa penerimaan dana.
 * - Pending     : Dana diterima dan menunggu pengembalian.
 * - Refunded    : Dana telah dikembalikan.
 *
 * BUSINESS RULES:
 * - Setiap booking memiliki maksimal satu record payment.
 * - Refund dikelola secara manual melalui admin.
 * - Refund selain NotRequired hanya berlaku untuk QRIS
 *   dengan payment status Rejected, Expired, atau Cancelled.
 * - Pembayaran Paid wajib memiliki waktu verifikasi.
 * - Nominal dan timestamp refund harus konsisten
 *   dengan refund status.
 *
 * RELATIONSHIPS:
 * - booking_id  -> booking.booking_id (unique).
 * - refunded_by -> users.user_id.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

CREATE TABLE payment (

    -- Primary key pembayaran.
    payment_id              SERIAL PRIMARY KEY,

    -- Satu booking memiliki maksimal satu record payment.
    -- Payment ikut terhapus jika booking dihapus.
    booking_id              INT NOT NULL UNIQUE REFERENCES booking(booking_id) ON DELETE CASCADE,

    -- Metode dan status pembayaran.
    payment_method          VARCHAR(20) NOT NULL CHECK (payment_method IN ('QRIS', 'Cash')),
    payment_status          VARCHAR(30) NOT NULL DEFAULT 'Pending' CHECK (payment_status IN (
        'Pending',
        'AwaitingVerification',
        'Paid',
        'Expired',
        'Rejected',
        'Cancelled'
        )),

    -- Batas waktu pembayaran dan lokasi bukti pembayaran.
    payment_expires_at      TIMESTAMPTZ,
    payment_proof_url       VARCHAR(255),

    -- Metadata pembayaran dan verifikasi.
    payment_verified_at     TIMESTAMPTZ,
    paid_at                 TIMESTAMPTZ,

    -- Informasi pengembalian dana.
    refund_status           VARCHAR(20) NOT NULL DEFAULT 'NotRequired',
    refund_amount           NUMERIC(12, 2),
    refund_received_at      TIMESTAMPTZ,
    refunded_at             TIMESTAMPTZ,

    -- Staff yang menyelesaikan refund dan catatan refund.
    refunded_by             INT REFERENCES users(user_id) ON DELETE SET NULL,
    refund_note             VARCHAR(255),

    -- Membatasi nilai refund status yang diperbolehkan.
    CONSTRAINT chk_refund_status
    CHECK (
        refund_status IN (
            'NotRequired',
            'UnderReview',
            'Pending',
            'Refunded'
        )
    ),

    -- Menjaga konsistensi data berdasarkan refund status.
    CONSTRAINT chk_refund_consistency
    CHECK (
        (
            -- Belum ada nominal dana yang dikonfirmasi.
            refund_status IN ('NotRequired', 'UnderReview')
                AND refund_amount IS NULL
                AND refund_received_at IS NULL
                AND refunded_at IS NULL
                AND refunded_by IS NULL
        )
        OR
        (
            -- Dana telah diterima, tetapi belum dikembalikan.
            refund_status = 'Pending'
                AND refund_amount IS NOT NULL
                AND refund_amount > 0
                AND refund_received_at IS NOT NULL
                AND refunded_at IS NULL
                AND refunded_by IS NULL
        )
        OR
        (
            -- Dana telah dikembalikan.
            -- Waktu refund tidak boleh mendahului penerimaan dana.
            refund_status = 'Refunded'
                AND refund_amount IS NOT NULL
                AND refund_amount > 0
                AND refund_received_at IS NOT NULL
                AND refunded_at IS NOT NULL
                AND refunded_at >= refund_received_at
        )
    ),

    -- Refund selain NotRequired hanya diperbolehkan
    -- untuk pembayaran QRIS yang tidak berhasil diselesaikan.
    CONSTRAINT chk_refund_eligibility
    CHECK (
        refund_status = 'NotRequired'
        OR (
            payment_method = 'QRIS'
            AND payment_status IN (
                'Rejected',
                'Expired',
                'Cancelled'
            )
        )
    ),

    -- Payment berstatus Paid wajib memiliki waktu verifikasi.
    -- Selain Paid, waktu verifikasi harus bernilai NULL.
    CONSTRAINT chk_payment_consistency
    CHECK ((payment_status = 'Paid') = (payment_verified_at IS NOT NULL))
);
