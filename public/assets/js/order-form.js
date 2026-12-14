/**
 * @file order-form.js
 * @description NovaPS - Customer Order Form
 *
 * Integrasi frontend lokal dengan backend PHP.
 *
 * Mengelola proses pemesanan rental PlayStation,
 * mulai dari pemilihan jadwal, konfigurasi rental,
 * shopping cart, hingga checkout.
 *
 * FEATURES:
 * - Rent Now dan Pre-order.
 * - Validasi jadwal menggunakan zona waktu WIB.
 * - Pemilihan kategori PS3 dan PS4.
 * - Konfigurasi jumlah unit dan durasi rental.
 * - Pemeriksaan ketersediaan perangkat.
 * - Deteksi konflik jadwal rental.
 * - Shopping cart berdasarkan device ID.
 * - Perhitungan subtotal dan total pemesanan.
 * - Sinkronisasi lokasi dan estimasi ongkir.
 * - Pemeriksaan status verifikasi identitas.
 * - Pemilihan metode pembayaran QRIS dan Cash.
 * - Validasi ulang keranjang sebelum checkout.
 * - Penanganan error dan konflik pemesanan.
 * - Redirect berdasarkan metode pembayaran.
 * - Pembaruan availability secara berkala.
 *
 * BACKEND ENDPOINTS:
 * - GET  /api/devices/available.php
 * - POST /api/bookings/create.php
 *
 * DEPENDENCIES:
 * - delivery-map.js
 * - shared/popup.js (optional notification helper)
 * - SweetAlert2 (optional popup visibility check)
 *
 * CUSTOM EVENTS:
 * - novaps:delivery-quote
 *
 * BUSINESS RULES:
 * - Durasi rental maksimal 7 hari.
 * - Rent Now menggunakan waktu aktual WIB.
 * - Pre-order menggunakan tanggal dan jam pengiriman.
 * - Pre-order hanya mendukung pembayaran QRIS.
 * - Jadwal keranjang tidak dapat diubah selama
 *   keranjang masih memiliki item.
 * - Customer harus memiliki identitas terverifikasi.
 * - Unit dan harga diperiksa kembali sebelum checkout.
 *
 * DATA FLOW:
 * 1. Membaca initial data dari halaman PHP.
 * 2. Menentukan jadwal rental.
 * 3. Mengambil perangkat yang tersedia.
 * 4. Menambahkan perangkat ke shopping cart.
 * 5. Melengkapi informasi pengiriman.
 * 6. Memilih metode pembayaran.
 * 7. Memvalidasi ulang seluruh item.
 * 8. Mengirim request pembuatan booking.
 * 9. Redirect ke halaman pembayaran atau receipt.
 *
 * SECURITY:
 * Informasi customer pada frontend hanya digunakan
 * untuk kebutuhan tampilan dan validasi antarmuka.
 *
 * Backend PHP tetap bertanggung jawab atas autentikasi,
 * otorisasi, validasi harga, ketersediaan perangkat,
 * biaya pengiriman, dan pembuatan booking.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(function () {
  const API_BASE = "/api";

  const form = document.getElementById("order-form");
  const checkout = document.getElementById("checkout");
  const hint = document.getElementById("checkout-hint");
  const formError = document.getElementById("form-error");
  const summary = document.getElementById("summary");
  const summaryRows = document.getElementById("summary-rows");
  const summaryEmpty = document.getElementById("summary-empty");
  const summaryCount = document.getElementById("summary-count");
  const summarySubtotal = document.getElementById("summary-subtotal");
  const summaryTotal = document.getElementById("summary-total");
  const summaryPaymentMethod = document.getElementById("summary-payment-method");
  const paymentInstructions = document.getElementById("payment-instructions");
  const deliveryAddress = document.getElementById("address");
  const deliveryLandmark = document.getElementById("landmark");
  const deliveryLatitude = document.getElementById("delivery-latitude");
  const deliveryLongitude = document.getElementById("delivery-longitude");

  if (!form) return;

  // Informasi customer hanya untuk tampilan.
  // Backend mengambil data customer dari session PHP.

  const initialData = JSON.parse(
    document.getElementById("initial-order-data").textContent
  );

  const customer = initialData.customer;

  const shippingEnabled =
    initialData.shipping_enabled === true;

  const summaryShippingCost =
      document.getElementById(
          "summary-shipping-cost"
      );

  const summaryTotalHint =
      document.getElementById(
          "summary-total-hint"
      );

  let deliveryQuote = null;

  function showMessage(message) {
    formError.textContent = message;
    formError.style.whiteSpace = "pre-line";
  }


  /**
   * Mengambil data dari API backend.
   *
   * Secara default hanya mengembalikan result.data
   * untuk mempertahankan kompatibilitas kode sebelumnya.
   *
   * fullResponse digunakan apabila caller membutuhkan
   * metadata tambahan seperti schedule_conflicts.
   */
  async function getAPI(path, fullResponse = false) {
    const response = await fetch(`${API_BASE}/${path}`, {
      credentials: "same-origin",
      cache: "no-store"
    });

    const result = await response.json();

    if (!response.ok || result.success !== true) {
      throw new Error(
        result.message || "Gagal mengambil data."
      );
    }

    return fullResponse ? result : result.data;
  }

  /**
   * Mengirim request POST ke backend PHP.
   *
   * Payload dikirim menggunakan format JSON dan
   * session cookie dari origin yang sama.
   *
   * Jika request gagal, error.code dan error.data
   * diteruskan kepada caller agar kegagalan dapat
   * ditangani berdasarkan kode error backend.
   *
   * @param {string} path Path relatif endpoint API.
   * @param {Object} body Payload request.
   * @returns {Promise<*>} Data dari response API.
   * @throws {Error} Jika request atau response gagal.
   */

  async function postAPI(path, body) {
    const response = await fetch(`${API_BASE}/${path}`, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const result = await response.json();

    if (!response.ok || result.success !== true) {
        const error = new Error(
            result.message || "Checkout gagal."
        );

        error.code = result.code || null;

        error.data = result.data || null;

        throw error;
    }

    return result.data;
  }

  /* =========================================
     Rental Shopping Cart
     ========================================= */

  // Mengikuti validasi backend create.php.
  const MAX_DAYS = 7;

  const $ = id => document.getElementById(id);

  const consoleCards = Array.from(
    form.querySelectorAll("[data-console]")
  );

  const selectedConsoleEl = $("selected-console");
  const quantityInput = $("rental-quantity");
  const quantityMinus = $("quantity-minus");
  const quantityPlus = $("quantity-plus");

  const durationInput = $("rental-duration");
  const configHint = $("rental-config-hint");
  const subtotalEl = $("rental-subtotal");
  const addButton = $("add-to-order");

  const cartEl = $("rental-cart");
  const cartEmpty = $("cart-empty");
  const cartCount = $("cart-count");
  const cartTotal = $("cart-total");
  const cartTotalWrap = $("cart-total-wrap");

  const scheduledDate = $("scheduled-date");
  const scheduledTime = $("scheduled-time");

  const scheduleTimeField = $("schedule-time-field");
  const scheduleMode = $("schedule-mode");
  const scheduleHint = $("schedule-hint");

  const cartSchedule = $("cart-schedule");
  const summarySchedule = $("summary-schedule");

  /**
   * Shopping cart dan rental configuration state.
   *
   * Keranjang menyimpan perangkat yang dipilih
   * customer beserta harga dan durasi rental.
   *
   * cartScheduleDate dan cartScheduledAt menyimpan
   * jadwal yang digunakan oleh keranjang.
   *
   * selectedConsole dan quantity merepresentasikan
   * konfigurasi rental yang sedang dipilih.
   *
   * submitting menandai proses checkout yang aktif
   * untuk mencegah interaksi dan submit berulang.
   */

  const cart = [];

  let cartScheduleDate = null;
  let cartScheduledAt = null;

  let selectedConsole = "";
  let quantity = 1;
  let submitting = false;

  /**
   * Availability request state.
   *
   * loadingAvailability:
   * Menandai proses pemeriksaan stok.
   *
   * availabilityRequest:
   * Identifier request untuk mengabaikan response
   * lama ketika jadwal atau konfigurasi berubah.
   *
   * availabilityFailed:
   * Menandai kegagalan pemeriksaan ketersediaan.
   */

  let loadingAvailability = false;
  let availabilityRequest = 0;
  let availabilityFailed = false;

  // Metadata konflik jadwal berdasarkan kategori perangkat.
  const scheduleConflicts = {
      ps3: 0,
      ps4: 0
  };

  // Mencegah notifikasi konflik yang sama muncul berulang kali.
  let lastScheduleConflictKey = null;
  let lastCartConflictKey = null;

  /**
   * Daftar perangkat yang tersedia berdasarkan
   * kategori, jadwal, dan durasi rental aktif.
   *
   * Inventory merupakan snapshot hasil API,
   * bukan reservasi perangkat pada database.
   *
   * Ketersediaan aktual tetap diperiksa oleh
   * backend ketika booking dibuat.
   */

  const inventory = {
    ps3: [],
    ps4: []
  };


  /* =========================================
     Formatting
     ========================================= */

  function money(value) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(Number(value) || 0);
  }

  function consoleName(category) {
    return category === "ps3"
      ? "PlayStation 3"
      : "PlayStation 4";
  }

  /**
   * Mendapatkan tanggal dan waktu aktual dalam WIB.
   *
   * Digunakan sebagai waktu mulai rental Rent Now
   * agar jadwal tidak bergantung pada zona waktu
   * lokal perangkat customer.
   *
   * @returns {string} Tanggal dan waktu dalam WIB.
   */

  function getCurrentWIB() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(new Date());

    const values = Object.fromEntries(
      parts.map(part => [part.type, part.value])
    );

    return (
      `${values.year}-${values.month}-${values.day}` +
      `T${values.hour}:${values.minute}:${values.second}`
    );
  }



