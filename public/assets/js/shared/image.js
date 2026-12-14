/**
 * @file image.js
 * @description Shared Image Processing Helper
 *
 * Modul bersama untuk memperkecil dimensi gambar
 * dan mengonversinya menjadi JPEG Data URL.
 *
 * Shared image helper (sign up + my profile).
 * Requires js/shared/session.js.
 *
 * Menggunakan Canvas API untuk memproses gambar
 * pada sisi browser sebelum hasilnya digunakan
 * oleh feature script terkait.
 *
 * FEATURES:
 * - Membaca file gambar melalui Object URL.
 * - Resize gambar berdasarkan batas dimensi maksimum.
 * - Mempertahankan aspect ratio gambar.
 * - Mencegah pembesaran gambar yang lebih kecil
 *   dari batas dimensi maksimum.
 * - Konversi gambar menjadi JPEG Data URL.
 * - Pengaturan kualitas JPEG sebesar 0.8.
 * - Pembersihan Object URL setelah pemrosesan.
 * - Penanganan kegagalan pembacaan gambar.
 *
 * DEPENDENCIES:
 * - js/shared/session.js
 *   Menyediakan namespace global NovaPS.
 *
 * BROWSER APIs:
 * - URL.createObjectURL()
 * - URL.revokeObjectURL()
 * - HTMLImageElement
 * - Canvas API
 *
 * PUBLIC API:
 * - NovaPS.imageToDataUrl(file, maxSize)
 *   -> Promise<string>
 *
 * Catatan:
 * Modul ini tidak melakukan penyimpanan ke localStorage,
 * upload file, maupun perubahan data pada database.
 *
 * Penggunaan hasil Data URL menjadi tanggung jawab
 * feature script yang memanggil fungsi ini.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */


/**
 * Memperkecil dimensi gambar dan mengonversinya
 * menjadi JPEG Data URL.
 *
 * Sisi terpanjang gambar dibatasi berdasarkan maxSize.
 * Aspect ratio dipertahankan agar gambar tidak mengalami
 * distorsi akibat perubahan dimensi.
 *
 * Apabila gambar sudah lebih kecil dari maxSize,
 * dimensi gambar tidak akan diperbesar.
 *
 * @param {File|Blob} file File gambar yang akan diproses.
 * @param {number} maxSize Batas sisi terpanjang gambar
 *                         dalam satuan pixel.
 * @returns {Promise<string>} JPEG Data URL hasil pemrosesan.
 *
 * @example
 * const dataUrl = await NovaPS.imageToDataUrl(file, 800);
 */
NovaPS.imageToDataUrl = function (file, maxSize) {
  return new Promise(function (resolve, reject) {


    // ==========================================
    // 1. IMAGE INITIALIZATION
    // ==========================================

    // Buat URL sementara agar file dapat dibaca
    // oleh elemen Image pada browser.
    var url = URL.createObjectURL(file);

    var img = new Image();


    // ==========================================
    // 2. IMAGE PROCESSING
    // ==========================================

    // Pemrosesan dilakukan setelah gambar
    // berhasil dimuat oleh browser.
    img.onload = function () {

      // Hitung faktor resize berdasarkan sisi
      // terpanjang gambar.
      //
      // Math.min(1, ...) memastikan gambar tidak
      // diperbesar melebihi dimensi aslinya.
      var scale = Math.min(1, maxSize / Math.max(img.width, img.height));

      // Canvas digunakan sebagai media pemrosesan
      // gambar tanpa harus menambahkannya ke halaman.
      var canvas = document.createElement("canvas");

      // Terapkan faktor resize yang sama pada
      // lebar dan tinggi untuk mempertahankan
      // aspect ratio gambar.
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      // Gambar ulang image pada canvas
      // menggunakan dimensi hasil resize.
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);

      // Lepaskan Object URL karena file sumber
      // tidak lagi diperlukan oleh proses ini.
      URL.revokeObjectURL(url);

      // Konversi canvas menjadi JPEG Data URL
      // dengan parameter kualitas 0.8.
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };


    // ==========================================
    // 3. IMAGE ERROR HANDLING
    // ==========================================

    // Tangani kegagalan ketika browser tidak
    // dapat membaca atau memuat file gambar.
    img.onerror = function () {

      // Bersihkan Object URL meskipun
      // pembacaan gambar mengalami kegagalan.
      URL.revokeObjectURL(url);

      reject(new Error("Could not read the image."));
    };


    // ==========================================
    // 4. START IMAGE LOADING
    // ==========================================

    // Mulai pembacaan gambar setelah event
    // handler onload dan onerror tersedia.
    img.src = url;
  });
};
