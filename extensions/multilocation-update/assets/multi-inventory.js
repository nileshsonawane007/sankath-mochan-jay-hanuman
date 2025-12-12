const APP_BASE_URL = "https://served-arthritis-household-emperor.trycloudflare.com";

// Cache
let cachedSettings = null;
let cachedInventoryData = null;
let currentProductId = null;

async function loadStockSettings(forceRefresh = false) {
  const shopDomain = Shopify.shop;
  const container = await waitForElement("store-availability", 5000);
  if (!container) return;

  try {
    const productId = getCurrentProductId();
    if (!productId) {
      container.innerHTML = '<div class="error-state">Unable to load store availability</div>';
      return;
    }

    const needFresh =
      !cachedSettings ||
      !cachedInventoryData ||
      currentProductId !== productId ||
      forceRefresh;

    if (needFresh) {
      container.innerHTML = '<div class="loading-state">Loading store availability...</div>';

      const inventoryUrl = `${APP_BASE_URL}/api/product-inventory?productId=${productId}&shop=${shopDomain}`;

      const [settingsResponse, inventoryResponse] = await Promise.all([
        fetch(`${APP_BASE_URL}/api/multi-inventory-setting?shop=${shopDomain}`),
        fetch(inventoryUrl)
      ]);

      if (!settingsResponse.ok || !inventoryResponse.ok) {
        container.innerHTML = '<div class="error-state">Failed to load data</div>';
        return;
      }

      const settingsResult = await settingsResponse.json();
      const inventoryResult = await inventoryResponse.json();

      if (!settingsResult.success || !inventoryResult.success) {
        container.innerHTML = '<div class="error-state">Unable to load store availability</div>';
        return;
      }

      cachedSettings = settingsResult.data;
      cachedInventoryData = inventoryResult.data;
      currentProductId = productId;
      // Save fulfillment_settings for rendering
      cachedSettings._fulfillmentSettings = settingsResult.fulfillment_settings;
    }

    const selectedVariantId = getCurrentVariantId();
    const filteredInventoryData = filterInventoryByVariant(
      cachedInventoryData,
      selectedVariantId
    );

    renderStoreAvailability(cachedSettings, filteredInventoryData, cachedSettings._fulfillmentSettings);

  } catch (error) {
    container.innerHTML = '<div class="error-state">Error loading store availability</div>';
  }
}

// Filter inventory for selected variant
function filterInventoryByVariant(inventoryData, selectedVariantId) {
  if (!selectedVariantId) return inventoryData;

  const filteredInventory = inventoryData.inventory
    .map(location => {
      const matched = Object.fromEntries(
        Object.entries(location.variants).filter(
          ([variantId]) => variantId === selectedVariantId
        )
      );

      return matched && Object.keys(matched).length
        ? { ...location, variants: matched }
        : null;
    })
    .filter(Boolean);

  return { ...inventoryData, inventory: filteredInventory };
}