/* =========================================
   Rental Schedule
   ========================================= */

  /**
 * Mendapatkan tanggal hari ini berdasarkan WIB.
 *
 * Digunakan untuk menentukan batas tanggal rental
 * serta membedakan Rent Now dan Pre-order.
 *
 * @returns {string} Tanggal dalam format YYYY-MM-DD.
 */

function getTodayWIB() {
    return getCurrentWIB().slice(0, 10);
}

/**
 * Memeriksa validitas tanggal pengiriman.
 *
 * Tanggal harus memenuhi native input validation,
 * tidak berada sebelum hari ini, dan berada dalam
 * rentang minimum serta maksimum yang diizinkan.
 *
 * @returns {boolean} True jika tanggal valid.
 */

function isDateValid() {
    const date = scheduledDate.value;
    const today = getTodayWIB();

    return (
        Boolean(date) &&
        scheduledDate.validity.valid &&
        date >= today &&
        date >= scheduledDate.min &&
        date <= scheduledDate.max
    );
}

/**
 * Menentukan apakah pemesanan menggunakan Pre-order.
 *
 * Pre-order berlaku apabila tanggal pengiriman
 * valid dan berada setelah tanggal hari ini
 * berdasarkan zona waktu WIB.
 *
 * @returns {boolean} True jika menggunakan Pre-order.
 */

function isPreOrder() {
    return (
        isDateValid() &&
        scheduledDate.value > getTodayWIB()
    );
}

/**
 * Membentuk waktu pengiriman untuk Pre-order.
 *
 * Jam pengiriman harus tersedia dalam daftar
 * pilihan pada scheduledTime.
 *
 * Rent Now tidak menggunakan scheduled_at.
 *
 * @returns {string|null} Jadwal pengiriman dalam
 * format YYYY-MM-DDTHH:mm:ss atau null.
 */

function getScheduledAt() {
    if (!isPreOrder()) return null;

    const date = scheduledDate.value;
    const time = scheduledTime.value;

    const validTime =
        Boolean(time) &&
        Array.from(scheduledTime.options).some(
            option => option.value === time
        );

    if (!validTime) {
        return null;
    }

    return `${date}T${time}:00`;
}

/**
 * Memeriksa kesiapan jadwal rental.
 *
 * Apabila keranjang memiliki item, jadwal aktif
 * harus sesuai dengan jadwal yang tersimpan
 * ketika item dimasukkan ke keranjang.
 *
 * Pre-order juga membutuhkan jam pengiriman valid.
 *
 * @returns {boolean} True jika jadwal siap digunakan.
 */

function isScheduleReady() {
    if (cart.length > 0 && (cartScheduleDate !== scheduledDate.value || cartScheduledAt !== getScheduledAt())) {
      return false;
    }

    if (!isDateValid()) {
        return false;
    }

    return !isPreOrder() ||
        getScheduledAt() !== null;
}

/**
 * Menentukan waktu mulai rental untuk pemeriksaan
 * ketersediaan perangkat.
 *
 * Rent Now menggunakan waktu aktual WIB,
 * sedangkan Pre-order menggunakan scheduled_at.
 *
 * @returns {string|null} Waktu mulai rental atau
 * null apabila jadwal belum siap.
 */

function getRentalStartTime() {
    if (!isScheduleReady()) {
        return null;
    }

    return isPreOrder()
        ? getScheduledAt()
        : getCurrentWIB();
}


/* =========================================
   Schedule Formatting
   ========================================= */

function formatRentalSchedule() {
    if (!isDateValid()) {
        return "Select a valid delivery date";
    }

    if (!isPreOrder()) {
        return "Rent Now — ASAP";
    }

    const schedule = getScheduledAt();

    if (!schedule) {
        return "Select delivery time";
    }

    const date = new Date(`${schedule}+07:00`);

    return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).format(date) + " WIB";
}

/* =========================================
   Schedule Rendering
   ========================================= */

