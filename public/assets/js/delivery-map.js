

/**
 * @file delivery-map.js
 * @description NovaPS - Delivery Location Map
 *
 * Leaflet + OpenStreetMap.
 * Haversine shipping calculation.
 * Geoapify reverse geocoding.
 *
 * Mengelola pemilihan lokasi pengiriman customer
 * melalui peta interaktif dan browser geolocation.
 *
 * Modul mengirim koordinat lokasi kepada backend
 * PHP untuk memperoleh estimasi biaya pengiriman
 * dan alamat hasil reverse geocoding.
 *
 * FEATURES:
 * - Interactive delivery map.
 * - Manual location selection.
 * - Browser geolocation.
 * - Draggable delivery marker.
 * - Coordinate validation.
 * - Reverse geocoding melalui backend.
 * - Delivery distance and duration estimation.
 * - Shipping cost estimation.
 * - Store marker dan distance line.
 * - Debounced delivery lookup.
 * - Request cancellation menggunakan AbortController.
 * - Pencegahan stale response.
 * - Perlindungan alamat yang diedit secara manual.
 * - Retry shipping calculation.
 * - Clear delivery pin.
 * - Sinkronisasi delivery state dengan order form.
 *
 * DEPENDENCIES:
 * - Leaflet (window.L).
 * - OpenStreetMap tile service.
 * - Backend PHP delivery endpoints.
 * - Geoapify melalui backend reverse geocoding.
 *
 * BACKEND ENDPOINTS:
 * - POST /api/delivery/quote.php
 * - POST /api/delivery/reverse-geocode.php
 *
 * CUSTOM EVENTS:
 * - novaps:delivery-quote
 *
 * BROWSER APIs:
 * - Geolocation API.
 * - Fetch API.
 * - AbortController.
 * - CustomEvent.
 * - setTimeout() dan clearTimeout().
 *
 * REQUEST CONFIGURATION:
 * - Geolocation timeout   : 15000 ms.
 * - Delivery quote timeout: 10000 ms.
 * - Address lookup timeout: 12000 ms.
 * - Delivery lookup delay : 400 ms.
 *
 * Catatan:
 * Perhitungan jarak dan biaya pengiriman dilakukan
 * melalui backend. Frontend menampilkan hasil
 * estimasi yang diterima dari API.
 *
 * Estimasi jarak bukan hasil navigasi rute jalan
 * secara langsung dan waktu perjalanan bersifat
 * perkiraan.
 *
 * @author NovaPS Team
 * @version 1.0.0
 */

