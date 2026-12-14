/*
 * NovaPS - Shared Admin Order Detail
 * Digunakan oleh Dashboard dan Manage Orders.
 */

window.NovaOrderDetail = (() => {
  "use strict";

  const API = "/api/admin";

  const el = id => document.getElementById(id);

  const rupiah = value =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(Number(value) || 0);

  function formatSchedule(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        dateStyle: "medium",
        timeStyle: "short"
    }).format(date) + " WIB";
}

  let onChanged = async () => {};

  function setOnChanged(callback) {
    onChanged = typeof callback === "function"
      ? callback
      : async () => {};
  }

  async function getJSON(path) {
    const response = await fetch(`${API}/${path}`, {
      credentials: "same-origin",
      cache: "no-store"
    });

    if (response.status === 401 || response.status === 403) {
      location.replace("/admin/login.php");
      throw new Error("Sesi admin tidak valid.");
    }

    const result = await response.json();

    if (!response.ok || result.success !== true) {
      throw new Error(
        result.message || "Gagal mengambil data."
      );
    }

    return result;
  }

  const modal = el("orderModal");
  const modalBody = el("orderBody");
  const modalActions = el("orderActions");


  /* ========================================
     Order Detail - UI Helpers
     ======================================== */

  function createElement(tag, className = "", content = null) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (content !== null) {
      element.textContent = String(content);
    }

    return element;
  }

  function createCard(title, extraClass = "") {
    const section = createElement(
      "section",
      `od-card ${extraClass}`.trim()
    );

    const heading = createElement(
      "h3",
      "od-card-title",
      title
    );

    section.appendChild(heading);

    return section;
  }

  function createStatusBadge(status) {
    const statusColors = {
      Pending: "neutral",
      PendingPayment: "neutral",
      AwaitingVerification: "warning",
      Confirmed: "info",
      Booked: "info",
      Shipped: "delivery",
      Paid: "success",
      Complete: "success",
      Rented: "success",
      Verified: "success",
      Approved: "success",
      Rejected: "danger",
      Cancelled: "danger",
      Expired: "danger",
      Overdue: "danger",
      Returned: "neutral",
      Missing: "neutral",
      NotRequired: "neutral",
      UnderReview: "warning",
      Refunded: "success"
    };

    const statusLabels = {
      PendingPayment: "Pending Payment",
      AwaitingVerification: "Awaiting Verification",
      NotRequired: "Not Required",
      UnderReview: "Under Review",
      Missing: "Not Uploaded"
    };

    const value = String(status || "Unknown");

    const color = Object.hasOwn(statusColors, value)
      ? statusColors[value]
      : "neutral";

    const label = Object.hasOwn(statusLabels, value)
      ? statusLabels[value]
      : value;

    return createElement(
      "span",
      `od-badge od-badge--${color}`,
      label
    );
  }

  function addDetailRow(parent, label, value) {
    const row = createElement("div", "od-detail-row");

    const name = createElement(
      "span",
      "od-detail-label",
      label
    );

    const detail = createElement(
      "span",
      "od-detail-value"
    );

    if (value instanceof Node) {
      detail.appendChild(value);
    } else {
      detail.textContent = String(value ?? "—");
    }

    row.append(name, detail);
    parent.appendChild(row);

    return row;
  }

  function createStatusCard(label, status, description = null) {
    const card = createElement("div", "od-status-card");

    card.append(
      createElement("span", "od-status-label", label),
      createStatusBadge(status)
    );

    if (description) {
      card.appendChild(
        createElement("span", "od-eyebrow", description)
      );
    }

    return card;
  }

  function createAlert(title, message, type = "danger") {
    const className = type === "warning"
      ? "od-alert od-alert--warning"
      : "od-alert";

    const alert = createElement("div", className);

    alert.append(
      createElement("strong", "od-alert-title", title),
      createElement("p", "", message)
    );

    return alert;
  }

  function normalizeWhatsAppNumber(phone) {
    let number = String(phone ?? "").replace(/[\s()+-]/g, "");

    if (number.startsWith("0")) {
      number = "62" + number.slice(1);
    } else if (number.startsWith("8")) {
      number = "62" + number;
    }

    if (!/^628\d{7,12}$/.test(number)) {
      return null;
    }

    return number;
  }


  function addPhoneRow(parent, phone) {
    addDetailRow(
      parent,
      "Phone Number",
      phone || "—"
    );

    const whatsappNumber = normalizeWhatsAppNumber(phone);

    if (!whatsappNumber) {
      return;
    }

    const link = createElement(
      "a",
      "od-whatsapp",
      "Chat WhatsApp"
    );

    link.href = `https://wa.me/${whatsappNumber}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = "Hubungi customer melalui WhatsApp";

    parent.appendChild(link);
  }


  /* ========================================
     Order Detail - Section Renderers
     ======================================== */

  function renderBookingOverview(booking) {
    const overview = createElement("div", "od-overview");

    const reference = createElement("div");

    reference.append(
      createElement(
        "p",
        "od-eyebrow",
        "Booking Reference"
      ),
      createElement(
        "p",
        "od-booking-code",
        `#${booking.booking_code || "—"}`
      )
    );

    const type = createElement(
      "span",
      "od-badge od-badge--info",
      booking.scheduled_at ? "Pre-order" : "Rent Now"
    );

    overview.append(reference, type);

    return overview;
  }

  function renderBookingStatuses(booking) {
    const grid = createElement("div", "od-status-grid");

    grid.append(
      createStatusCard(
        "Payment Status",
        booking.payment?.status,
        booking.payment?.method || "—"
      ),
      createStatusCard(
        "Fulfillment Status",
        booking.fulfillment_status
      )
    );

    return grid;
  }

  function renderCustomerInformation(booking) {
    const section = createCard("Customer Information");

    const customer = booking.customer || {};

    const identityStatus =
      customer.identity_status || "Missing";

    section.append(
      createElement(
        "p",
        "od-customer-name",
        customer.full_name || "—"
      )
    );

    addDetailRow(
      section,
      "Identity Status",
      createStatusBadge(identityStatus)
    );

    addPhoneRow(section, customer.phone);

    return section;
  }

  function renderRentalItems(booking) {
    const section = createCard("Rental Items");

    const items = booking.items || [];

    section.appendChild(
      createElement(
        "p",
        "od-eyebrow",
        `${items.length} unit(s)`
      )
    );

    if (items.length === 0) {
      section.appendChild(
        createElement(
          "p",
          "od-payment-note",
          "No rental items available."
        )
      );

      return section;
    }

    for (const item of items) {
      const row = createElement("div", "od-item");

      const icon = createElement(
        "div",
        "od-item-icon"
      );

      // Static SVG icon, not database content.
      icon.innerHTML = `
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect
            x="2"
            y="6"
            width="20"
            height="12"
            rx="3"
          />
          <path d="M6 12h4M8 10v4"/>
          <circle cx="15.5" cy="11" r=".6"/>
          <circle cx="17.5" cy="13" r=".6"/>
        </svg>
      `;

      const information = createElement(
        "div",
        "od-item-info"
      );

      information.append(
        createElement(
          "p",
          "od-item-name",
          item.device_name || "Unknown Device"
        ),
        createElement(
          "p",
          "od-item-duration",
          `Rental duration: ${item.duration_days ?? "—"} day(s)`
        ),
        createStatusBadge(item.rental_status)
      );

      const price = createElement(
        "span",
        "od-item-price",
        rupiah(item.total_cost)
      );

      row.append(icon, information, price);

      section.appendChild(row);
    }

    return section;
  }

  function renderDeliveryInformation(booking) {
    const section = createCard("Delivery Information");

    addDetailRow(
      section,
      "Scheduled Delivery",
      booking.scheduled_at
        ? formatSchedule(booking.scheduled_at)
        : "As soon as possible"
    );

    addDetailRow(
      section,
      "Delivery Address",
      booking.address_snapshot
    );

    if (booking.additional_notes) {
      addDetailRow(
        section,
        "Additional Notes",
        booking.additional_notes
      );
    }

    if (booking.delivery_distance_meters != null) {
      addDetailRow(
        section,
        "Estimated Distance",
        `${(
          Number(booking.delivery_distance_meters) / 1000
        ).toFixed(2)} km`
      );
    }

    if (booking.delivery_duration_seconds != null) {
      const travelMinutes = Math.ceil(
        Number(booking.delivery_duration_seconds) / 60
      );

      addDetailRow(
        section,
        "Estimated Travel Time",
        `~${travelMinutes} minutes`
      );
    }

    if (booking.shipped_at) {
      addDetailRow(
        section,
        "Dispatched At",
        formatSchedule(booking.shipped_at)
      );
    }

    if (booking.completed_at) {
      addDetailRow(
        section,
        "Delivered At",
        formatSchedule(booking.completed_at)
      );
    }

    renderDeliveryMap(booking, section);

    return section;
  }

  function renderPaymentSummary(booking) {
    const section = createCard(
      "Payment Summary",
      "od-payment-summary"
    );

    addDetailRow(
      section,
      "Payment Method",
      booking.payment?.method
    );

    addDetailRow(
      section,
      "Rental Subtotal",
      rupiah(booking.rental_subtotal)
    );

    addDetailRow(
      section,
      "Delivery Fee",
      rupiah(booking.shipping_cost)
    );

    const total = createElement(
      "div",
      "od-payment-total"
    );

    total.append(
      createElement(
        "span",
        "od-total-label",
        "Order Total"
      ),
      createElement(
        "span",
        "od-total-value",
        rupiah(booking.total_cost)
      )
    );

    section.appendChild(total);

    const paymentStatus = booking.payment?.status;

    const paymentNotes = {
      Pending: "Payment has not been completed.",
      AwaitingVerification: "Waiting for payment verification.",
      Paid: "Payment has been verified.",
      Rejected: "Payment was rejected.",
      Expired: "The payment period has expired.",
      Cancelled: "Payment was cancelled."
    };

    const note = Object.hasOwn(
      paymentNotes,
      paymentStatus
    )
      ? paymentNotes[paymentStatus]
      : "Check the current payment status.";

    section.appendChild(
      createElement("p", "od-payment-note", note)
    );

    return section;
  }

  function createDocumentViewer({
    title,
    url,
    available
  }) {
    const section = document.createElement("section");
    section.className =
      "od-document";

    const heading = document.createElement("h3");
    heading.className = "od-card-title";
    heading.textContent = title;

    const status = document.createElement("p");
    status.className = "text-sm text-slate-500";

    section.append(heading, status);

    const ready = new Promise(resolve => {
      if (!available) {
        status.textContent = "Dokumen belum tersedia.";
        resolve(false);
        return;
      }

      status.textContent = "Memuat dokumen...";

      const image = document.createElement("img");

      image.className =
        "mt-2 max-h-[320px] w-full rounded-lg " +
        "border object-contain";

      image.alt = title;
      image.referrerPolicy = "no-referrer";

      image.addEventListener("load", () => {
        status.textContent =
          "Dokumen berhasil dimuat. Silakan periksa isinya.";
        resolve(true);
      }, { once: true });

      image.addEventListener("error", () => {
        status.textContent =
          "Dokumen gagal dimuat. Verifikasi tidak dapat dilakukan.";
        image.remove();
        resolve(false);
      }, { once: true });

      section.appendChild(image);
      image.src = url;
    });

    return { section, ready };
  }

  let deliveryMap = null;

  function destroyDeliveryMap() {
    if (deliveryMap) {
      deliveryMap.remove();
      deliveryMap = null;
    }
  }

  function renderShippingAction(booking) {
      if (
          booking.fulfillment_status !== "Confirmed" ||
          booking.payment?.status !== "Paid"
      ) {
          return;
      }

      const panel = document.createElement("div");

      panel.className =
          "mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4";

      const heading = document.createElement("h3");

      heading.className =
          "mb-2 font-semibold text-slate-800";

      heading.textContent = "Shipping Schedule";

      const message = document.createElement("p");

      message.className =
          "mb-3 text-sm text-slate-600";

      const button = document.createElement("button");

      button.type = "button";

      button.className =
          "btn btn-indigo px-4 py-2 text-sm font-semibold";

      button.textContent = "Ship Order";

      const canShip = Boolean(
          booking.verification?.can_ship
      );

      button.disabled = !canShip;

      if (!canShip) {

          if (
              booking.shipping_available_at &&
              Date.now() < new Date(
                  booking.shipping_available_at
              ).getTime()
          ) {
              message.textContent =
                  "Pesanan dapat dikirim mulai " +
                  formatSchedule(
                      booking.shipping_available_at
                  ) +
                  ". Buka kembali detail pesanan saat jadwal tiba.";

          } else {
              message.textContent =
                  "Pesanan belum memenuhi persyaratan pengiriman.";
          }

      } else if (booking.scheduled_at) {

          message.textContent =
              "Jadwal pengiriman: " +
              formatSchedule(booking.scheduled_at) +
              ". Pastikan seluruh perangkat siap dikirim.";

      } else {

          message.textContent =
              "Pembayaran telah diverifikasi. " +
              "Pesanan dapat segera dikirim.";
      }

      button.addEventListener("click", async () => {
          if (button.disabled) return;

          const confirmed = await Popup.confirm(
              `Pastikan seluruh perangkat booking ` +
              `${booking.booking_code} siap dikirim kepada customer.`,
              {
                  title: "Ship Order?",
                  confirmText: "Ship Order",
                  cancelText: "Cancel"
              }
          );

          if (
              !confirmed ||
              button.disabled ||
              !button.isConnected ||
              !modal.hasAttribute("data-open")
          ) {
              return;
          }

          button.disabled = true;
          button.textContent = "Shipping...";

          try {
              await postAdmin("bookings/ship.php", {
                  booking_id: booking.booking_id,
                  shipping_confirmed: true
              });

              closeModal();

              await onChanged();

          } catch (error) {
              await Popup.error(
                  error.message,
                  "Shipping Failed"
              );

              button.disabled = false;
              button.textContent = "Ship Order";
          }
      });

      panel.append(
          heading,
          message,
          button
      );

      modalActions.appendChild(panel);
  }


  function renderDeliveryMap(booking, parent) {
    destroyDeliveryMap();

    const latitude = booking.delivery_latitude;
    const longitude = booking.delivery_longitude;

    // Manual delivery address without a map pin.
    if (latitude == null || longitude == null) {
      addDetailRow(
        parent,
        "Delivery Location",
        "Use the delivery address."
      );

      return;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 || lat > 90 ||
      lng < -180 || lng > 180
    ) {
      addDetailRow(
        parent,
        "Delivery Location",
        "Invalid coordinates."
      );

      return;
    }

    const details = createElement(
      "details",
      "od-map-details"
    );

    const summary = createElement(
      "summary",
      "od-map-toggle",
      "View Delivery Map"
    );

    const content = createElement(
      "div",
      "od-map-content"
    );

    const mapElement = createElement(
      "div",
      "admin-delivery-map"
    );

    const coordinates = createElement(
      "p",
      "od-map-coordinates",
      `Latitude: ${lat.toFixed(7)}, ` +
      `Longitude: ${lng.toFixed(7)}`
    );

    const mapLink = createElement(
      "a",
      "od-map-link",
      "Open in OpenStreetMap"
    );

    mapLink.href =
      "https://www.openstreetmap.org/" +
      `?mlat=${encodeURIComponent(lat)}` +
      `&mlon=${encodeURIComponent(lng)}` +
      `#map=17/${lat}/${lng}`;

    mapLink.target = "_blank";
    mapLink.rel = "noopener noreferrer";

    content.append(
      mapElement,
      coordinates,
      mapLink
    );

    details.append(summary, content);
    parent.appendChild(details);

    let initialized = false;
    let localMap = null;

    details.addEventListener("toggle", () => {
      summary.textContent = details.open
        ? "Hide Delivery Map"
        : "View Delivery Map";

      if (
        !details.open ||
        !details.isConnected ||
        !modal.hasAttribute("data-open")
      ) {
        return;
      }

      if (!initialized) {
        if (typeof L === "undefined") {
          mapElement.textContent =
            "Map could not be loaded. Use the link below.";

          initialized = true;
          return;
        }

        localMap = L.map(mapElement, {
          scrollWheelZoom: false
        }).setView([lat, lng], 17);

        deliveryMap = localMap;

        L.tileLayer(
          "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 19,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">' +
              'OpenStreetMap contributors</a>'
          }
        ).addTo(localMap);

        L.marker([lat, lng])
          .addTo(localMap)
          .bindPopup("NovaPS Delivery Destination");

        initialized = true;
      }

      // Recalculate map dimensions after opening.
      requestAnimationFrame(() => {
        if (
          details.open &&
          details.isConnected &&
          localMap &&
          deliveryMap === localMap
        ) {
          localMap.invalidateSize();
        }
      });
    });
  }

  async function postAdmin(path, payload) {
    const response = await fetch(`${API}/${path}`, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (response.status === 401 || response.status === 403) {
      location.replace("/admin/login.php");
      throw new Error("Sesi admin tidak valid");
    }

    const result = await response.json();

    if (!response.ok || result.success !== true) {
      throw new Error(result.message || "Tindakan admin gagal");
    }

    return result.data;
  }


function renderDeliveryAction(booking) {
    if (
        booking.fulfillment_status !== "Shipped" ||
        booking.payment?.status !== "Paid"
    ) {
        return;
    }

    if (!booking.verification?.can_deliver) {
        const message = document.createElement("p");

        message.className =
            "mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600";

        if (
            booking.scheduled_at &&
            Date.now() < new Date(booking.scheduled_at).getTime()
        ) {
            message.textContent =
                "Rental dapat diaktifkan mulai " +
                formatSchedule(booking.scheduled_at) +
                ". Buka kembali detail pesanan saat jadwal tiba.";
        } else {
            message.textContent =
                "Pesanan belum memenuhi persyaratan aktivasi rental.";
        }

        modalActions.appendChild(message);
        return;
    }

    const button = document.createElement("button");

    button.type = "button";

    button.className =
        "btn btn-indigo px-4 py-2 text-sm font-semibold";

    button.textContent = "Konfirmasi Perangkat Diterima";

    button.addEventListener("click", async () => {
        const confirmed = await Popup.confirm(
            `Pastikan perangkat booking ${booking.booking_code} ` +
            "sudah diterima customer. Lanjutkan?",
            {
                title: "Confirm Delivery",
                confirmText: "Confirm Delivery",
                cancelText: "Cancel"
            }
        );

        if (
            !confirmed ||
            button.disabled ||
            !button.isConnected ||
            !modal.hasAttribute("data-open")
        ) {
            return;
        }

        button.disabled = true;
        button.textContent = "Memproses...";

        try {
            await postAdmin("bookings/deliver.php", {
                booking_id: booking.booking_id,
                delivery_confirmed: true
            });

            closeModal();
            await onChanged();

        } catch (error) {
            await Popup.error(
                error.message,
                "Delivery Confirmation Failed"
            );

            button.disabled = false;
            button.textContent = "Konfirmasi Perangkat Diterima";
        }
    });

    modalActions.appendChild(button);
}


  /* ========================================
     Order Detail - Main Controller
     ======================================== */

  async function openBooking(bookingId) {
    const result = await getJSON(
      `bookings/detail.php?booking_id=${encodeURIComponent(bookingId)}`
    );

    const booking = result.data;

    // Clean up the previous order.
    destroyDeliveryMap();

    modalBody.replaceChildren();
    modalActions.replaceChildren();

    /* Booking overview */

    modalBody.appendChild(
      renderBookingOverview(booking)
    );

    /* Cancellation or rejection notice */

    if (booking.cancel_reason) {
      const title =
        booking.fulfillment_status === "Cancelled"
          ? "Order Cancelled"
          : "Rejection / Cancellation Reason";

      modalBody.appendChild(
        createAlert(
          title,
          booking.cancel_reason
        )
      );
    }

    /* Transaction statuses */

    modalBody.appendChild(
      renderBookingStatuses(booking)
    );

    /* Identity verification notice */

    const identityVerified =
      booking.verification?.identity_verified === true;

    if (
      !identityVerified &&
      booking.fulfillment_status === "Pending"
    ) {
      const notice = createAlert(
        "Identity Verification Required",
        "Customer identity must be verified before " +
        "this order can be approved.",
        "warning"
      );

      const link = createElement(
        "a",
        "od-map-link",
        "Go to Manage Users"
      );

      link.href = "/admin/users.php";

      notice.appendChild(link);

      modalBody.appendChild(notice);
    }

    /* Responsive content layout */

    const layout = createElement(
      "div",
      "od-layout"
    );

    const leftColumn = createElement(
      "div",
      "od-column"
    );

    const rightColumn = createElement(
      "div",
      "od-column"
    );

    /* Left column */

    leftColumn.append(
      renderCustomerInformation(booking),
      renderRentalItems(booking),
      renderDeliveryInformation(booking)
    );

    /* Right column */

    rightColumn.appendChild(
      renderPaymentSummary(booking)
    );

    /* Payment proof */

    const isQRIS =
      booking.payment?.method === "QRIS";

    const paymentDocument = isQRIS
      ? createDocumentViewer({
          title: "Payment Proof (QRIS)",
          url:
            `${API}/bookings/payment-proof.php` +
            `?booking_id=${encodeURIComponent(booking.booking_id)}`,
          available: Boolean(
            booking.payment?.proof_uploaded
          )
        })
      : {
          section: document.createElement("div"),
          ready: Promise.resolve(true)
        };

    if (isQRIS) {
      rightColumn.appendChild(
        paymentDocument.section
      );
    } else {
      const cashSection = createCard(
        "Cash Payment"
      );

      cashSection.appendChild(
        createElement(
          "p",
          "od-payment-note",
          "Admin must confirm that payment " +
          "has been received."
        )
      );

      rightColumn.appendChild(cashSection);
    }

    layout.append(
      leftColumn,
      rightColumn
    );

    modalBody.appendChild(layout);

    /* Existing business actions */

    renderVerificationAction(
      booking,
      paymentDocument
    );

    renderShippingAction(booking);
    renderDeliveryAction(booking);
    renderRejectAction(booking);
    renderRefundAction(booking);

    /* Open modal */

    modal.setAttribute("data-open", "");
    modal.setAttribute("aria-hidden", "false");
  }

function renderRefundAction(booking) {
    if (!booking.verification?.can_manage_refund) {
        return;
    }

    const payment = booking.payment;
    const refundStatus = payment.refund_status;

    const labels = {
        UnderReview: "Under Review",
        NotRequired: "Not Required",
        Pending: "Pending Refund",
        Refunded: "Refunded"
    };

    const panel = document.createElement("section");

    panel.className =
        "mt-4 w-full space-y-3 rounded-lg " +
        "border border-slate-200 p-4";

    const heading = document.createElement("h3");
    heading.className = "font-semibold";
    heading.textContent = "Refund Management";

    panel.appendChild(heading);

    addDetailRow(
        panel,
        "Refund Status",
        labels[refundStatus] || "Unknown"
    );

    if (payment.refund_amount !== null) {
        addDetailRow(
            panel,
            "Refund Amount",
            rupiah(payment.refund_amount)
        );
    }

    if (payment.refund_received_at) {
        addDetailRow(
            panel,
            "Payment Received At",
            formatSchedule(payment.refund_received_at)
        );
    }

    if (payment.refunded_at) {
        addDetailRow(
            panel,
            "Refunded At",
            formatSchedule(payment.refunded_at)
        );
    }

    if (payment.refunded_by) {
        addDetailRow(
            panel,
            "Refunded By (User ID)",
            payment.refunded_by
        );
    }

    if (payment.refund_note) {
        addDetailRow(
            panel,
            "Refund Note",
            payment.refund_note
        );
    }

    modalActions.appendChild(panel);

    if (refundStatus === "Refunded") {
        return;
    }

    function makeField(labelText, input) {
        const label = document.createElement("label");
        label.className = "block space-y-1 text-sm";

        const title = document.createElement("span");
        title.textContent = labelText;

        label.append(title, input);
        panel.appendChild(label);
    }

    const amount = document.createElement("input");
    amount.type = "number";
    amount.min = "1";
    amount.max = "9999999999";
    amount.step = "1";
    amount.className = "field-input";
    amount.placeholder = "Actual received amount";

    const receivedAt = document.createElement("input");
    receivedAt.type = "datetime-local";
    receivedAt.className = "field-input";

    if (refundStatus === "UnderReview") {
        makeField("Actual Payment Received (IDR)", amount);

        makeField(
            "Payment Received At (WIB)",
            receivedAt
        );
    }

    const note = document.createElement("textarea");

    note.className =
        "w-full rounded-lg border border-slate-300 p-3 text-sm";

    note.rows = 3;
    note.maxLength = 255;
    note.placeholder =
        "Enter a refund update for the customer...";

    makeField("Note to Customer", note);

    const noteHint = document.createElement("p");

    noteHint.className =
        "text-xs text-slate-500";

    noteHint.textContent =
        "This note will be visible to the customer. " +
        "Do not include sensitive banking information.";

    panel.appendChild(noteHint);

    const buttons = document.createElement("div");

    buttons.className =
        "flex flex-wrap justify-end gap-2";

    const errorMessage = document.createElement("p");
    errorMessage.className = "text-sm text-red-600";
    errorMessage.setAttribute("role", "alert");

    let submitting = false;

    async function submit(action) {
        if (submitting) return;

        const trimmedNote = note.value.trim();

        if (
            trimmedNote.length < 5 ||
            trimmedNote.length > 255
        ) {
            errorMessage.textContent =
                "Catatan wajib diisi dengan 5–255 karakter.";
            return;
        }

        const payload = {
            booking_id: booking.booking_id,
            action,
            note: trimmedNote
        };

        if (action === "confirm_received") {

            if (
                !/^[1-9][0-9]{0,9}$/.test(amount.value) ||
                !receivedAt.value
            ) {
                errorMessage.textContent =
                    "Lengkapi nominal dan waktu penerimaan dana.";
                return;
            }

            payload.amount = amount.value;
            payload.received_at = receivedAt.value;
        }

        const prompts = {
            confirm_received:
                "Pastikan nominal dana sudah diperiksa melalui riwayat transaksi.",

            not_required:
                "Pastikan tidak ada pembayaran yang perlu dikembalikan.",

            reopen:
                "Buka kembali pemeriksaan pembayaran?",

            mark_refunded:
                `Konfirmasi dana ${rupiah(payment.refund_amount)} ` +
                "sudah benar-benar dikembalikan kepada customer?"
        };

        const confirmed = await Popup.confirm(
            prompts[action],
            {
                title: "Confirm Refund Action",
                confirmText: "Confirm",
                cancelText: "Cancel"
            }
        );

        if (
            !confirmed ||
            submitting ||
            !panel.isConnected ||
            !modal.hasAttribute("data-open")
        ) {
            return;
        }

        if (action === "mark_refunded") {
            payload.refund_confirmed = true;
        }

        submitting = true;
        errorMessage.textContent = "";

        panel.querySelectorAll("button, input, textarea")
            .forEach(element => {
                element.disabled = true;
            });

        try {
            await postAdmin(
                "bookings/refund.php",
                payload
            );

            if (panel.isConnected) {
                closeModal();
            }

            await onChanged();

        } catch (error) {
            errorMessage.textContent = error.message;

        } finally {
            submitting = false;

            panel.querySelectorAll("button, input, textarea")
                .forEach(element => {
                    element.disabled = false;
                });
        }
    }

    function addButton(label, action, secondary = false) {
        const button = document.createElement("button");

          button.type = "button";

          button.className = secondary
              ? "btn border border-slate-300 bg-white px-4 py-2 text-sm"
              : "btn btn-indigo px-4 py-2 text-sm";

          button.textContent = label;

          button.addEventListener(
              "click",
              () => submit(action)
          );

          buttons.appendChild(button);
      }

      if (refundStatus === "UnderReview") {

          addButton(
              "No Payment Received",
              "not_required",
              true
          );

          addButton(
              "Confirm Payment Received",
              "confirm_received"
          );

      } else if (refundStatus === "Pending") {

          addButton(
              "Mark as Refunded",
              "mark_refunded"
          );

      } else if (refundStatus === "NotRequired") {

          addButton(
              "Reopen Review",
              "reopen"
          );
      }

      panel.append(errorMessage, buttons);
  }

  function renderRejectAction(booking) {
    const rejectBox = document.getElementById("rejectBox");
    const rejectReason = document.getElementById("rejectReason");
    const rejectError = document.getElementById("rejectError");
    const confirmReject = document.getElementById("confirmReject");

    if (!rejectBox || !rejectReason || !rejectError || !confirmReject) {
      return;
    }

    rejectBox.hidden = true;
    rejectReason.value = "";
    rejectError.textContent = "";

    confirmReject.disabled = false;
    confirmReject.textContent = "Confirm Reject";
    confirmReject.onclick = null;

    if (!booking.verification?.can_reject) return;

    const rejectButton = document.createElement("button");

    rejectButton.type = "button";
    rejectButton.className = "btn bg-red-600 px-4 py-2 text-sm font-semibold text-white";
    rejectButton.textContent = "Reject";

    rejectButton.addEventListener("click", () => {
      rejectBox.hidden = false;
      rejectReason.focus();
    });

    confirmReject.onclick = async function rejectHandler() {
      const reason = rejectReason.value.trim();

      if (reason.length < 5 || reason.length > 200) {
        rejectError.textContent = "Alasan penolakan harus 5 sampai 200 karakter";
        return;
      }

      const confirmed = await Popup.confirm(
        `Tolak booking ${booking.booking_code}?\n\n` +
        `Alasan ${reason}\n\n` +
        "Tindakan ini akan membatalkan rental",
        {
          title: "Reject Booking?",
          confirmText: "Reject Booking",
          cancelText: "Cancel",
          danger: true
        }
      );

      if (!confirmed || confirmReject.disabled || !modal.hasAttribute("data-open") 
        || confirmReject.onclick !== rejectHandler || rejectReason.value.trim() !== reason) {
        return;
      }

      confirmReject.disabled = true;
      confirmReject.textContent = "Rejecting...";
      rejectError.textContent = "";

      try {
        await postAdmin("bookings/reject.php", {
          booking_id: booking.booking_id,
          reason
        });

        closeModal();
        await onChanged();

      } catch (error) {
        rejectError.textContent = error.message;
        confirmReject.disabled = false;
        confirmReject.textContent = "Confirm Reject";
      }
    };

    modalActions.appendChild(rejectButton);
  }


  function renderVerificationAction(booking, paymentDocument) {
      if (!booking.verification?.can_verify) return;

      const panel = document.createElement("div");

      panel.className =
          "mt-4 w-full rounded-lg border border-slate-200 p-3";

      const heading = document.createElement("h3");

      heading.className = "mb-3 font-semibold";
      heading.textContent = "Payment Verification";

      const identity = document.createElement("p");

      identity.className =
          "mb-3 rounded-md bg-green-50 px-3 py-2 " +
          "text-sm font-medium text-green-700";

      identity.textContent = "Identity Verified";

      const paymentLabel = document.createElement("label");

      paymentLabel.className =
          "mb-3 flex cursor-pointer items-start gap-2 text-sm";

      const paymentCheckbox = document.createElement("input");

      paymentCheckbox.type = "checkbox";
      paymentCheckbox.className = "mt-1";
      paymentCheckbox.disabled = true;

      const paymentText = document.createElement("span");

      paymentText.textContent =
          booking.payment.method === "QRIS"
              ? "Saya sudah memastikan pembayaran QRIS telah diterima dan nominalnya sesuai."
              : "Saya sudah menerima dan memeriksa pembayaran Cash.";

      paymentLabel.append(
          paymentCheckbox,
          paymentText
      );

      const status = document.createElement("p");

      status.className = "mb-3 text-xs text-slate-500";

      status.textContent =
          "Menunggu bukti pembayaran...";

      const button = document.createElement("button");

      button.type = "button";

      button.className =
          "btn btn-indigo px-4 py-2 text-sm font-semibold";

      button.textContent = "Verify Payment";
      button.disabled = true;

      let paymentReady = false;
      let submitting = false;

      function updateButton() {
          paymentCheckbox.disabled =
              !paymentReady || submitting;

          button.disabled =
              !paymentReady ||
              submitting ||
              !paymentCheckbox.checked;
      }

      paymentCheckbox.addEventListener(
          "change",
          updateButton
      );

      paymentDocument.ready
          .then(ready => {
              paymentReady = Boolean(ready);

              status.textContent = paymentReady
                  ? "Pastikan pembayaran telah diterima sebelum mengonfirmasi."
                  : "Bukti pembayaran tidak tersedia.";

              updateButton();
          })
          .catch(() => {
              paymentReady = false;

              status.textContent =
                  "Gagal memuat bukti pembayaran.";

              updateButton();
          });

      button.addEventListener("click", async () => {
          if (
              !paymentReady ||
              !paymentCheckbox.checked ||
              submitting
          ) {
              return;
          }

          const confirmed = await Popup.confirm(
              `Setujui pembayaran booking ${booking.booking_code}?`,
              {
                  title: "Verify Payment?",
                  confirmText: "Verify Payment",
                  cancelText: "Cancel"
              }
          );

          if (
              !confirmed ||
              !paymentReady ||
              !paymentCheckbox.checked ||
              submitting ||
              !button.isConnected ||
              !modal.hasAttribute("data-open")
          ) {
              return;
          }

          submitting = true;

          button.textContent = "Verifying...";

          updateButton();

          try {
              await postAdmin(
                  "bookings/verify.php",
                  {
                      booking_id: booking.booking_id,
                      payment_confirmed: true
                  }
              );

              closeModal();

              await onChanged();

          } catch (error) {
              status.textContent = error.message;

              submitting = false;

              button.textContent = "Verify Payment";

              updateButton();
          }
      });

      panel.append(
          heading,
          identity,
          paymentLabel,
          status,
          button
      );

      modalActions.appendChild(panel);
  }

  function closeModal() {
    destroyDeliveryMap();

    const rejectBox = document.getElementById("rejectBox");

    if (rejectBox) {
      rejectBox.hidden = true;
    }

    modal?.removeAttribute("data-open");
    modal?.setAttribute("aria-hidden", "true");
  }

  document.addEventListener("keydown", event => {
    if (
      event.key === "Escape" &&
      modal?.hasAttribute("data-open")
    ) {
      closeModal();
    }
  });

  modal?.querySelector("[data-close]")?.addEventListener("click", closeModal);

  modal?.addEventListener("click", event => {
    if (event.target === modal) {
        closeModal();
    }
  });

  return {
    open: openBooking,
    close: closeModal,
    setOnChanged
  };
})();