function renderRentalSchedule() {
    const dateValid = isDateValid();
    const preOrder = isPreOrder();

    const locked =
        submitting || cart.length > 0;

    scheduledDate.disabled = locked;

    // Delivery time is only needed
    // for future-date reservations.
    scheduleTimeField.hidden = !preOrder;

    scheduledTime.disabled =
        !preOrder || locked;

    scheduledTime.required = preOrder;

    if (!dateValid) {

        scheduleMode.textContent =
            "Select Date";

        scheduleMode.dataset.mode =
            "invalid";

    } else if (preOrder) {

        scheduleMode.textContent =
            "Pre-order";

        scheduleMode.dataset.mode =
            "scheduled";

    } else {

        scheduleMode.textContent =
            "Rent Now";

        scheduleMode.dataset.mode =
            "now";
    }

    // Inform the customer about the current schedule.
    if (!dateValid) {
        scheduleHint.textContent =
            "Select a valid delivery date. " +
            "Reload the page if the date has expired.";

    } else if (cart.length > 0 && !isScheduleReady()) {
      scheduleHint.textContent =
          "Your rental schedule has changed or expired. " +
          "Remove all rental units and select a new schedule.";
          
    }else if (cart.length > 0) {
        scheduleHint.textContent =
            "Remove all rental units to change your schedule.";

    } else if (preOrder && !getScheduledAt()) {
        scheduleHint.textContent =
            "Select your preferred delivery time.";

    } else if (preOrder) {
        scheduleHint.textContent =
            "Availability is checked for your selected schedule. " +
            "QRIS payment is required.";

    } else {
        scheduleHint.textContent =
            "Same-day rental. Your order will be delivered " +
            "as soon as possible.";
    }

    const label = formatRentalSchedule();

    cartSchedule.textContent = label;
    summarySchedule.textContent = label;
}


/* =========================================
   Schedule Change
   ========================================= */

/**
 * Menangani perubahan tanggal atau jam pengiriman.
 *
 * Perubahan tidak diproses ketika checkout sedang
 * berlangsung atau keranjang masih memiliki item.
 *
 * Jumlah unit dikembalikan ke nilai awal.
 * Pre-order menggunakan QRIS, sedangkan Rent Now
 * tidak membutuhkan jam pengiriman terjadwal.
 *
 * Availability diperbarui setelah jadwal berubah.
 *
 * @returns {void}
 */