(() => {
    "use strict";

    const mapElement =
        document.getElementById("delivery-map");

    const locateButton =
        document.getElementById("use-current-location");

    const clearButton =
        document.getElementById("clear-delivery-pin");

    const latitudeInput =
        document.getElementById("delivery-latitude");

    const longitudeInput =
        document.getElementById("delivery-longitude");

    const statusElement =
        document.getElementById("delivery-location-status");

    const coordinatesElement =
        document.getElementById("delivery-coordinates");

    const addressInput =
    document.getElementById("address");

    const addressHint =
        document.getElementById("delivery-address-hint");

    const quoteState =
        document.getElementById("delivery-quote-state");

    const distanceElement =
        document.getElementById("delivery-distance");

    const durationElement =
        document.getElementById("delivery-duration");

    const shippingElement =
        document.getElementById("delivery-shipping-cost");

    const rateElement =
        document.getElementById("delivery-rate");

    const estimateHint =
        document.getElementById("delivery-estimate-hint");

    const retryQuoteButton =
        document.getElementById("retry-delivery-quote");

    if (!mapElement) return;

    const fields = [
        locateButton,
        clearButton,
        latitudeInput,
        longitudeInput,
        statusElement,
        coordinatesElement,

        addressInput,
        addressHint,
        quoteState,
        distanceElement,
        durationElement,
        shippingElement,
        rateElement,
        estimateHint,
        retryQuoteButton
    ];

    if (
        typeof L === "undefined" ||
        fields.some(field => !field)
    ) {
        console.error(
            "Leaflet or delivery map elements are unavailable."
        );

        if (statusElement) {
            statusElement.textContent =
                "Unable to load the map. Please refresh the page.";
        }

        if (locateButton) {
            locateButton.disabled = true;
        }

        if (clearButton) {
            clearButton.disabled = true;
        }

        return;
    }


    /* =========================================
       Map Initialization
       ========================================= */

    // Initial map center, not a delivery location.
    const MALANG_CENTER = [-7.9666, 112.6326];

    const map = L.map(mapElement).setView(
        MALANG_CENTER,
        13
    );

    L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            maxZoom: 19,

            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">' +
                'OpenStreetMap contributors</a>'
        }
    ).addTo(map);

    map.attributionControl.addAttribution(
        '<a href="https://www.geoapify.com/" ' +
        'target="_blank" rel="noopener noreferrer">' +
        'Geoapify</a>'
    );


    /**
     * Delivery map dan asynchronous request state.
     *
     * marker:
     * Marker lokasi pengiriman customer.
     *
     * locationRequest:
     * Identifier untuk mengabaikan hasil geolocation
     * yang sudah tidak sesuai dengan pilihan terbaru.
     *
     * deliveryRequest:
     * Identifier untuk mengabaikan response quote
     * dan reverse geocoding yang sudah tidak relevan.
     *
     * addressRevision:
     * Versi perubahan alamat untuk melindungi
     * alamat yang diedit selama proses lookup.
     *
     * lookupTimer:
     * Timer penundaan request delivery lookup.
     *
     * quoteController dan addressController:
     * AbortController untuk membatalkan request HTTP.
     *
     * storeMarker dan distanceLine:
     * Elemen visual informasi pengiriman pada peta.
     */


    let marker = null;

    // Prevent outdated geolocation results
    // from replacing a manually selected pin.
    let locationRequest = 0;

    let deliveryRequest = 0;

    let addressRevision = 0;

    let lookupTimer = null;

    let quoteController = null;
    let addressController = null;

    let storeMarker = null;
    let distanceLine = null;

    const rupiah = new Intl.NumberFormat("id-ID");

    addressInput.addEventListener("input", () => {
        addressRevision++;
    });


    /* =========================================
       Location Button
       ========================================= */

    const locateIcon = locateButton.querySelector("svg");

    const locateLabel = document.createElement("span");

    locateLabel.textContent = "Use My Location";

    if (locateIcon) {
        locateButton.replaceChildren(
            locateIcon,
            locateLabel
        );
    } else {
        locateButton.replaceChildren(locateLabel);
    }

    /**
     * Mengatur loading state tombol geolocation.
     *
     * Tombol dinonaktifkan selama proses pencarian
     * lokasi dan atribut aria-busy disinkronkan
     * dengan status request.
     *
     * @param {boolean} isLocating Status pencarian lokasi.
     * @returns {void}
     */

    function setLocating(isLocating) {
        locateButton.disabled = isLocating;

        locateButton.setAttribute(
            "aria-busy",
            String(isLocating)
        );

        locateLabel.textContent = isLocating
            ? "Locating..."
            : "Use My Location";
    }

    /**
     * Membatalkan penggunaan hasil geolocation lama.
     *
     * Identifier request dinaikkan agar callback
     * dari request sebelumnya tidak digunakan.
     *
     * Fungsi ini tidak menghentikan proses internal
     * getCurrentPosition() pada browser.
     *
     * @returns {void}
     */

    function cancelLocationRequest() {
        locationRequest++;

        setLocating(false);
    }


    /* =========================================
       Status and Form Synchronization
       ========================================= */

    function setStatus(message) {
        statusElement.textContent = message;
    }

    /**
     * Memberitahukan perubahan koordinat kepada
     * feature script yang menggunakan delivery map.
     *
     * Event change dikirim pada input latitude
     * dan longitude agar order form dapat
     * mengevaluasi kembali kesiapan pengiriman.
     *
     * @returns {void}
     */

    function notifyLocationChange() {
        latitudeInput.dispatchEvent(
            new Event("change", {
                bubbles: true
            })
        );

        longitudeInput.dispatchEvent(
            new Event("change", {
                bubbles: true
            })
        );
    }


