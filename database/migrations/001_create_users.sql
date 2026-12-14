/**
 * @file 001_create_users.sql
 * @description User Management & Identity Verification
 *
 * Membuat tabel users untuk menyimpan informasi akun,
 * autentikasi, role, dan verifikasi identitas pengguna.
 *
 * USER ROLES:
 * - customer : Pengguna layanan penyewaan PlayStation.
 * - admin    : Pengelola operasional rental.
 * - owner    : Pemilik usaha.
 *
 * IDENTITY STATUS:
 * - Missing  : Dokumen identitas belum tersedia.
 * - Pending  : Dokumen menunggu verifikasi.
 * - Verified : Dokumen telah diverifikasi.
 * - Rejected : Dokumen ditolak.
 *
 * RELATIONSHIPS:
 * - identity_verified_by -> users.user_id (self-reference).
 * - Direferensikan oleh booking, payment, dan rental_extension.
 *
 * SECURITY:
 * - Password dan recovery PIN disimpan dalam bentuk hash.
 * - Email bersifat unik tanpa membedakan huruf besar/kecil.
 * - Dokumen identitas disimpan melalui Supabase Storage.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

CREATE TABLE users
(
    -- Primary key dan role pengguna.
    user_id                     SERIAL PRIMARY KEY,
    role                        VARCHAR(20)  NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin', 'owner')),

    -- Informasi profil dan kontak pengguna.
    full_name                   VARCHAR(100) NOT NULL,
    phone                       VARCHAR(20) UNIQUE,
    email                       VARCHAR(100),
    username                    VARCHAR(50) UNIQUE,
    address                     VARCHAR(255),

    -- Informasi autentikasi dan pemulihan akun.
    password_hash               VARCHAR(255),
    recovery_pin_hash           VARCHAR(255),

    -- Informasi dokumen dan status verifikasi identitas.
    identity_doc_type           VARCHAR(20) CHECK (identity_doc_type IN ('Kartu Pelajar', 'KTP', 'SIM', 'KTM')),
    identity_doc_url            VARCHAR(255),
    identity_status             VARCHAR(20) NOT NULL DEFAULT 'Missing',
    identity_reject_reason      VARCHAR(255),

    -- Metadata verifikasi identitas.
    -- ID verifier menjadi NULL jika akun verifier dihapus.
    identity_verified_at        TIMESTAMPTZ,
    identity_verified_by        INT REFERENCES users(user_id) ON DELETE SET NULL,

    -- Customer wajib memiliki nomor HP.
    -- Admin dan owner wajib memiliki username dan password hash.
    CONSTRAINT chk_user_role_fields CHECK (
        (role = 'customer' AND phone IS NOT NULL) OR
        (role IN ('admin', 'owner') AND username IS NOT NULL AND password_hash IS NOT NULL)
    ),

    -- Membatasi nilai status verifikasi identitas.
    CONSTRAINT chk_identity_status CHECK (
        identity_status IN (
            'Missing',
            'Pending',
            'Verified',
            'Rejected'
        )
    ),

    -- Alasan penolakan wajib diisi jika identitas ditolak.
    -- Selain status Rejected, alasan harus bernilai NULL.
    CONSTRAINT chk_identity_reject_reason CHECK (
        (
            identity_status = 'Rejected'
                AND identity_reject_reason IS NOT NULL
                AND TRIM(identity_reject_reason) <> ''
        )
        OR
        (
            identity_status <> 'Rejected'
                AND identity_reject_reason IS NULL
        )
    )
);

-- Email tidak boleh ganda tanpa membedakan huruf besar/kecil.
-- Banyak user tanpa email (NULL) tetap diperbolehkan.
CREATE UNIQUE INDEX uq_users_email_lower ON users (lower(email));