function handleScheduleChange() {
    if (submitting || cart.length > 0) {
        return;
    }

    quantity = 1;

    if (isPreOrder()) {

        // Pre-orders only support QRIS.
        const qrisInput = form.querySelector(
            'input[name="payment_method"][value="QRIS"]'
        );

        if (qrisInput) {
            qrisInput.checked = true;
        }

    } else {

        // Clear an unused scheduled delivery time.
        scheduledTime.value = "";
    }

    showMessage("");

    // Periksa konflik setelah customer mengubah jadwal.
    updateAvailability(true);
}


  function getDuration() {
    return Number(durationInput.value);
  }

  function getTotal() {
    return cart.reduce(
      (sum, item) => sum + item.price * item.days,
      0
    );
  }

  /* =========================================
     Available Inventory
     ========================================= */


  /**
   * Mengambil daftar device yang tersedia berdasarkan
   * kategori, durasi, dan waktu mulai rental.
   *
   * includeMetadata digunakan untuk mendapatkan informasi
   * konflik jadwal tanpa mengubah return value default.
   */
  async function fetchAvailable(
    category,
    days,
    startTime,
    includeMetadata = false
  ) {
    const params = new URLSearchParams({
      start_time: startTime,
      duration_days: String(days),
      category: category.toUpperCase()
    });

    const result = await getAPI(
      `devices/available.php?${params.toString()}`,
      true
    );

    const devices = result.data
      .map(device => ({
        device_id: Number(device.device_id),
        price: Number(device.price_per_day),
        category
      }))
      .filter(device =>
        Number.isInteger(device.device_id) &&
        device.device_id > 0 &&
        Number.isFinite(device.price) &&
        device.price > 0
      )
      .sort((a, b) =>
        a.price - b.price ||
        a.device_id - b.device_id
      );

    // Pertahankan return value lama untuk resolveItems().
    if (!includeMetadata) {
      return devices;
    }

    const affectedUnits = Number(
      result.meta?.schedule_conflicts?.affected_units
    );

    return {
      devices,

      affectedUnits:
        Number.isInteger(affectedUnits) &&
        affectedUnits > 0
          ? affectedUnits
          : 0
    };
  }

  function availableUnits(category) {
    const usedIds = new Set(
      cart.map(item => item.device_id)
    );

    return inventory[category].filter(
      device => !usedIds.has(device.device_id)
    );
  }

  function maximumQuantity() {
      if (!selectedConsole) return 0;

      return availableUnits(selectedConsole).length;
  }

  function selectedDevices() {
    if (!selectedConsole) return [];

    return availableUnits(selectedConsole)
      .slice(0, quantity);
  }


  /* =========================================
     Schedule Conflict Notifications
     ========================================= */

  /**
   * Membuat identifier jadwal untuk mencegah
   * notifikasi yang sama muncul berulang kali.
   *
   * Rent Now menggunakan identifier tetap karena
   * waktu mulai rental berubah mengikuti waktu aktual.
   */
  function getConflictScheduleKey() {
    return isPreOrder()
      ? getScheduledAt()
      : "rent-now";
  }

  /**
   * Menampilkan notifikasi apabila konflik jadwal
   * berdampak pada jumlah unit yang ingin dipesan.
   *
   * Tidak menampilkan popup apabila unit alternatif
   * masih mencukupi kebutuhan customer.
   */
  function notifyScheduleConflict(
    requestedQuantity = quantity
  ) {
    if (
      submitting ||
      loadingAvailability ||
      availabilityFailed ||
      !isScheduleReady() ||
      !selectedConsole
    ) {
      return;
    }

    const affectedUnits =
      scheduleConflicts[selectedConsole] || 0;

    const availableCount = maximumQuantity();

    if (
      affectedUnits === 0 ||
      availableCount >= requestedQuantity
    ) {
      lastScheduleConflictKey = null;
      return;
    }

    const conflictKey = [
      getConflictScheduleKey(),
      selectedConsole,
      getDuration()
    ].join(":");

    // Jangan tampilkan konflik yang sama berulang kali.
    if (
      lastScheduleConflictKey === conflictKey ||
      window.Swal?.isVisible()
    ) {
      return;
    }

    lastScheduleConflictKey = conflictKey;

    const message =
      `${affectedUnits} ${consoleName(selectedConsole)} ` +
      `${affectedUnits === 1 ? "unit has" : "units have"} ` +
      "a conflicting rental schedule. " +
      "There are not enough available units for your selection. " +
      "Try a shorter rental duration or another schedule.";

    if (window.Popup) {
      void window.Popup.warning(
        message,
        "Schedule Conflict"
      );
    } else {
      showMessage(message);
    }
  }

  /**
   * Memeriksa apakah perangkat dalam keranjang
   * masih tersedia berdasarkan durasi masing-masing.
   *
   * Cache digunakan untuk menghindari request berulang
   * pada kategori dan durasi rental yang sama.
   */
  async function findUnavailableCartItems(
    startTime,
    availabilityCache
  ) {
    const snapshot = cart.map(item => ({ ...item }));
    const unavailableItems = [];

    for (const item of snapshot) {
      const key = `${item.unit}:${item.days}`;

      if (!availabilityCache.has(key)) {
        availabilityCache.set(
          key,
          fetchAvailable(
            item.unit,
            item.days,
            startTime
          )
        );
      }

      const devices = await availabilityCache.get(key);

      const available = devices.some(
        device => device.device_id === item.device_id
      );

      if (!available) {
        unavailableItems.push(item);
      }
    }

    return unavailableItems;
  }

  /**
   * Memberikan peringatan ketika perangkat dalam
   * keranjang tidak lagi tersedia.
   *
   * Keranjang tidak dihapus otomatis agar customer
   * dapat meninjau pesanannya terlebih dahulu.
   */
  function notifyCartConflict(unavailableItems) {
    const currentIds = new Set(
      cart.map(item => item.device_id)
    );

    const affectedItems = unavailableItems.filter(
      item => currentIds.has(item.device_id)
    );

    if (affectedItems.length === 0) {
      lastCartConflictKey = null;
      return false;
    }

    const conflictKey = affectedItems
      .map(item => `${item.device_id}:${item.days}`)
      .sort()
      .join("|");

    if (
      lastCartConflictKey !== conflictKey &&
      !window.Swal?.isVisible()
    ) {
      lastCartConflictKey = conflictKey;

      const message =
        "One or more units in your cart are no longer " +
        "available for your selected rental period. " +
        "Please remove the unavailable units and " +
        "add available units before continuing.";

      if (window.Popup) {
        void window.Popup.warning(
          message,
          "Availability Changed"
        );
      } else {
        showMessage(message);
      }
    }

    return true;
  }


  /* =========================================
     Console Cards
     ========================================= */

  function renderConsoleCards() {
    consoleCards.forEach(card => {
      const category = card.dataset.console;

      const priceEl = card.querySelector("[data-price]");
      const stockEl = card.querySelector("[data-stock]");

      const available = availableUnits(category);
      const count = available.length;

      card.setAttribute(
        "aria-pressed",
        String(category === selectedConsole)
      );

      card.disabled = submitting;

      if (priceEl) {
        priceEl.textContent = count > 0
          ? money(available[0].price)
          : "—";
      }

      if (!stockEl) return;

      if (!isScheduleReady()) {
        stockEl.textContent = "Select schedule";
        stockEl.dataset.state = "loading";

      } else if (loadingAvailability) {
        stockEl.textContent = "Checking...";

      } else if (count === 0) {
        stockEl.textContent = "Out of stock";
        stockEl.dataset.state = "empty";

      } else {
        stockEl.textContent = `${count} available`;

        stockEl.dataset.state = count <= 5
          ? "low"
          : "available";
      }
    });
  }

  consoleCards.forEach(card => {
    card.addEventListener("click", () => {
      if (submitting) return;

      selectedConsole = card.dataset.console;
      quantity = 1;

      refresh();

      // Periksa konflik ketika customer memilih console.
      notifyScheduleConflict();
    });
  });


  /* =========================================
     Rental Configuration
     ========================================= */

  function renderConfiguration() {
    const maxQuantity = maximumQuantity();
    const days = getDuration();

    if (
        !loadingAvailability &&
        !availabilityFailed &&
        isScheduleReady() &&
        maxQuantity > 0
    ) {
        quantity = Math.min(
            Math.max(1, quantity),
            maxQuantity
        );
    }

    quantityInput.value = String(quantity);

    selectedConsoleEl.textContent = selectedConsole
      ? consoleName(selectedConsole)
      : "Select a console to continue";

    const ready =
      Boolean(selectedConsole) &&
      isScheduleReady() &&
      !loadingAvailability &&
      !availabilityFailed &&
      !submitting &&
      maxQuantity > 0;

    quantityMinus.disabled = !ready || quantity <= 1;

    quantityPlus.disabled =
      !ready || quantity >= maxQuantity;

    durationInput.disabled = submitting;

    const devices = selectedDevices();

    const validDuration =
      Number.isInteger(days) &&
      days >= 1 &&
      days <= MAX_DAYS;

    const canAdd =
      ready &&
      validDuration &&
      devices.length === quantity;

    const subtotal = canAdd
      ? devices.reduce(
          (sum, device) => sum + device.price * days,
          0
        )
      : 0;

    subtotalEl.textContent = money(subtotal);

    addButton.disabled = !canAdd;

    if (!isScheduleReady()) {
      configHint.textContent = "Select your delivery date and time first.";

    } else if (loadingAvailability) {
      configHint.textContent =
        "Checking available units...";

    } else if (availabilityFailed) {
      configHint.textContent =
        "Unable to check stock. Please try again.";

    } else if (maxQuantity === 0) {

      const affectedUnits =
        scheduleConflicts[selectedConsole] || 0;

      if (affectedUnits > 0) {
        configHint.textContent =
          "Units are unavailable for your selected " +
          "rental period due to existing reservations. " +
          "Try a different schedule or shorter duration.";
      } else {
        configHint.textContent =
          "No units are available for this rental duration.";
      }

    } else {

      configHint.textContent =
        `${maxQuantity} ${maxQuantity === 1 ? "unit" : "units"} available to add`;
    }
  }

  quantityMinus.addEventListener("click", () => {
    if (submitting || quantityMinus.disabled) return;

    quantity = Math.max(1, quantity - 1);

    renderConfiguration();
  });

  quantityPlus.addEventListener("click", () => {
    if (submitting || quantityPlus.disabled) return;

    quantity = Math.min(
      quantity + 1,
      maximumQuantity()
    );

    renderConfiguration();
  });

  durationInput.addEventListener("change", () => {
    if (submitting) return;

    // Periksa konflik setelah customer mengubah durasi.
    updateAvailability(true);
  });


// Perbarui jadwal dan ketersediaan unit ketika
// customer mengubah tanggal pengiriman.
scheduledDate.addEventListener(
    "change",
    handleScheduleChange
);

// Membuka native date picker ketika customer
// menekan area input tanggal.
//
// showPicker() dipanggil langsung dari interaksi
// pengguna agar memenuhi browser user activation.
// Browser yang belum mendukung showPicker()
// tetap menggunakan perilaku input date bawaan.
scheduledDate.addEventListener("click", () => {
    if (typeof scheduledDate.showPicker !== "function") {
        return;
    }

    if (scheduledDate.disabled || scheduledDate.readOnly) {
        return;
    }

    try {
        scheduledDate.showPicker();
    } catch (error) {
        // Pertahankan perilaku native jika browser
        // tidak mengizinkan pemanggilan showPicker().
        console.debug(
            "Native date picker fallback:",
            error
        );
    }
});