/* ========================================
   Delivery Quote & Address Lookup
   ======================================== */

    /**
     * Mengirim koordinat lokasi ke endpoint delivery.
     *
     * Digunakan untuk mengambil estimasi pengiriman
     * maupun alamat hasil reverse geocoding.
     *
     * Request menggunakan JSON payload, session cookie,
     * dan AbortSignal untuk mendukung pembatalan.
     *
     * @param {string} endpoint Nama endpoint delivery.
     * @param {Object} coordinates Koordinat pengiriman.
     * @param {number} coordinates.delivery_latitude
     * @param {number} coordinates.delivery_longitude
     * @param {AbortSignal} signal Sinyal pembatalan request.
     *
     * @returns {Promise<Object>} Data dari response API.
     * @throws {Error} Jika request atau response gagal.
     */

    async function requestDelivery(endpoint, coordinates, signal) {
        const response = await fetch(
            `/api/delivery/${endpoint}.php`,
            {
                method: "POST",

                credentials: "same-origin",

                cache: "no-store",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(coordinates),

                signal
            }
        );

        const result = await response.json();

        if (
            !response.ok ||
            result.success !== true
        ) {
            throw new Error(
                result.message ||
                "Unable to load delivery information."
            );
        }

        return result.data;
    }

    /**
     * Mempublikasikan delivery quote kepada
     * modul lain melalui custom event.
     *
     * Quote bernilai null digunakan untuk
     * menginformasikan bahwa estimasi sebelumnya
     * sudah tidak dapat digunakan.
     *
     * @param {Object|null} quote Estimasi pengiriman.
     * @returns {void}
     */

    function publishQuote(quote) {
        document.dispatchEvent(
            new CustomEvent(
                "novaps:delivery-quote",
                {
                    detail: {
                        quote
                    }
                }
            )
        );
    }


    function removeDistanceLine() {
        if (distanceLine) {
            map.removeLayer(distanceLine);

            distanceLine = null;
        }
    }

    /**
     * Membatalkan proses delivery lookup sebelumnya.
     *
     * Identifier request diperbarui untuk mencegah
     * response lama mengubah state terbaru.
     *
     * Timer lookup dibersihkan dan request quote
     * serta reverse geocoding dibatalkan melalui
     * AbortController apabila masih tersedia.
     *
     * @returns {void}
     */

    function cancelDeliveryRequests() {
        deliveryRequest++;

        clearTimeout(lookupTimer);

        lookupTimer = null;

        quoteController?.abort();
        addressController?.abort();

        quoteController = null;
        addressController = null;
    }

    /**
     * Mengembalikan tampilan estimasi pengiriman
     * ke kondisi awal atau loading state.
     *
     * Informasi jarak, durasi, biaya, dan distance
     * line sebelumnya dibersihkan.
     *
     * Quote null dipublikasikan agar order form
     * tidak menggunakan estimasi lama.
     *
     * @param {string} [message="Select a location"]
     *        Pesan status estimasi pengiriman.
     *
     * @returns {void}
     */

    function resetDeliveryQuote(
        message = "Select a location"
    ) {
        removeDistanceLine();

        distanceElement.textContent = "—";
        durationElement.textContent = "—";

        shippingElement.textContent = "—";

        rateElement.textContent =
            "Select your destination";

        estimateHint.textContent =
            "Delivery distance is estimated using a correction factor. " +
            "Travel time is approximate.";

        quoteState.textContent = message;

        retryQuoteButton.hidden = true;

        publishQuote(null);
    }


    function renderDeliveryQuote(quote) {
        distanceElement.textContent =
            `${Number(quote.distance_km).toLocaleString(
                "id-ID",
                {
                    maximumFractionDigits: 3
                }
            )} km`;

        durationElement.textContent =
            `~${quote.travel_minutes} min`;

        shippingElement.textContent =
            `Rp${rupiah.format(
                quote.shipping_cost
            )}`;

        rateElement.textContent =
            `Rp${rupiah.format(quote.rate_per_km)}/km` +
            ` · Rounded up to Rp${rupiah.format(quote.rounding_step)}`;

        const straightLineDistance = Number(
            quote.straight_line_distance_km
        ).toLocaleString("id-ID", {
            maximumFractionDigits: 3
        });

        const distanceFactor = Number(
            quote.distance_factor
        ).toLocaleString("id-ID", {
            maximumFractionDigits: 2
        });

        estimateHint.textContent =
            `Straight-line distance: ${straightLineDistance} km. ` +
            `Correction factor: ${distanceFactor}×. ` +
            "Travel time is approximate and does not account for traffic.";

        quoteState.textContent =
            "Estimate ready";

        retryQuoteButton.hidden = true;

        const storePosition = [
            quote.store_latitude,
            quote.store_longitude
        ];

        const customerPosition = [
            quote.delivery_latitude,
            quote.delivery_longitude
        ];

        if (!storeMarker) {
            storeMarker = L.circleMarker(
                storePosition,
                {
                    radius: 8,

                    color: "#ffffff",

                    weight: 2,

                    fillColor: "#4f46e5",

                    fillOpacity: 1,

                    interactive: true
                }
            ).addTo(map);

            storeMarker.bindTooltip("NovaPS");

        } else {
            storeMarker.setLatLng(storePosition);
        }

        removeDistanceLine();

        distanceLine = L.polyline(
            [
                storePosition,
                customerPosition
            ],
            {
                color: "#6366f1",
                weight: 3,
                dashArray: "7 6",
                opacity: 0.85,
                interactive: false
            }
        ).addTo(map);

        publishQuote(quote);
    }

    /**
     * Mengambil estimasi pengiriman dari backend PHP.
     *
     * Request memiliki timeout 10 detik dan dapat
     * dibatalkan melalui AbortController.
     *
     * Response hanya digunakan apabila identifier
     * request masih sesuai dengan lokasi terbaru.
     *
     * Jika estimasi gagal diperoleh, quote sebelumnya
     * dibersihkan dan tombol retry ditampilkan.
     *
     * Timer timeout dan referensi controller
     * dibersihkan setelah request selesai.
     *
     * @param {Object} coordinates Koordinat pengiriman.
     * @param {number} requestId Identifier delivery request.
     * @returns {Promise<void>}
     */

    async function loadDeliveryQuote(coordinates, requestId) {
        quoteController = new AbortController();

        const controller = quoteController;

        const timeout = setTimeout(
            () => controller.abort(),
            10000
        );

        try {
            const quote = await requestDelivery(
                "quote",
                coordinates,
                controller.signal
            );

            if (
                requestId !== deliveryRequest
            ) {
                return;
            }

            renderDeliveryQuote(quote);

        } catch (error) {
            if (
                requestId !== deliveryRequest
            ) {
                return;
            }

            resetDeliveryQuote(
                "Estimate unavailable"
            );

            retryQuoteButton.hidden = false;

        } finally {
            clearTimeout(timeout);

            if (quoteController === controller) {
                quoteController = null;
            }
        }
    }

    /**
     * Mengambil alamat berdasarkan koordinat lokasi
     * melalui endpoint reverse geocoding.
     *
     * Backend menangani integrasi dengan Geoapify.
     *
     * Request memiliki timeout 12 detik dan dapat
     * dibatalkan melalui AbortController.
     *
     * Alamat hasil lookup hanya diterapkan apabila:
     * - Request masih sesuai dengan lokasi terbaru.
     * - Customer belum mengubah alamat selama lookup.
     * - Backend mengembalikan alamat yang tidak kosong.
     *
     * Jika lookup gagal, customer tetap dapat
     * mengisi atau mengonfirmasi alamat secara manual.
     *
     * @param {Object} coordinates Koordinat pengiriman.
     * @param {number} requestId Identifier delivery request.
     * @param {number} revision Versi perubahan alamat.
     * @returns {Promise<void>}
     */

    async function loadDeliveryAddress(
        coordinates,
        requestId,
        revision
    ) {
        addressController = new AbortController();

        const controller = addressController;

        const timeout = setTimeout(
            () => controller.abort(),
            12000
        );

        try {
            const result = await requestDelivery(
                "reverse-geocode",
                coordinates,
                controller.signal
            );

            if (
                requestId !== deliveryRequest
            ) {
                return;
            }

            if (revision !== addressRevision) {
                addressHint.textContent =
                    "Your manually edited address has been kept.";

                return;
            }

            if (
                typeof result.address !== "string" ||
                result.address.trim() === ""
            ) {
                addressHint.textContent =
                    "Address not found. Please enter it manually.";

                return;
            }

            addressInput.value =
                result.address;

            addressInput.dispatchEvent(
                new Event(
                    "input",
                    {
                        bubbles: true
                    }
                )
            );

            addressHint.textContent =
                "Address detected from your selected location. " +
                "You can edit it for better accuracy.";

        } catch (error) {
            if (
                requestId !== deliveryRequest
            ) {
                return;
            }

            addressHint.textContent =
                "Unable to detect the address. " +
                "Please enter or confirm it manually.";

        } finally {
            clearTimeout(timeout);

            if (
                addressController === controller
            ) {
                addressController = null;
            }
        }
    }

    /**
     * Menjadwalkan pengambilan estimasi pengiriman
     * dan alamat berdasarkan koordinat terbaru.
     *
     * Request sebelumnya dibatalkan terlebih dahulu
     * agar hasil lama tidak digunakan kembali.
     *
     * Penundaan selama 400 milidetik digunakan
     * sebagai debounce untuk mengurangi request
     * ketika customer mengubah lokasi secara cepat.
     *
     * Delivery quote dan reverse geocoding dijalankan
     * secara independen setelah timer selesai.
     *
     * Reverse geocoding bersifat opsional sehingga
     * kegagalan pencarian alamat tidak secara langsung
     * membatalkan estimasi biaya pengiriman.
     *
     * @returns {void}
     */

    function scheduleDeliveryLookup() {
        cancelDeliveryRequests();

        resetDeliveryQuote(
            "Calculating..."
        );

        const coordinates = {
            delivery_latitude:
                Number(latitudeInput.value),

            delivery_longitude:
                Number(longitudeInput.value)
        };

        const requestId = deliveryRequest;

        const revision = addressRevision;

        addressHint.textContent =
            "Detecting your delivery address...";

        lookupTimer = setTimeout(() => {

            // Calculate shipping independently.
            loadDeliveryQuote(
                coordinates,
                requestId
            );

            // Address lookup is optional.
            loadDeliveryAddress(
                coordinates,
                requestId,
                revision
            );

        }, 400);
    }


    retryQuoteButton.addEventListener(
        "click",
        () => {
            if (
                latitudeInput.value === "" ||
                longitudeInput.value === ""
            ) {
                return;
            }

            quoteController?.abort();

            resetDeliveryQuote(
                "Calculating..."
            );

            // Retry only the shipping calculation.
            // Do not request Geoapify again.

            loadDeliveryQuote(
                {
                    delivery_latitude:
                        Number(latitudeInput.value),

                    delivery_longitude:
                        Number(longitudeInput.value)
                },
                deliveryRequest
            );
        }
    );


    /* =========================================
       Set Delivery Pin
       ========================================= */

    /**
     * Menetapkan lokasi pengiriman customer.
     *
     * Proses penetapan lokasi:
     * 1. Mengonversi koordinat menjadi number.
     * 2. Memvalidasi rentang latitude dan longitude.
     * 3. Membuat atau memindahkan delivery marker.
     * 4. Menyimpan koordinat ke input form.
     * 5. Memperbarui informasi lokasi.
     * 6. Mengatur zoom jika diperlukan.
     * 7. Menjadwalkan delivery lookup.
     * 8. Mengirim event perubahan koordinat.
     *
     * Marker dapat dipindahkan melalui drag interaction.
     * Ketika drag dimulai, koordinat dan estimasi lama
     * dibersihkan agar tidak digunakan untuk checkout.
     *
     * Koordinat disimpan dengan tujuh angka desimal.
     *
     * @param {number} lat Latitude lokasi.
     * @param {number} lng Longitude lokasi.
     * @param {boolean} [zoom=false] Fokus peta ke lokasi.
     *
     * @returns {boolean} True jika lokasi berhasil
     * ditetapkan, false jika koordinat tidak valid.
     */

    function setPin(lat, lng, zoom = false) {
        const latitude = Number(lat);
        const longitude = Number(lng);

        const valid =
            Number.isFinite(latitude) &&
            Number.isFinite(longitude) &&
            latitude >= -90 &&
            latitude <= 90 &&
            longitude >= -180 &&
            longitude <= 180;

        if (!valid) {
            setStatus(
                "Invalid coordinates. Please select another location."
            );

            return false;
        }

        const position = [
            latitude,
            longitude
        ];

        if (!marker) {
            marker = L.marker(position, {
                draggable: true
            }).addTo(map);

            marker.on("dragstart", () => {
                cancelLocationRequest();

                cancelDeliveryRequests();

                resetDeliveryQuote(
                    "Selecting location..."
                );

                latitudeInput.value = "";
                longitudeInput.value = "";

                notifyLocationChange();
            });

            marker.on("dragend", () => {
                cancelLocationRequest();

                const point = marker.getLatLng();

                setPin(
                    point.lat,
                    point.lng
                );
            });

        } else {
            marker.setLatLng(position);
        }

        latitudeInput.value =
            latitude.toFixed(7);

        longitudeInput.value =
            longitude.toFixed(7);

        coordinatesElement.textContent =
            `Latitude: ${latitudeInput.value} | ` +
            `Longitude: ${longitudeInput.value}`;

        setStatus(
            "Make sure the pin matches your delivery destination."
        );

        if (zoom) {
            map.setView(position, 17);
        }

        scheduleDeliveryLookup();

        notifyLocationChange();

        return true;
    }


    /* =========================================
       Manual Location Selection
       ========================================= */

    map.on("click", event => {
        cancelLocationRequest();

        setPin(
            event.latlng.lat,
            event.latlng.lng
        );
    });


    /* =========================================
       Browser Geolocation
       ========================================= */

    /**
     * Menangani permintaan lokasi aktual customer
     * melalui browser Geolocation API.
     *
     * Geolocation membutuhkan dukungan browser,
     * izin pengguna, dan secure context.
     *
     * CONFIGURATION:
     * - enableHighAccuracy: true.
     * - timeout: 15000 ms.
     * - maximumAge: 0.
     *
     * Request identifier mencegah hasil geolocation
     * lama menggantikan lokasi yang sudah dipilih
     * secara manual oleh customer.
     *
     * Jika geolocation gagal, customer tetap dapat
     * menentukan lokasi melalui peta.
     */

    locateButton.addEventListener("click", () => {

        if (!navigator.geolocation) {
            setStatus(
                "Your browser does not support location access. " +
                "Please select your location manually."
            );

            return;
        }

        if (!window.isSecureContext) {
            setStatus(
                "Location access requires a secure connection. " +
                "Please select your location manually."
            );

            return;
        }

        const requestId = ++locationRequest;

        setLocating(true);

        setStatus(
            "Finding your current location..."
        );

        try {
            navigator.geolocation.getCurrentPosition(

                // Success
                position => {
                    if (
                        requestId !== locationRequest
                    ) {
                        return;
                    }

                    setLocating(false);

                    setPin(
                        position.coords.latitude,
                        position.coords.longitude,
                        true
                    );
                },

                // Error
                error => {
                    if (
                        requestId !== locationRequest
                    ) {
                        return;
                    }

                    setLocating(false);

                    const messages = {

                        1:
                            "Location permission was denied. " +
                            "Please select your location manually.",

                        2:
                            "Your current location is unavailable. " +
                            "Please select a location on the map.",

                        3:
                            "Location request timed out. " +
                            "Try again or select your location manually."
                    };

                    setStatus(
                        messages[error.code] ||
                        "Unable to determine your current location."
                    );
                },

                {
                    enableHighAccuracy: true,
                    timeout: 15000,
                    maximumAge: 0
                }
            );

        } catch (error) {
            if (requestId !== locationRequest) {
                return;
            }

            setLocating(false);

            setStatus(
                "Unable to access your location. " +
                "Please select it manually on the map."
            );

            console.error(
                "Geolocation error:",
                error
            );
        }

    });


    /* =========================================
       Clear Delivery Pin
       ========================================= */

    /**
     * Menghapus lokasi pengiriman yang sedang dipilih.
     *
     * RESET FLOW:
     * 1. Invalidasi request geolocation sebelumnya.
     * 2. Batalkan delivery lookup yang masih aktif.
     * 3. Bersihkan estimasi biaya pengiriman.
     * 4. Kosongkan alamat pengiriman.
     * 5. Kirim event input pada field alamat.
     * 6. Hapus delivery marker dari peta.
     * 7. Kosongkan latitude dan longitude.
     * 8. Perbarui status lokasi.
     * 9. Sinkronkan perubahan dengan order form.
     *
     * Alamat dikosongkan agar hasil reverse geocoding
     * dari lokasi sebelumnya tidak digunakan kembali.
     *
     * Customer perlu memilih lokasi baru sebelum
     * melanjutkan proses pemesanan.
     */

    clearButton.addEventListener("click", () => {
        cancelLocationRequest();

        cancelDeliveryRequests();

        resetDeliveryQuote();

        addressInput.value = "";

        addressInput.dispatchEvent(
            new Event("input", {
                bubbles: true
            })
        );

        addressHint.textContent =
            "Select a new location on the map " +
            "and confirm your delivery address.";

        if (marker) {
            map.removeLayer(marker);

            marker = null;
        }

        latitudeInput.value = "";
        longitudeInput.value = "";

        coordinatesElement.textContent = "";

        setStatus(
            "Select your delivery destination on the map."
        );

        notifyLocationChange();
    });



    /* =========================================
       Final Initialization
       ========================================= */

    clearButton.disabled = true;

    window.addEventListener("load", () => {
        map.invalidateSize();
    });

})();