// Wait for element
function waitForElement(id, timeout = 5000) {
  return new Promise(resolve => {
    const el = document.getElementById(id);
    if (el) return resolve(el);

    const observer = new MutationObserver(() => {
      const el2 = document.getElementById(id);
      if (el2) {
        observer.disconnect();
        resolve(el2);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeout);
  });
}

function getCurrentProductId() {
  // meta object
  if (window.meta?.product?.id)
    return `gid://shopify/Product/${window.meta.product.id}`;

  // ShopifyAnalytics
  if (window.ShopifyAnalytics?.meta?.product?.id)
    return `gid://shopify/Product/${window.ShopifyAnalytics.meta.product.id}`;

  // Try JSON scripts
  for (const script of document.querySelectorAll('script[type="application/json"]')) {
    try {
      const data = JSON.parse(script.textContent);
      if (data?.id) return `gid://shopify/Product/${data.id}`;
      if (data?.product?.id) return `gid://shopify/Product/${data.product.id}`;
    } catch { }
  }

  // Variant form
  const form = document.querySelector('form[action*="/cart/add"]');
  const input = form?.querySelector('input[name="product-id"]') ||
    form?.querySelector('input[name="id"]');
  if (input?.value)
    return `gid://shopify/Product/${input.dataset.productId || input.value}`;

  return null;
}

function renderStoreAvailability(settings, inventoryData, fulfillmentSettings) {
  const container = document.getElementById("store-availability");
  if (!container) return;

  let html = `
    <div class="store-availability-container">
      ${settings.showHeader ? `<h3 class="store-availability-title">${settings.headerTitle || "Store Availability"}</h3>` : ""}
  `;

  // Filter locations if hideSoldOutLocations or hiddenLocations is set
  const locationsToRender = settings.locations.filter(loc => {
    // Hide sold out locations if enabled
    if (settings.hideSoldOutLocations) {
      const inv = inventoryData.inventory.find(
        i => i.locationName === loc.name || i.locationId?.includes?.(loc.id)
      );
      let total = 0;
      if (inv?.variants) {
        Object.values(inv.variants).forEach(v => {
          total += v.quantity || 0;
        });
      }
      if (total === 0) return false;
    }
    // Hide manually hidden locations
    if (Array.isArray(settings.hiddenLocations) && settings.hiddenLocations.includes(loc.name)) {
      return false;
    }
    return true;
  });

  locationsToRender.forEach(loc => {
    const inv = inventoryData.inventory.find(
      i => i.locationName === loc.name || i.locationId.includes(loc.id)
    );

    let total = 0;
    let variants = [];

    if (inv?.variants) {
      Object.values(inv.variants).forEach(v => {
        total += v.quantity || 0;
        variants.push({ title: v.variantTitle, quantity: v.quantity || 0 });
      });
    }

    const threshold = parseInt(settings.lowThreshold) || 5;

    const statusKey =
      total === 0 ? "outStock" :
        total <= threshold ? "lowStock" : "inStock";

    const color = settings.colors[statusKey];
    const label = settings.statusLabels[statusKey];

    html += `
      <div class="location-item">
        <div class="location-header">
          <div class="location-info">
            ${fulfillmentSettings?.enabled ? `<input type="radio" name="location-select" value="${(inv?.locationId || loc.id || loc.name)?.split('/').pop()}" class="mulit-location-radio" ${(inv?.locationId || loc.id) ? '' : 'disabled'} />` : ""}
            <div class="location-name">${settings.showLocationIcon ? `<svg version="1.1" id="Icons" width="20" height="20" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 32 32" xml:space="preserve" width="64px" height="64px" fill="#000000"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <style type="text/css"> .st0{fill:none;stroke:#000000;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:10;} </style> <path class="st0" d="M25,13c0,8-9,15-9,15s-9-7-9-15c0-5,4-9,9-9S25,8,25,13z"></path> <circle class="st0" cx="16" cy="13" r="3"></circle> </g></svg>` : ''} ${loc.name}</div>

            ${settings.showLocationAddress
        ? `<div class="location-address">
                    <span>${inv?.address || loc.address || ""}</span>
                  </div>`
        : ""
      }

            ${settings.showPhoneNumber && loc.phone
        ? `<div class="location-phone">${settings.showPhoneIcon ?`<svg viewBox=\"0 0 24 24\" width=\"15\" height=\"15\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><g id=\"SVGRepo_bgCarrier\" stroke-width=\"0\"></g><g id=\"SVGRepo_tracerCarrier\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></g><g id=\"SVGRepo_iconCarrier\"> <path d=\"M14.05 6C15.0268 6.19057 15.9244 6.66826 16.6281 7.37194C17.3318 8.07561 17.8095 8.97326 18 9.95M14.05 2C16.0793 2.22544 17.9716 3.13417 19.4163 4.57701C20.8609 6.01984 21.7721 7.91101 22 9.94M18.5 21C9.93959 21 3 14.0604 3 5.5C3 5.11378 3.01413 4.73086 3.04189 4.35173C3.07375 3.91662 3.08968 3.69907 3.2037 3.50103C3.29814 3.33701 3.4655 3.18146 3.63598 3.09925C3.84181 3 4.08188 3 4.56201 3H7.37932C7.78308 3 7.98496 3 8.15802 3.06645C8.31089 3.12515 8.44701 3.22049 8.55442 3.3441C8.67601 3.48403 8.745 3.67376 8.88299 4.05321L10.0491 7.26005C10.2096 7.70153 10.2899 7.92227 10.2763 8.1317C10.2643 8.31637 10.2012 8.49408 10.0942 8.64506C9.97286 8.81628 9.77145 8.93713 9.36863 9.17882L8 10C9.2019 12.6489 11.3501 14.7999 14 16L14.8212 14.6314C15.0629 14.2285 15.1837 14.0271 15.3549 13.9058C15.5059 13.7988 15.6836 13.7357 15.8683 13.7237C16.0777 13.7101 16.2985 13.7904 16.74 13.9509L19.9468 15.117C20.3262 15.255 20.516 15.324 20.6559 15.4456C20.7795 15.553 20.8749 15.6891 20.9335 15.842C21 16.015 21 16.2169 21 16.6207V19.438C21 19.9181 21 20.1582 20.9007 20.364C20.8185 20.5345 20.663 20.7019 20.499 20.7963C20.3009 20.9103 20.0834 20.9262 19.6483 20.9581C19.2691 20.9859 18.8862 21 18.5 21Z\" stroke=\"#000000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path> </g></svg>` : ''} <span>${loc.phone}</span></div>`
        : ""
      }
          </div>

          <div class="location-status">
            ${settings.displayStock
        ? `<div class="status-badge" style="color:${color.text}; background:${settings.showBgColor ? color.bg : "transparent"};">${label}</div>`
        : ""
      }

            ${settings.showInventory
        ? `<div class="inventory-count">
                    <div>${total} ${settings.inventoryLabel}</div>
                    ${variants.length > 1
          ? `<div class="variant-breakdown">
                            ${variants
            .map(v => `<div>${v.title}: ${v.quantity}</div>`)
            .join("")}
                           </div>`
          : ""
        }
                  </div>`
        : ""
      }
          </div>
        </div>
      </div>
    `;
  });

  if (settings.showFooter && settings.footerText) {
    html += `<div class="shipping-info">${settings.footerText}</div>`;
  }

  html += "</div>";

  container.innerHTML = html;
}

function getCurrentVariantId() {
  const el =
    document.querySelector('select[name="id"]') ||
    document.querySelector('input[name="id"]:checked') ||
    document.querySelector('input[name="id"][type="hidden"]');

  return el?.value ? `gid://shopify/ProductVariant/${el.value}` : null;
}

function setupVariantChangeListeners() {
  document.addEventListener("change", e => {
    if (
      e.target.name === "id" ||
      e.target.matches(".variant-input, .single-option-selector, [data-variant-input]") ||
      e.target.hasAttribute("data-variant-id") // NEW: listen for custom variant radio buttons
    ) {
      setTimeout(() => loadStockSettings(false), 100);
    }
  });
}

// Store selected location and variant globally
let selectedLocationId = null;
let selectedVariantIdForNote = null;

function setupLocationRadioListeners() {
  document.addEventListener('change', function (e) {
    if (e.target && e.target.matches('input[name="location-select"]')) {
      selectedLocationId = e.target.value;
      // Get current variant id (raw, not gid)
      const variantInput = document.querySelector('select[name="id"], input[name="id"]');
      // If the variantInput is a select, get the selected option value
      if (variantInput && variantInput.tagName === 'SELECT') {
        selectedVariantIdForNote = variantInput.value;
      } else if (variantInput && variantInput.type === 'hidden') {
        selectedVariantIdForNote = variantInput.value;
      } else if (variantInput && variantInput.type === 'radio') {
        const checkedRadio = document.querySelector('input[name="id"]:checked');
        selectedVariantIdForNote = checkedRadio ? checkedRadio.value : null;
      } else {
        selectedVariantIdForNote = variantInput ? variantInput.value : null;
      }
    }
  });
}

function attachLocationNoteToCart() {
  const addToCartButtons = document.querySelectorAll('.product-form__submit[name="add"]');
  addToCartButtons.forEach(button => {
    button.addEventListener('click', async function (event) {
      if (selectedLocationId && selectedVariantIdForNote) {
        event.preventDefault();
        const cartResponse = await fetch('/cart.js');
        const cartData = await cartResponse.json();
        const noteAttributes = cartData.attributes || {};
        let locationNotes = noteAttributes['mulitis_location_notes'] || '';
        if (cartData.items.length === 0) {
          locationNotes = '';
        }
        if (!locationNotes) {
          locationNotes = `${selectedVariantIdForNote}:${selectedLocationId}`;
        } else {
          locationNotes = `${locationNotes}, ${selectedVariantIdForNote}:${selectedLocationId}`;
        }
        noteAttributes['mulitis_location_notes'] = locationNotes;
        await fetch('/cart/update.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ attributes: noteAttributes }),
        });
        // Now trigger the actual add-to-cart action
        button.removeEventListener('click', arguments.callee);
        button.click();
      }
    });
  });
}

// Init
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    loadStockSettings();
    setupVariantChangeListeners();
    setupLocationRadioListeners();
    attachLocationNoteToCart();
  });
} else {
  loadStockSettings();
  setupVariantChangeListeners();
  setupLocationRadioListeners();
  attachLocationNoteToCart();
}