// Perbarui jadwal dan ketersediaan unit ketika
// customer mengubah jam pengiriman.
scheduledTime.addEventListener(
    "change",
    handleScheduleChange
);


  /* =========================================
     Add to Cart
     ========================================= */
  addButton.addEventListener("click", () => {
      if (
          submitting ||
          addButton.disabled ||
          loadingAvailability ||
          !isScheduleReady() ||
          availabilityFailed
      ) {
          return;
      }

      const days = getDuration();
      const devices = selectedDevices();

      if (
          !Number.isInteger(days) ||
          days < 1 ||
          days > MAX_DAYS ||
          quantity < 1 ||
          devices.length !== quantity
      ) {
          return;
      }

      // Save the schedule when adding the first unit.
      if (cart.length === 0) {
          cartScheduleDate = scheduledDate.value;
          cartScheduledAt = getScheduledAt();
      }

      for (const device of devices) {
          cart.push({
              device_id: device.device_id,
              unit: selectedConsole,
              days,
              price: device.price
          });
      }

      quantity = 1;

      showMessage("");

      renderCart();
      refresh();
  });


    function groupCartItems() {
      const groups = new Map();

      for (const item of cart) {
          const key = JSON.stringify([
              item.unit,
              item.days,
              item.price
          ]);

          if (!groups.has(key)) {
              groups.set(key, {
                  unit: item.unit,
                  days: item.days,
                  price: item.price,
                  quantity: 0,
                  deviceIds: [],
                  total: 0
              });
          }

          const group = groups.get(key);

          group.quantity++;
          group.deviceIds.push(item.device_id);
          group.total += item.price * item.days;
      }

      return Array.from(groups.values());
  }

  /* =========================================
     Render Cart
     ========================================= */
  function createCartItem(item) {
      const row = document.createElement("div");
      row.className = "novaps-cart-item";

      const icon = document.createElement("div");
      icon.className = "novaps-cart-icon";
      icon.textContent = item.unit.toUpperCase();

      const details = document.createElement("div");
      details.className = "novaps-cart-details";

      const header = document.createElement("div");
      header.className =
          "flex items-start justify-between gap-3";

      const name = document.createElement("strong");
      name.textContent = consoleName(item.unit);

      const quantityBadge = document.createElement("span");
      quantityBadge.className =
          "inline-flex items-center rounded-full " +
          "bg-indigo-50 px-2.5 py-1 text-xs " +
          "font-semibold text-indigo-700 whitespace-nowrap";

      quantityBadge.textContent =
          `${item.quantity} ${item.quantity === 1 ? "unit" : "units"}`;

      header.append(name, quantityBadge);

      const duration = document.createElement("p");
      duration.textContent =
          `${item.days} ${item.days === 1 ? "day" : "days"}`;

      const dailyPrice = document.createElement("p");
      dailyPrice.textContent =
          `${money(item.price)}/unit/day`;

      details.append(
          header,
          duration,
          dailyPrice
      );

      const price = document.createElement("strong");

      price.className = "novaps-cart-price";
      price.textContent = money(item.total);

      const remove = document.createElement("button");

      remove.type = "button";
      remove.className = "novaps-cart-remove";
      remove.disabled = submitting;

      remove.setAttribute(
          "aria-label",
          `Remove all ${item.quantity} ${consoleName(item.unit)} units in this group`
      );

      remove.title = "Remove group";

      remove.innerHTML = `
          <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
          >
              <path d="M3 6h18M8 6V4h8v2"/>
              <path d="M6 6l1 14h10l1-14"/>
              <path d="M10 11v5M14 11v5"/>
          </svg>
      `;

      remove.addEventListener("click", () => {
          if (submitting) return;

          const deviceIds = new Set(item.deviceIds);

          for (let i = cart.length - 1; i >= 0; i--) {
              if (deviceIds.has(cart[i].device_id)) {
                  cart.splice(i, 1);
              }
          }

          quantity = 1;

          renderCart();
          refresh();
          updateAvailability();
      });

      row.append(
          icon,
          details,
          price,
          remove
      );

      return row;
  }


  function renderCart() {
      cartEl.replaceChildren();

      for (const item of groupCartItems()) {
          cartEl.appendChild(
              createCartItem(item)
          );
      }

      cartCount.textContent =
          `${cart.length} ${cart.length === 1
              ? "unit"
              : "units"}`;

      cartEmpty.hidden = cart.length > 0;
      cartTotalWrap.hidden = cart.length === 0;

      cartTotal.textContent = money(getTotal());
  }

  /* =========================================
    Compact Order Summary
    ========================================= */

  function getPaymentMethod() {
      return form.querySelector(
          'input[name="payment_method"]:checked'
      )?.value || "";
  }

  function createSummaryItem(item) {
      const row = document.createElement("div");
      row.className = "novaps-summary-item";

      const icon = document.createElement("div");
      icon.className = "novaps-summary-item-icon";
      icon.textContent = item.unit.toUpperCase();

      const details = document.createElement("div");
      details.className = "novaps-summary-item-details";

      const header = document.createElement("div");
      header.className =
          "flex items-start justify-between gap-3";

      const name = document.createElement("strong");
      name.textContent = consoleName(item.unit);

      const quantityBadge = document.createElement("span");
      quantityBadge.className =
          "inline-flex items-center rounded-full " +
          "bg-indigo-50 px-2.5 py-1 text-xs " +
          "font-semibold text-indigo-700 whitespace-nowrap";

      quantityBadge.textContent =
          `${item.quantity} ${item.quantity === 1 ? "unit" : "units"}`;

      header.append(name, quantityBadge);

      const description = document.createElement("p");
      description.textContent =
          `${item.days} ${item.days === 1 ? "day" : "days"} · ` +
          `${money(item.price)}/unit/day`;

      details.append(header, description);

      const price = document.createElement("strong");

      price.className = "novaps-summary-item-price";
      price.textContent = money(item.total);

      row.append(icon, details, price);

      return row;
  }

  function renderPaymentInstructions() {
      const method = getPaymentMethod();

      summaryPaymentMethod.textContent = method || "—";

      if (method === "QRIS") {

        paymentInstructions.textContent = isPreOrder()
            ? "Complete your QRIS payment to reserve your selected rental schedule."
            : "You will be redirected to the QRIS payment page after checkout. Upload your payment proof before the payment deadline.";

      } else if (method === "Cash") {

          paymentInstructions.textContent =
              "Complete your booking and pay directly to NovaPS staff. " +
              "Your order will be processed after payment confirmation.";

      } else {

          paymentInstructions.textContent =
              "Select a payment method to continue.";
      }

      // Keep the processing or redirecting label
      // while a booking is being submitted.
      if (!submitting) {

          checkout.textContent = method === "QRIS"
              ? "Proceed to Payment"
              : method === "Cash"
                  ? "Confirm Booking"
                  : "Checkout";
      }
  }

  function renderSummary() {
      // The summary remains visible, even when empty.
      summary.hidden = false;

      summaryRows.replaceChildren();

      summaryEmpty.hidden = cart.length > 0;

      summaryCount.textContent =
          `${cart.length} ${cart.length === 1 ? "unit" : "units"}`;

      for (const item of groupCartItems()) {
          summaryRows.appendChild(
              createSummaryItem(item)
          );
      }

      const rentalSubtotal = getTotal();

      summarySubtotal.textContent =
          money(rentalSubtotal);

      if (!shippingEnabled) {
          summaryShippingCost.textContent =
              "Not applied";

          summaryTotal.textContent =
              money(rentalSubtotal);

          summaryTotalHint.textContent =
              "Shipping estimates are not charged yet.";

      } else if (hasValidDeliveryQuote()) {
          const shippingCost =
              deliveryQuote.shipping_cost;

          summaryShippingCost.textContent =
              money(shippingCost);

          summaryTotal.textContent =
              money(
                  rentalSubtotal + shippingCost
              );

          summaryTotalHint.textContent =
              "Rental and shipping costs included.";

      } else {
          summaryShippingCost.textContent =
              "Pending";

          summaryTotal.textContent = "—";

          summaryTotalHint.textContent =
              "Select a delivery location to calculate the total.";
      }

      renderPaymentInstructions();
  }


  /* =========================================
     Checkout Validation
     ========================================= */

  /**
   * Memeriksa keberadaan dan validitas koordinat
   * lokasi pengiriman.
   *
   * Latitude harus berada dalam rentang -90 hingga 90,
   * sedangkan longitude dalam rentang -180 hingga 180.
   *
   * @returns {boolean} True jika koordinat valid.
   */

  function hasDeliveryPin() {
    const latitude = deliveryLatitude.value;
    const longitude = deliveryLongitude.value;

    if (latitude === "" || longitude === "") {
      return false;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    return (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    );
  }

    /**
   * Memastikan estimasi biaya pengiriman masih
   * sesuai dengan lokasi pengiriman yang aktif.
   *
   * Quote harus memiliki biaya berupa integer
   * non-negatif dan koordinat yang sama dengan
   * koordinat pada form pemesanan.
   *
   * @returns {boolean} True jika quote sesuai.
   */

  function hasValidDeliveryQuote() {
      if (
          !hasDeliveryPin() ||
          !deliveryQuote
      ) {
          return false;
      }

      return (
          Number.isInteger(
              deliveryQuote.shipping_cost
          ) &&

          deliveryQuote.shipping_cost >= 0 &&

          Number(
              deliveryQuote.delivery_latitude
          ) === Number(deliveryLatitude.value) &&

          Number(
              deliveryQuote.delivery_longitude
          ) === Number(deliveryLongitude.value)
      );
  }

  /**
   * Memeriksa kesiapan informasi pengiriman.
   *
   * Delivery pin tetap diperlukan meskipun
   * perhitungan ongkir dinonaktifkan.
   *
   * Jika shipping diaktifkan, alamat pengiriman
   * dan delivery quote yang valid juga diperlukan.
   *
   * @returns {boolean} True jika pengiriman siap.
   */

  function isDeliveryReady() {
      if (!hasDeliveryPin()) {
          return false;
      }

      if (!shippingEnabled) {
          return true;
      }

      return (
          deliveryAddress.value.trim() !== "" &&
          hasValidDeliveryQuote()
      );
  }

  function updateDeliveryStatus() {
    const statusCard = document.getElementById("delivery-status-card");

    const statusTitle = document.getElementById("delivery-status-title");

    const clearPinButton = document.getElementById("clear-delivery-pin");

    if (!statusCard || !statusTitle) return;

    const hasPin = hasDeliveryPin();

    statusCard.dataset.state = hasPin ? "selected" : "required";

    statusTitle.textContent = hasPin ? "Location Selected" : "Location Required";

    if (clearPinButton) {
      clearPinButton.disabled = !hasPin;
    }
  }


function setCheckoutRequirement(id, ready) {
    const element = document.getElementById(id);

    if (!element) return;

    element.dataset.ready = String(Boolean(ready));

    const state = element.querySelector(
        ".novaps-check-state"
    );

    if (state) {
        state.textContent = ready
            ? "Completed"
            : "Required";
    }
}

  function isIdentityReady() {
    return (
      customer.identity_status === 'Verified' && customer.identity_doc_uploaded === true && Boolean(customer.identity_doc_type)
    );
  }

  function getIdentityRequirementMessage() {
    switch (customer.identity_status) {

        case "Pending":
            return "Please wait for admin identity verification before checkout.";

        case "Rejected":
            return "Your identity was rejected. Update your identity document in My Profile.";

        case "Verified":
            return "Complete your identity document in My Profile.";

        default:
            return "Upload your identity document in My Profile before checkout.";
    }
}

  function refreshCheckout() {
      const rentalReady = cart.length > 0;

      const identityReady = isIdentityReady();

      const deliveryReady = isDeliveryReady();

      const method = getPaymentMethod();

      const scheduleReady = isScheduleReady();

      const paymentReady =
          ["QRIS", "Cash"].includes(method) && (!isPreOrder() || method === "QRIS");

      setCheckoutRequirement(
          "check-rental",
          rentalReady
      );

      setCheckoutRequirement(
          "check-identity",
          identityReady
      );

      const identityCheckState = document.querySelector("#check-identity .novaps-check-state");

      if (identityCheckState) {
        identityCheckState.textContent = identityReady
          ? "Verified"
          : customer.identity_status === "Pending"
            ? "Pending Verification"
            : customer.identity_status === "Rejected"
              ? "Rejected"
              : "Required";
      }

      setCheckoutRequirement(
          "check-delivery",
          deliveryReady
      );

      const valid =
        !submitting &&
        scheduleReady &&
        rentalReady &&
        identityReady &&
        deliveryReady &&
        paymentReady;

      checkout.disabled = !valid;

      checkout.setAttribute(
          "aria-busy",
          String(submitting)
      );

      // Prevent payment method changes during submission.
      form.querySelectorAll(
          'input[name="payment_method"]'
      ).forEach(input => {
          input.disabled = submitting || (isPreOrder() && input.value === "Cash");
      });

      if (submitting) {

          hint.textContent =
              "Processing your booking. Please do not close this page.";

      } else if (!scheduleReady) {

          hint.textContent = "Select your delivery date and time.";

      } else if (!rentalReady) {

          hint.textContent =
              "Add at least one rental unit to your order.";

      } else if (!identityReady) {

          hint.textContent = getIdentityRequirementMessage();

      } else if (!deliveryReady) {

        if (!hasDeliveryPin()) {

          hint.textContent = "Select your delivery destination on the map.";

        } else if (deliveryAddress.value.trim() === "") {

          hint.textContent = "Complete your delivery address.";

        } else {

          hint.textContent = "Wait for the shipping estimate or retry the calculation.";

        }
      hint.textContent =
          "Select your delivery destination on the map.";

      } else if (!paymentReady) {

          hint.textContent =
              "Choose your preferred payment method.";

      } else {

          hint.textContent = isPreOrder()
              ? "Your reservation is ready for checkout."
              : "Your order is ready for immediate rental.";
      }
  }

  function refresh() {
    renderRentalSchedule();

    renderConsoleCards();
    renderConfiguration();
    renderSummary();

    updateDeliveryStatus();
    refreshCheckout();
  }

  deliveryAddress.addEventListener("input", refresh);
  deliveryLandmark.addEventListener("input", refresh);

  deliveryLatitude.addEventListener("change", refresh);
  deliveryLongitude.addEventListener("change", refresh);

  document.addEventListener(
      "novaps:delivery-quote",
      event => {
          deliveryQuote =
              event.detail?.quote ?? null;

          renderSummary();

          refreshCheckout();
      }
  );

  form.querySelectorAll('input[name="payment_method"]').forEach(input => {
    input.addEventListener("change", () => {
      if (submitting) return;

      renderPaymentInstructions();
      refreshCheckout();
    });
  });


  /* =========================================
     Availability Refresh
     ========================================= */

  /**
   * Memperbarui ketersediaan perangkat dan metadata
   * konflik berdasarkan jadwal rental customer.
   *
   * notifyConflict:
   * - true: perubahan jadwal atau durasi oleh customer.
   * - false: initialization dan refresh otomatis.
   *
   * Konflik keranjang tetap diperiksa pada refresh
   * otomatis karena ketersediaan dapat berubah.
   */

  /**
   * Memperbarui ketersediaan perangkat berdasarkan
   * jadwal dan konfigurasi rental yang aktif.
   *
   * Proses pemeriksaan:
   * 1. Membuat identifier request terbaru.
   * 2. Memeriksa kesiapan jadwal rental.
   * 3. Mengaktifkan availability loading state.
   * 4. Mengambil inventory PS3 dan PS4 secara paralel.
   * 5. Menyimpan metadata konflik jadwal.
   * 6. Memeriksa kembali perangkat dalam keranjang.
   * 7. Memperbarui tampilan dan checkout state.
   * 8. Menampilkan notifikasi konflik jika diperlukan.
   *
   * Request identifier digunakan untuk mengabaikan
   * response yang sudah tidak sesuai dengan jadwal
   * atau konfigurasi terbaru.
   *
   * Availability cache digunakan kembali ketika
   * kategori dan durasi rental memiliki key yang sama.
   *
   * Konflik pada keranjang diprioritaskan dibandingkan
   * konflik pada konfigurasi rental yang sedang dipilih.
   *
   * @param {boolean} [notifyConflict=false]
   *        Menentukan apakah konflik pada konfigurasi
   *        rental perlu diberitahukan kepada customer.
   *
   * @returns {Promise<void>}
   */

  async function updateAvailability(
    notifyConflict = false
  ) {
    if (submitting) return;

    const requestId = ++availabilityRequest;

    const days = getDuration();
    const startTime = getRentalStartTime();

    // Simpan jumlah pilihan sebelum renderConfiguration()
    // menyesuaikannya dengan stok terbaru.
    const requestedQuantity = quantity;

    const requestedConsole = selectedConsole;

    if (!isScheduleReady() || !startTime) {
      inventory.ps3 = [];
      inventory.ps4 = [];

      scheduleConflicts.ps3 = 0;
      scheduleConflicts.ps4 = 0;

      lastScheduleConflictKey = null;
      lastCartConflictKey = null;

      loadingAvailability = false;
      availabilityFailed = false;

      refresh();

      return;
    }

    loadingAvailability = true;
    availabilityFailed = false;

    refresh();

    let unavailableItems = [];

    try {
      // Ambil daftar device beserta metadata konflik.
      const [ps3, ps4] = await Promise.all([
        fetchAvailable("ps3", days, startTime, true),
        fetchAvailable("ps4", days, startTime, true)
      ]);

      // Abaikan respons request yang sudah tidak relevan.
      if (requestId !== availabilityRequest) {
        return;
      }

      inventory.ps3 = ps3.devices;
      inventory.ps4 = ps4.devices;

      scheduleConflicts.ps3 = ps3.affectedUnits;
      scheduleConflicts.ps4 = ps4.affectedUnits;

      /*
       * Gunakan kembali hasil availability yang sudah
       * diperoleh untuk kategori dan durasi yang sama.
       */
      const availabilityCache = new Map([
        [`ps3:${days}`, ps3.devices],
        [`ps4:${days}`, ps4.devices]
      ]);

      // Periksa keranjang berdasarkan durasi setiap item.
      if (cart.length > 0) {
        unavailableItems =
          await findUnavailableCartItems(
            startTime,
            availabilityCache
          );
      }

    } catch (error) {
      if (requestId !== availabilityRequest) {
        return;
      }

      inventory.ps3 = [];
      inventory.ps4 = [];

      scheduleConflicts.ps3 = 0;
      scheduleConflicts.ps4 = 0;

      availabilityFailed = true;

      console.error(
        "Availability check failed:",
        error
      );

    } finally {
      if (requestId === availabilityRequest) {
        loadingAvailability = false;

        refresh();

        if (!availabilityFailed && !submitting) {
          // Prioritaskan konflik pada keranjang.
          const hasCartConflict =
            notifyCartConflict(unavailableItems);

          // Notifikasi pilihan rental hanya ditampilkan
          // jika dipicu oleh interaksi customer.
          if (
            notifyConflict &&
            !hasCartConflict &&
            requestedConsole === selectedConsole
          ) {
            notifyScheduleConflict(
              requestedQuantity
            );
          }
        }
      }
    }
  }


  /* =========================================
     Revalidate Cart Before Checkout
     ========================================= */

  /**
   * Memvalidasi ulang perangkat dan harga rental
   * sebelum request pembuatan booking dikirim.
   *
   * Setiap item diperiksa berdasarkan device ID,
   * kategori, durasi, dan waktu mulai rental.
   *
   * Cache menghindari pengambilan inventory berulang
   * untuk kategori dan durasi yang sama.
   *
   * Jika perangkat tidak lagi tersedia, fungsi
   * menghasilkan error dengan kode CART_UNAVAILABLE.
   *
   * Jika harga perangkat berubah, checkout dihentikan
   * agar customer dapat meninjau kembali keranjang.
   *
   * @param {string} startTime Waktu mulai rental.
   * @param {Object[]} snapshot Salinan shopping cart.
   *
   * @returns {Promise<Object[]>} Daftar item yang
   * siap dikirim ke endpoint pembuatan booking.
   *
   * @throws {Error} Jika perangkat tidak tersedia,
   * harga berubah, atau request availability gagal.
   *
   * Catatan:
   * Validasi ini bukan mekanisme penguncian perangkat.
   * Backend tetap melakukan validasi akhir untuk
   * mencegah konflik pemesanan.
   */

  async function resolveItems(startTime, snapshot) {
      const cache = new Map();
      const result = [];

      for (const item of snapshot) {
          const key = `${item.unit}:${item.days}`;

          if (!cache.has(key)) {
              cache.set(
                  key,

                  await fetchAvailable(
                      item.unit,
                      item.days,
                      startTime
                  )
              );
          }

          const devices = cache.get(key);

          const device = devices.find(
              candidate =>
                  candidate.device_id === item.device_id
          );

          if (!device) {
              const error = new Error(
                  `${consoleName(item.unit)} is no longer ` +
                  "available for the selected rental period. " +
                  "Please remove the unit and add it again."
              );

              // Error khusus dari validasi frontend.
              error.code = "CART_UNAVAILABLE";

              throw error;
          }

          if (device.price !== item.price) {
              throw new Error(
                  `Harga ${consoleName(item.unit)} telah berubah. ` +
                  "Hapus unit tersebut dan tambahkan kembali."
              );
          }

          result.push({
              device_id: item.device_id,
              duration_days: item.days,
              expected_price_per_day: item.price
          });
      }
      return result;
  }


  /* =========================================
     Submit Booking
     ========================================= */

  /**
   * Menangani proses checkout customer.
   *
   * CHECKOUT FLOW:
   * 1. Mencegah submit form bawaan browser.
   * 2. Memeriksa status verifikasi identitas.
   * 3. Membuat snapshot shopping cart.
   * 4. Memvalidasi jadwal dan informasi pengiriman.
   * 5. Memvalidasi metode pembayaran.
   * 6. Menyiapkan payload booking.
   * 7. Mengaktifkan submitting state.
   * 8. Memvalidasi ulang perangkat dan harga.
   * 9. Mengirim request ke bookings/create.php.
   * 10. Redirect berdasarkan metode pembayaran.
   *
   * SUCCESS REDIRECT:
   * - QRIS : /pages/payment.php
   * - Cash : /pages/receipt.php
   *
   * ERROR HANDLING:
   * - SHIPPING_COST_CHANGED:
   *   Estimasi ongkir perlu diperbarui.
   *
   * - SLOT_TAKEN:
   *   Backend mendeteksi konflik perangkat
   *   pada saat validasi akhir booking.
   *
   * - CART_UNAVAILABLE:
   *   Perangkat tidak lagi tersedia ketika
   *   keranjang divalidasi ulang oleh frontend.
   *
   * Jika checkout gagal, submitting state dipulihkan
   * dan availability diperiksa kembali.
   *
   * Backend merupakan sumber keputusan akhir
   * mengenai keberhasilan pembuatan booking.
   */

  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (submitting) return;

    showMessage("");

    if (!isIdentityReady()) {
      showMessage(getIdentityRequirementMessage());
      return;
    }

    if (checkout.disabled) return;
    
    const snapshot = cart.map(item => ({ ...item }));

    const scheduledAt = getScheduledAt();

    const rentalStartTime = getRentalStartTime();

    const paymentMethod = form.querySelector(
      'input[name="payment_method"]:checked'
    )?.value;

    if (
      !isScheduleReady() ||
      !rentalStartTime ||
      !isDeliveryReady() ||
      !["QRIS", "Cash"].includes(paymentMethod) ||
      (isPreOrder() && paymentMethod !== "QRIS") ||
      snapshot.length === 0
    ) {
      showMessage("Lengkapi data pemesanan terlebih dahulu.");
      return;
    }

    const payload = {
      scheduled_at: scheduledAt,
      payment_method: paymentMethod,
      delivery_mode: "map",

      delivery_address:
        deliveryAddress.value.trim(),

      delivery_landmark:
        deliveryLandmark.value.trim(),

      delivery_latitude:
        Number(deliveryLatitude.value),

      delivery_longitude:
        Number(deliveryLongitude.value),

      expected_shipping_cost:
        shippingEnabled
            ? deliveryQuote.shipping_cost
            : 0,

      additional_notes:
        $("notes").value.trim()
    };

    submitting = true;

    // Batalkan hasil pengecekan stok lama.
    availabilityRequest++;
    loadingAvailability = false;

    checkout.textContent = "Creating booking...";

    renderCart();
    refresh();

    try {
      const items = await resolveItems(
        rentalStartTime,
        snapshot
      );

      const booking = await postAPI(
        "bookings/create.php",
        {
          ...payload,
          items
        }
      );

      const bookingCode = encodeURIComponent(
        booking.booking_code
      );

      checkout.textContent = "Redirecting...";

      if (paymentMethod === "QRIS") {
        window.location.replace(
          `/pages/payment.php?order=${bookingCode}`
        );
      } else {
        window.location.replace(
          `/pages/receipt.php?order=${bookingCode}`
        );
      }

    } catch (error) {
      console.error("Checkout error:", error);

        if (error.code === "SHIPPING_COST_CHANGED") {
            deliveryQuote = null;

            showMessage(
                "Shipping cost has changed. " +
                "Please select your delivery location again " +
                "and review the updated total."
            );

            const retryButton =
                document.getElementById(
                    "retry-delivery-quote"
                );

            if (retryButton) {
                retryButton.hidden = false;
            }


        } else if (error.code === "SLOT_TAKEN") {

            // Konflik terdeteksi oleh backend saat
            // melakukan validasi akhir pemesanan.
            const message =
                "One or more selected units are no longer " +
                "available for this rental period. " +
                "Your booking could not be completed. " +
                "Please review your cart.";

            showMessage(message);

            if (window.Popup) {
                void window.Popup.error(
                    message,
                    "Booking Conflict"
                );
            }

        } else if (error.code === "CART_UNAVAILABLE") {

            // Device tidak tersedia ketika keranjang
            // divalidasi ulang sebelum request checkout.
            showMessage(error.message);

            if (window.Popup) {
                void window.Popup.warning(
                    error.message,
                    "Availability Changed"
                );
            }

        } else {
            showMessage(error.message);
        }

        submitting = false;

      renderCart();
      refresh();
      updateAvailability();
    }
  });


  /* =========================================
     Initialization
     ========================================= */

  /**
   * Inisialisasi halaman pemesanan.
   *
   * Parameter unit pada URL dapat digunakan
   * untuk memilih kategori PS3 atau PS4 secara awal.
   *
   * Setelah tampilan diinisialisasi, availability
   * diperiksa dan diperbarui secara berkala.
   */

  const wanted = new URLSearchParams(
    window.location.search
  ).get("unit");

  if (wanted === "ps3" || wanted === "ps4") {
    selectedConsole = wanted;
  }

  renderCart();
  refresh();

  updateAvailability();
  // Perbarui availability ketika customer kembali
  // ke tab pemesanan dan checkout tidak berlangsung.
  document.addEventListener(
    "visibilitychange",

    () => {
      if (!document.hidden && !submitting) {
        updateAvailability();
      }
    }
  );
  // Periksa ketersediaan perangkat setiap 15 detik.
  //
  // Pemeriksaan dilewati ketika tab tidak terlihat,
  // checkout sedang berlangsung, atau pemeriksaan
  // availability sebelumnya masih berjalan.
  setInterval(() => {
    if (
      !document.hidden &&
      !submitting &&
      !loadingAvailability
    ) {
      updateAvailability();
    }
  }, 15000);

})();