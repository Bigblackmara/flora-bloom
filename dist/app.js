/* ==========================================================================
   FLORA BLOOM — app.js
   Reads brand/settings from data/settings.json and the product catalog from
   data/catalog.json. Renders dynamic category pills, product cards, quick
   view, the order bag and WhatsApp ordering. No dependencies beyond the
   locally hosted GSAP + ScrollTrigger used for restrained reveals.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var scrollTriggersReady = false;
  var motionReady = false;
  var heroTimeline = null;
  var dataLoading = false;

  var STORAGE_KEY = 'floraBloom.bag.v1';
  var PRICE_ON_REQUEST = 'Price on WhatsApp';
  var DEFAULT_CANDLE_CARE = 'Trim the wick to 5 mm before each light and keep the candle away from draughts.';
  var DEFAULT_SOAP_CARE = 'Keep on a well-draining soap dish between uses and let it air-dry to help your bar last longer.';
  var DEFAULT_SACHET_CARE = 'Hang or place in a wardrobe, drawer, or closet away from direct heat and sunlight.';

  // Categories that stay visible in the catalog pills even before their first
  // product is added in Pages CMS. Once a product uses the category label,
  // its real cards replace the Coming Soon panel automatically.
  var PERSISTENT_CATEGORIES = [
    {
      label: 'Handmade Soaps',
      comingSoonTitle: 'Handmade Soaps \u2014 Coming Soon',
      comingSoonNote: 'Small-batch handmade soaps are curing now \u2014 message us to hear first when they launch.',
      enquiryMessage: "I'd like to enquire about your handmade soaps."
    }
  ];

  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }
  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }
  function escapeHTML(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(String(value));
    return String(value).replace(/["\\]/g, '\\$&');
  }
  function toText(value) {
    return value == null ? '' : String(value).trim();
  }
  function iconHTML(id) {
    return '<svg class="icon" aria-hidden="true" focusable="false"><use href="#' + id + '"/></svg>';
  }
  function clampQty(qty) {
    return Math.max(1, Math.min(99, Math.floor(Number(qty) || 1)));
  }

  /* ------------------------------------------------------------------------
     Settings — fallback + normalisation + binding
     ------------------------------------------------------------------------ */
  function defaultBulkMessage(brand) {
    return [
      'Hi ' + brand + ", I'd like to inquire about bulk orders / custom gifting.",
      '',
      'Occasion:',
      'Quantity:',
      'Delivery city:',
      '',
      'Please share your options and pricing.'
    ].join('\n');
  }

  var FALLBACK_SETTINGS = {
    brandName: 'Flora Bloom',
    tagline: 'Small-batch soy candles and gift hampers, hand-poured in Morbi.',
    whatsappNumber: '917357321928',
    instagramHandle: '@flora._.candle_3',
    city: 'Morbi, Gujarat',
    announcementBar: {
      enabled: true,
      text: 'Hand-poured in small batches · Order on WhatsApp · Made in Morbi, Gujarat'
    },
    heroTitle: 'A slower evening\nstarts with a *match.*',
    heroSubtitle: 'Hand-poured soy candles and gift hampers, made in small batches in Morbi.',
    bulkOrderMessage: defaultBulkMessage('Flora Bloom'),
    candleCareDefault: DEFAULT_CANDLE_CARE,
    soapCareDefault: DEFAULT_SOAP_CARE,
    sachetCareDefault: DEFAULT_SACHET_CARE
  };

  var activeSettings = null;

  function normalizeSettings(raw) {
    var src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var brandName = toText(src.brandName) || FALLBACK_SETTINGS.brandName;
    var waDigits = String(src.whatsappNumber == null ? '' : src.whatsappNumber).replace(/\D/g, '');
    if (waDigits.length === 10) waDigits = '91' + waDigits;
    if (waDigits.length < 11 || waDigits.length > 15) waDigits = FALLBACK_SETTINGS.whatsappNumber;
    var handle = toText(src.instagramHandle);
    if (handle) handle = '@' + handle.replace(/^@+/, '');
    var bar = src.announcementBar && typeof src.announcementBar === 'object' ? src.announcementBar : {};
    var heroTitle = toText(src.heroTitle) || FALLBACK_SETTINGS.heroTitle;
    var heroSubtitle = toText(src.heroSubtitle) || FALLBACK_SETTINGS.heroSubtitle;
    var bulk = src.bulkOrderMessage == null ? '' : String(src.bulkOrderMessage).replace(/\r\n/g, '\n').trim();
    if (!bulk) bulk = defaultBulkMessage(brandName);
    var careText = function (value, fallback) {
      var text = value == null ? '' : String(value).replace(/\r\n/g, '\n').trim();
      return text || fallback;
    };
    return {
      brandName: brandName,
      tagline: toText(src.tagline) || FALLBACK_SETTINGS.tagline,
      whatsappNumber: waDigits,
      instagramHandle: handle,
      city: toText(src.city) || FALLBACK_SETTINGS.city,
      announcementBar: {
        enabled: bar.enabled === true,
        text: toText(bar.text)
      },
      heroTitle: heroTitle,
      heroSubtitle: heroSubtitle,
      bulkOrderMessage: bulk,
      candleCareDefault: careText(src.candleCareDefault, FALLBACK_SETTINGS.candleCareDefault),
      soapCareDefault: careText(src.soapCareDefault, FALLBACK_SETTINGS.soapCareDefault),
      sachetCareDefault: careText(src.sachetCareDefault, FALLBACK_SETTINGS.sachetCareDefault)
    };
  }

  function formatWhatsAppDisplay(digits) {
    if (/^91\d{10}$/.test(digits)) return '+91 ' + digits.slice(2, 7) + ' ' + digits.slice(7);
    if (/^\d{10}$/.test(digits)) return '+91 ' + digits.slice(0, 5) + ' ' + digits.slice(5);
    return '+' + digits;
  }

  function whatsappLink(message) {
    return 'https://wa.me/' + activeSettings.whatsappNumber + '?text=' + encodeURIComponent(message);
  }
  function generalMessage() {
    return 'Hi ' + activeSettings.brandName + ", I'd like to know more about your candles and gift sets.";
  }
  function singleOrderMessage(product, qty) {
    var count = clampQty(qty);
    var brand = activeSettings.brandName;
    if (product.price == null) {
      return 'Hi ' + brand + ", I'd like to order: " + product.name + (count > 1 ? ' \u00D7 ' + count : '') + '. Please share the price and availability.';
    }
    var price = formatINR(product.price);
    if (count === 1) return 'Hi ' + brand + ", I'd like to order: " + product.name + ' (' + price + ')';
    return 'Hi ' + brand + ", I'd like to order: " + product.name + ' (' + price + ') \u00D7 ' + count + ' = ' + formatINR(product.price * count);
  }
  function restockMessage(product) {
    return 'Hi ' + activeSettings.brandName + ', could you let me know when ' + product.name + ' is back in stock?';
  }

  function heroTitleHTML(rawTitle) {
    var lines = String(rawTitle || '').split(/\r?\n/).map(function (line) {
      return line.trim();
    }).filter(function (line) {
      return line.length > 0;
    });
    if (!lines.length) return '';
    return lines.map(function (line) {
      var safe = escapeHTML(line).replace(/\*([^*]+)\*/g, '<em>$1</em>');
      return '<span class="hero-line"><span>' + safe + '</span></span>';
    }).join('');
  }

  function applyHero() {
    var changed = false;
    var eyebrow = $('[data-hero-eyebrow]');
    if (eyebrow) eyebrow.textContent = 'Hand-poured in ' + activeSettings.city;

    var subtitle = $('[data-hero-subtitle]');
    if (subtitle) subtitle.textContent = activeSettings.heroSubtitle;

    var titleEl = $('#hero-title');
    if (titleEl) {
      var markup = heroTitleHTML(activeSettings.heroTitle);
      if (markup && titleEl.getAttribute('data-hero-markup') !== markup) {
        titleEl.innerHTML = markup;
        titleEl.setAttribute('data-hero-markup', markup);
        changed = true;
      }
    }
    return changed;
  }

  function bindBrand() {
    var s = activeSettings;
    var values = {
      brandName: s.brandName,
      tagline: s.tagline,
      city: s.city,
      instagramHandle: s.instagramHandle,
      whatsappDisplay: formatWhatsAppDisplay(s.whatsappNumber)
    };
    $$('[data-brand]').forEach(function (el) {
      var key = el.getAttribute('data-brand');
      if (key && Object.prototype.hasOwnProperty.call(values, key) && values[key]) {
        el.textContent = values[key];
      }
    });

    $$('[data-brand-link="instagram"]').forEach(function (link) {
      if (s.instagramHandle) {
        link.hidden = false;
        link.href = 'https://www.instagram.com/' + s.instagramHandle.replace(/^@+/, '') + '/';
      } else {
        link.hidden = true;
      }
    });

    $$('[data-wa-general]').forEach(function (link) { link.href = whatsappLink(generalMessage()); });
    $$('[data-wa-bulk]').forEach(function (link) { link.href = whatsappLink(s.bulkOrderMessage); });

    var bar = $('#announcement-bar');
    var barText = $('[data-announcement-text]');
    var showBar = !!(bar && s.announcementBar.enabled && s.announcementBar.text);
    if (bar) bar.hidden = !showBar;
    if (barText) barText.textContent = showBar ? s.announcementBar.text : '';

    var year = $('#year');
    if (year) year.textContent = String(new Date().getFullYear());
  }

  function applySettings(raw) {
    activeSettings = normalizeSettings(raw);
    bindBrand();
    var titleChanged = applyHero();
    if (titleChanged && motionReady) replayHeroIntro();
  }

  /* ------------------------------------------------------------------------
     Formatting
     ------------------------------------------------------------------------ */
  function formatINR(amount) {
    if (typeof amount !== 'number' || !isFinite(amount)) return '';
    var fractionDigits = Math.abs(amount - Math.round(amount)) > 0.004 ? 2 : 0;
    return '\u20B9' + amount.toLocaleString('en-IN', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits
    });
  }
  function parsePrice(value) {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
    var n = typeof value === 'number' ? value : Number(String(value).replace(/[,\s\u20B9]/g, ''));
    return isFinite(n) && n > 0 ? n : null;
  }
  function priceText(product) {
    return product.price != null ? formatINR(product.price) : PRICE_ON_REQUEST;
  }
  function productAlt(product) {
    return product.name + ' by ' + activeSettings.brandName + ', ' + (product.category || 'candle').toLowerCase();
  }
  function normalizeImage(raw) {
    var value = toText(raw);
    if (!value) return 'assets/logo/logo.png';
    if (/^https?:\/\//i.test(value) || /^data:/i.test(value)) return value;
    return value.replace(/^\/+/, '');
  }
  function slugify(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/&/g, ' ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  /* ------------------------------------------------------------------------
     Data normalisation
     ------------------------------------------------------------------------ */
  var products = [];
  var productById = new Map();
  var categories = [{ id: 'all', label: 'All' }];
  var persistentCategoryInfo = Object.create(null);

  function normalizeProduct(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var id = toText(raw.id);
    var name = toText(raw.name);
    if (!id || !name) return null;
    var badge = toText(raw.badge);
    if (badge.toLowerCase() === 'none') badge = '';
    var inStock = !(raw.inStock === false || raw.inStock === 'false' || raw.inStock === 0 || raw.inStock === '0');
    return {
      id: id,
      name: name,
      category: toText(raw.category),
      categoryId: '',
      price: parsePrice(raw.priceINR),
      scentNotes: toText(raw.scentNotes),
      sizeOrBurnTime: toText(raw.sizeOrBurnTime),
      description: toText(raw.description),
      badge: badge,
      inStock: inStock,
      image: normalizeImage(raw.image),
      care: toText(raw.careInstructions) || toText(raw.care)
    };
  }

  function buildCatalog(rawList) {
    var list = Array.isArray(rawList) ? rawList : (rawList && Array.isArray(rawList.products) ? rawList.products : []);
    products = [];
    productById = new Map();
    list.forEach(function (raw) {
      var product = normalizeProduct(raw);
      if (!product || productById.has(product.id)) return;
      products.push(product);
      productById.set(product.id, product);
    });

    categories = [{ id: 'all', label: 'All' }];
    persistentCategoryInfo = Object.create(null);
    var categorySlugs = Object.create(null);
    var usedIds = Object.create(null);
    usedIds.all = true;

    // Reserve persistent categories first so matching products reuse the same
    // slug, then append them last so they sit after the live categories.
    var persistent = [];
    PERSISTENT_CATEGORIES.forEach(function (entry) {
      var label = toText(entry && entry.label);
      if (!label) return;
      var base = slugify(label) || 'more';
      var id = base;
      var n = 2;
      while (usedIds[id]) {
        id = base + '-' + n;
        n += 1;
      }
      usedIds[id] = true;
      categorySlugs[label] = id;
      persistent.push({
        id: id,
        label: label,
        comingSoonTitle: toText(entry.comingSoonTitle) || (label + ' \u2014 Coming Soon'),
        comingSoonNote: toText(entry.comingSoonNote) || 'New pieces are being prepared in small batches. Message us to hear first when they arrive.',
        enquiryMessage: toText(entry.enquiryMessage) || ("I'd like to enquire about " + label.toLowerCase() + '.')
      });
    });

    products.forEach(function (product) {
      if (!product.category) {
        product.categoryId = '';
        return;
      }
      if (categorySlugs[product.category]) {
        product.categoryId = categorySlugs[product.category];
        return;
      }
      var base = slugify(product.category) || 'more';
      var id = base;
      var n = 2;
      while (usedIds[id]) {
        id = base + '-' + n;
        n += 1;
      }
      usedIds[id] = true;
      categorySlugs[product.category] = id;
      categories.push({ id: id, label: product.category });
      product.categoryId = id;
    });

    persistent.forEach(function (entry) {
      categories.push({ id: entry.id, label: entry.label });
      persistentCategoryInfo[entry.id] = entry;
    });

    activeFilter = 'all';
  }

  function categoryLabel(id) {
    var match = categories.find(function (cat) { return cat.id === id; });
    return match ? match.label : id;
  }

  /* ------------------------------------------------------------------------
     Screen-reader announcements
     ------------------------------------------------------------------------ */
  var announceTimer = 0;
  function announce(message) {
    var live = $('#sr-announcer');
    if (!live) return;
    live.textContent = '';
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(function () { live.textContent = message; }, 40);
  }

  /* ------------------------------------------------------------------------
     Logos — adapt the slot when a horizontal logo is dropped in
     ------------------------------------------------------------------------ */
  function initLogos() {
    $$('.logo-slot img').forEach(function (img) {
      var slot = img.closest('.logo-slot');
      if (!slot) return;
      function applyRatio() {
        if (!img.naturalWidth || !img.naturalHeight) return;
        var ratio = img.naturalWidth / img.naturalHeight;
        slot.classList.toggle('is-wide', ratio > 1.35);
      }
      if (img.complete) applyRatio();
      img.addEventListener('load', applyRatio);
    });
  }

  /* ------------------------------------------------------------------------
     Order bag state
     ------------------------------------------------------------------------ */
  var bag = [];

  function saveBag() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bag));
    } catch (error) { /* private mode or storage disabled — the bag still works for this visit */ }
  }

  function loadBag() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      var merged = new Map();
      parsed.forEach(function (item) {
        if (!item || item.id == null) return;
        var id = String(item.id);
        var product = productById.get(id);
        var qty = Math.floor(Number(item.qty));
        if (!product || product.inStock === false || !(qty >= 1)) return;
        merged.set(id, Math.min(99, (merged.get(id) || 0) + qty));
      });
      return Array.from(merged, function (pair) { return { id: pair[0], qty: pair[1] }; });
    } catch (error) {
      return [];
    }
  }

  function pruneBag() {
    var next = [];
    var changed = false;
    bag.forEach(function (entry) {
      var product = productById.get(entry.id);
      if (product && product.inStock !== false) next.push(entry);
      else changed = true;
    });
    if (changed) {
      bag = next;
      saveBag();
    }
    return changed;
  }

  function bagTotals() {
    var totals = { count: 0, pricedQty: 0, unpricedQty: 0, pricedSubtotal: 0 };
    bag.forEach(function (entry) {
      var product = productById.get(entry.id);
      if (!product || product.inStock === false) return;
      totals.count += entry.qty;
      if (product.price != null) {
        totals.pricedQty += entry.qty;
        totals.pricedSubtotal += product.price * entry.qty;
      } else {
        totals.unpricedQty += entry.qty;
      }
    });
    return totals;
  }

  function bagTotalText(totals) {
    if (!totals.unpricedQty) return formatINR(totals.pricedSubtotal);
    if (!totals.pricedQty) return PRICE_ON_REQUEST;
    return formatINR(totals.pricedSubtotal) + ' + ' + PRICE_ON_REQUEST;
  }

  function bagAriaSummary(totals) {
    if (!totals.count) return '';
    if (!totals.unpricedQty) return 'subtotal ' + formatINR(totals.pricedSubtotal);
    if (!totals.pricedQty) return 'total ' + PRICE_ON_REQUEST;
    return 'subtotal ' + formatINR(totals.pricedSubtotal) + ' plus ' + PRICE_ON_REQUEST + ' for ' + totals.unpricedQty + (totals.unpricedQty === 1 ? ' item' : ' items');
  }

  function bagSpokenSummary(totals) {
    return totals.count + (totals.count === 1 ? ' item' : ' items') + ', ' + bagAriaSummary(totals);
  }

  function bagMessage() {
    var totals = bagTotals();
    if (!totals.count) return '';
    var brand = activeSettings.brandName;
    var lines = bag.map(function (entry, index) {
      var product = productById.get(entry.id);
      if (!product || product.inStock === false) return null;
      var line = (index + 1) + '. ' + product.name + ' \u00D7 ' + entry.qty + ' - ';
      line += product.price != null ? formatINR(product.price * entry.qty) : PRICE_ON_REQUEST;
      return line;
    }).filter(function (line) { return line != null; });

    var totalLine;
    if (!totals.unpricedQty) {
      totalLine = 'Total: ' + formatINR(totals.pricedSubtotal);
    } else if (!totals.pricedQty) {
      totalLine = 'Total: ' + PRICE_ON_REQUEST;
    } else {
      totalLine = 'Total: ' + formatINR(totals.pricedSubtotal) + ' + ' + PRICE_ON_REQUEST + ' for ' + totals.unpricedQty + (totals.unpricedQty === 1 ? ' item' : ' items');
    }

    var parts = [
      'Hi ' + brand + ", I'd like to place an order:",
      '',
      lines.join('\n'),
      '',
      'Items: ' + totals.count,
      totalLine
    ];
    if (totals.unpricedQty > 0) parts.push('Please share prices for the items marked ' + PRICE_ON_REQUEST + '.');
    parts.push('', 'Please confirm availability and delivery.');
    return parts.join('\n');
  }

  /* ------------------------------------------------------------------------
     Catalog rendering
     ------------------------------------------------------------------------ */
  var activeFilter = 'all';

  function filterPillsHTML() {
    return categories.map(function (cat) {
      var pressed = cat.id === activeFilter ? 'true' : 'false';
      return '<button class="filter-pill" type="button" data-filter="' + escapeHTML(cat.id) + '" aria-pressed="' + pressed + '">' + escapeHTML(cat.label) + '</button>';
    }).join('');
  }

  function emptyCategoryHTML(filterId) {
    var label = categoryLabel(filterId);
    var info = persistentCategoryInfo[filterId] || {
      label: label,
      comingSoonTitle: label + ' \u2014 Coming Soon',
      comingSoonNote: 'New pieces are being prepared in small batches. Message us to hear first when they arrive.',
      enquiryMessage: "I'd like to enquire about " + label.toLowerCase() + '.'
    };
    var message = 'Hi ' + activeSettings.brandName + ', ' + info.enquiryMessage;
    return '' +
      '<div class="category-empty-panel">' +
        '<span class="category-empty-mark" aria-hidden="true">' + iconHTML('i-spark') + '</span>' +
        '<p class="category-empty-kicker">Small-batch launch</p>' +
        '<h3 class="category-empty-title">' + escapeHTML(info.comingSoonTitle) + '</h3>' +
        '<p class="category-empty-note">' + escapeHTML(info.comingSoonNote) + '</p>' +
        '<a class="btn btn-gold category-empty-cta" href="' + escapeHTML(whatsappLink(message)) + '" target="_blank" rel="noopener noreferrer">' +
          iconHTML('i-whatsapp') + '<span>Enquire on WhatsApp</span>' +
        '</a>' +
      '</div>';
  }

  function productCardHTML(product) {
    var id = escapeHTML(product.id);
    var name = escapeHTML(product.name);
    var soldOut = product.inStock === false;
    var idAttr = escapeHTML(product.id);
    var hasPrice = product.price != null;

    var badgeHTML = '';
    if (soldOut) badgeHTML = '<span class="product-badge product-badge--soldout">Sold Out</span>';
    else if (product.badge) badgeHTML = '<span class="product-badge">' + escapeHTML(product.badge) + '</span>';

    var actions = '';
    if (soldOut) {
      actions += '<button class="btn-add" type="button" disabled>Sold Out</button>';
      actions += '<a class="product-wa" href="' + escapeHTML(whatsappLink(restockMessage(product))) + '" target="_blank" rel="noopener noreferrer" aria-label="' +
        escapeHTML('Ask when ' + product.name + ' is back in stock on WhatsApp (opens in a new tab)') + '">' +
        iconHTML('i-whatsapp') + '<span>Ask When Back in Stock</span></a>';
    } else {
      actions += '<button class="btn-add" type="button" data-add="' + idAttr + '" aria-label="' + escapeHTML('Add ' + product.name + ' to bag') + '">Add to Bag</button>';
      actions += '<a class="product-wa" href="' + escapeHTML(whatsappLink(singleOrderMessage(product, 1))) + '" target="_blank" rel="noopener noreferrer" aria-label="' +
        escapeHTML('Order ' + product.name + ' on WhatsApp (opens in a new tab)') + '">' +
        iconHTML('i-whatsapp') + '<span>Order on WhatsApp</span></a>';
    }

    var info = '';
    if (product.category) info += '<p class="product-cat">' + escapeHTML(product.category) + '</p>';
    info += '<h3 class="product-name"><button class="product-name-btn" type="button" data-quickview="' + idAttr + '">' + name + '</button></h3>';
    if (product.scentNotes) info += '<p class="product-scent">' + escapeHTML(product.scentNotes) + '</p>';
    info += '<div class="product-meta"><span class="product-price' + (hasPrice ? '' : ' is-request') + '">' + escapeHTML(priceText(product)) + '</span></div>';
    info += '<div class="product-actions">' + actions + '</div>';

    return '' +
      '<article class="product-card' + (soldOut ? ' is-sold-out' : '') + '" data-id="' + idAttr + '" data-category="' + escapeHTML(product.categoryId || '') + '" data-name="' + escapeHTML(product.name.toLowerCase()) + '">' +
        '<div class="product-media">' +
          '<button class="product-media-btn" type="button" data-quickview="' + idAttr + '" aria-label="' + escapeHTML('Quick view: ' + product.name) + '">' +
            '<img src="' + escapeHTML(product.image) + '" alt="' + escapeHTML(productAlt(product)) + '" width="800" height="1000" loading="lazy" decoding="async">' +
            '<span class="quick-chip" aria-hidden="true">' + iconHTML('i-eye') + 'Quick view</span>' +
          '</button>' +
          badgeHTML +
        '</div>' +
        '<div class="product-info">' + info + '</div>' +
      '</article>';
  }

  function applyFilter(filterId, options) {
    options = options || {};
    var valid = categories.some(function (cat) { return cat.id === filterId; }) ? filterId : 'all';
    activeFilter = valid;

    $$('#filter-pills .filter-pill').forEach(function (button) {
      button.setAttribute('aria-pressed', button.dataset.filter === valid ? 'true' : 'false');
    });

    var cards = $$('#product-grid .product-card');
    var shown = 0;
    var canAnimate = !reduceMotion.matches && options.animate !== false;
    cards.forEach(function (card) {
      var matches = valid === 'all' || card.dataset.category === valid;
      card.hidden = !matches;
      if (!matches) return;
      shown += 1;
      if (canAnimate && typeof card.animate === 'function') {
        card.animate(
          [
            { opacity: 0, transform: 'translateY(12px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ],
          { duration: 300, delay: Math.min(shown * 35, 210), easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
        );
      }
    });

    var emptyState = valid !== 'all' && shown === 0;
    var grid = $('#product-grid');
    if (grid) grid.hidden = emptyState;
    var emptyEl = $('#category-empty');
    if (emptyEl) {
      if (emptyState) {
        emptyEl.innerHTML = emptyCategoryHTML(valid);
        emptyEl.hidden = false;
      } else {
        emptyEl.hidden = true;
        emptyEl.innerHTML = '';
      }
    }

    var countEl = $('#results-count');
    if (countEl) {
      countEl.textContent = valid === 'all'
        ? 'Showing all ' + shown + (shown === 1 ? ' piece' : ' pieces')
        : 'Showing ' + shown + ' in ' + categoryLabel(valid);
    }
    if (scrollTriggersReady && window.ScrollTrigger) {
      try { window.ScrollTrigger.refresh(); } catch (error) { /* non-fatal */ }
    }
    return shown;
  }

  /* ------------------------------------------------------------------------
     Bag UI
     ------------------------------------------------------------------------ */
  function bagItemHTML(entry) {
    var product = productById.get(entry.id);
    if (!product) return '';
    var id = escapeHTML(product.id);
    var name = escapeHTML(product.name);
    var hasPrice = product.price != null;
    var unit = hasPrice ? escapeHTML(formatINR(product.price) + ' each') : PRICE_ON_REQUEST;
    var lineTotal = hasPrice ? escapeHTML(formatINR(product.price * entry.qty)) : PRICE_ON_REQUEST;
    return '' +
      '<li class="bag-item" data-id="' + id + '">' +
        '<img class="bag-thumb" src="' + escapeHTML(product.image) + '" alt="' + name + '" width="68" height="85" loading="lazy" decoding="async">' +
        '<div class="bag-info">' +
          '<div class="bag-item-top">' +
            '<h3 class="bag-name">' + name + '</h3>' +
            '<button class="bag-remove" type="button" data-bag-action="remove" data-id="' + id + '" aria-label="Remove ' + name + ' from bag">' +
              iconHTML('i-trash') +
            '</button>' +
          '</div>' +
          '<p class="bag-unit">' + unit + '</p>' +
          '<div class="bag-item-bottom">' +
            '<div class="qty" role="group" aria-label="Quantity for ' + name + '">' +
              '<button type="button" data-bag-action="dec" data-id="' + id + '" aria-label="Decrease quantity of ' + name + '"' + (entry.qty <= 1 ? ' disabled' : '') + '>' +
                iconHTML('i-minus') +
              '</button>' +
              '<output aria-label="Quantity of ' + name + '">' + entry.qty + '</output>' +
              '<button type="button" data-bag-action="inc" data-id="' + id + '" aria-label="Increase quantity of ' + name + '"' + (entry.qty >= 99 ? ' disabled' : '') + '>' +
                iconHTML('i-plus') +
              '</button>' +
            '</div>' +
            '<p class="bag-line-total' + (hasPrice ? '' : ' is-request') + '">' + lineTotal + '</p>' +
          '</div>' +
        '</div>' +
      '</li>';
  }

  function updateBagUI() {
    pruneBag();
    var totals = bagTotals();
    var count = totals.count;

    $$('[data-bag-count]').forEach(function (el) { el.textContent = String(count); });

    var trigger = $('.bag-trigger');
    if (trigger) {
      trigger.classList.toggle('has-items', count > 0);
      trigger.setAttribute(
        'aria-label',
        count === 0
          ? 'Open order bag, empty'
          : 'Open order bag, ' + count + (count === 1 ? ' item' : ' items') + ', ' + bagAriaSummary(totals)
      );
    }

    var headCount = $('#bag-head-count');
    if (headCount) headCount.textContent = String(count);

    var list = $('#bag-items');
    var empty = $('#bag-empty');
    var foot = $('#bag-foot');
    if (list) list.innerHTML = bag.map(bagItemHTML).join('');
    if (empty) empty.hidden = count > 0;
    if (list) list.hidden = count === 0;
    if (foot) foot.hidden = count === 0;

    var subtotalEl = $('#bag-subtotal');
    if (subtotalEl) {
      subtotalEl.textContent = count === 0 ? PRICE_ON_REQUEST : bagTotalText(totals);
      subtotalEl.classList.toggle('is-request', count > 0 && totals.pricedQty === 0 && totals.unpricedQty > 0);
      subtotalEl.classList.toggle('is-mixed', totals.pricedQty > 0 && totals.unpricedQty > 0);
    }

    var itemsNote = $('#bag-items-note');
    if (itemsNote) itemsNote.textContent = count ? '\u00B7 ' + count + (count === 1 ? ' item' : ' items') : '';

    var priceNote = $('#bag-price-note');
    if (priceNote) priceNote.hidden = totals.unpricedQty === 0;

    var bagWa = $('#bag-wa');
    if (bagWa) {
      bagWa.href = count ? whatsappLink(bagMessage()) : '#';
      bagWa.setAttribute('aria-label', count ? 'Send order on WhatsApp (opens in a new tab)' : 'Send order on WhatsApp');
    }
  }

  function pulseBag() {
    if (reduceMotion.matches) return;
    var badge = $('[data-bag-count]');
    if (badge && typeof badge.animate === 'function') {
      badge.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }],
        { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
    var icon = $('.bag-trigger .icon');
    if (icon && typeof icon.animate === 'function') {
      icon.animate(
        [{ transform: 'rotate(0deg) translateY(0)' }, { transform: 'rotate(-9deg) translateY(-1px)' }, { transform: 'rotate(0deg) translateY(0)' }],
        { duration: 340, easing: 'ease-out' }
      );
    }
  }

  function addToBag(id, qty, options) {
    options = options || {};
    var product = productById.get(String(id));
    if (!product || product.inStock === false) return false;
    var count = clampQty(qty);
    var existing = bag.find(function (entry) { return entry.id === product.id; });
    if (existing) existing.qty = Math.min(99, existing.qty + count);
    else bag.push({ id: product.id, qty: count });
    saveBag();
    updateBagUI();
    pulseBag();
    if (!options.silent) {
      announce(product.name + ' added to your bag. ' + bagSpokenSummary(bagTotals()) + '.');
    }
    return true;
  }

  var addTimers = new WeakMap();
  function flashAddButton(button, product) {
    if (!button || !product) return;
    if (addTimers.has(button)) window.clearTimeout(addTimers.get(button));
    button.classList.add('is-added');
    button.innerHTML = iconHTML('i-check') + 'Added';
    button.setAttribute('aria-label', product.name + ' added to bag. Add another?');
    var timer = window.setTimeout(function () {
      button.classList.remove('is-added');
      button.textContent = 'Add to Bag';
      button.setAttribute('aria-label', 'Add ' + product.name + ' to bag');
      addTimers.delete(button);
    }, 1600);
    addTimers.set(button, timer);
  }

  /* ------------------------------------------------------------------------
     Dialogs + history-aware open / close
     ------------------------------------------------------------------------ */
  var qvDialog = $('#quickview');
  var bagDialog = $('#bag-dialog');

  function syncScrollLock() {
    var anyOpen = !!document.querySelector('dialog[open]');
    var wasLocked = root.classList.contains('is-locked');
    if (anyOpen && !wasLocked) {
      var gap = Math.max(0, window.innerWidth - root.clientWidth);
      document.body.style.paddingRight = gap ? gap + 'px' : '';
    }
    if (!anyOpen) document.body.style.paddingRight = '';
    root.classList.toggle('is-locked', anyOpen);
  }
  function showDialog(dialog) {
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    syncScrollLock();
  }
  function hideDialog(dialog) {
    if (!dialog || !dialog.open) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    syncScrollLock();
  }
  function pushDialogState(name) {
    if (history.state && history.state.fbDialog === name) return;
    try { history.pushState({ fbDialog: name }, ''); } catch (error) { /* file:// in some browsers */ }
  }
  function replaceDialogState(name) {
    try { history.replaceState({ fbDialog: name }, ''); } catch (error) { /* ignore */ }
  }
  function openBag(options) {
    options = options || {};
    if (!bagDialog) return;
    if (qvDialog && qvDialog.open) hideDialog(qvDialog);
    if (!bagDialog.open) showDialog(bagDialog);
    if (options.replaceHistory) replaceDialogState('bag');
    else if (!(history.state && history.state.fbDialog === 'bag')) pushDialogState('bag');
    syncScrollLock();
  }
  function requestClose(dialog) {
    if (!dialog || !dialog.open) return;
    var marker = dialog === qvDialog ? 'quickview' : 'bag';
    hideDialog(dialog);
    // Settle the dialog's history entry in place instead of calling history.back().
    // The browser's Back button still closes an open dialog through `popstate`;
    // replacing state here avoids an async back() racing with an immediate reopen.
    if (history.state && history.state.fbDialog === marker) {
      try { history.replaceState({ fbDialog: null }, ''); } catch (error) { /* ignore */ }
    }
  }

  /* ------------------------------------------------------------------------
     Quick view
     ------------------------------------------------------------------------ */
  var qvProduct = null;
  var qvQty = 1;

  function updateQuickView() {
    if (!qvProduct) return;
    var product = qvProduct;
    var inStock = product.inStock !== false;
    var hasPrice = product.price != null;

    var qtyOut = $('#qv-qty');
    if (qtyOut) qtyOut.textContent = String(qvQty);
    var priceEl = $('#qv-price');
    if (priceEl) {
      priceEl.textContent = hasPrice ? formatINR(product.price * qvQty) : PRICE_ON_REQUEST;
      priceEl.classList.toggle('is-request', !hasPrice);
    }

    var minus = $('[data-qv-step="-1"]');
    var plus = $('[data-qv-step="1"]');
    if (minus) minus.disabled = qvQty <= 1 || !inStock;
    if (plus) plus.disabled = qvQty >= 99 || !inStock;

    var addBtn = $('#qv-add');
    if (addBtn) {
      addBtn.disabled = !inStock;
      addBtn.textContent = inStock ? 'Add to Bag' : 'Sold Out';
    }

    var waBtn = $('#qv-wa');
    var waText = $('#qv-wa-text');
    if (waBtn) {
      waBtn.hidden = false;
      if (inStock) {
        waBtn.href = whatsappLink(singleOrderMessage(product, qvQty));
        if (waText) waText.textContent = 'Order on WhatsApp';
        waBtn.setAttribute('aria-label', 'Order ' + product.name + ' on WhatsApp (opens in a new tab)');
      } else {
        waBtn.href = whatsappLink(restockMessage(product));
        if (waText) waText.textContent = 'Ask When Back in Stock';
        waBtn.setAttribute('aria-label', 'Ask when ' + product.name + ' is back in stock on WhatsApp (opens in a new tab)');
      }
    }
    var actions = $('.qv-actions');
    if (actions) actions.classList.toggle('is-single', !inStock);
  }

  function careFor(product) {
    // 1. Exact custom care text from Pages CMS wins.
    if (product.care) return product.care;
    var settings = activeSettings || FALLBACK_SETTINGS;
    // 2. Soap categories get the soap tip.
    if (String(product.category || '').toLowerCase().indexOf('soap') !== -1) return settings.soapCareDefault;
    // 3. Wax sachets (matched by product name) get the sachet tip.
    if (String(product.name || '').toLowerCase().indexOf('sachet') !== -1) return settings.sachetCareDefault;
    // 4. Everything else falls back to the candle tip.
    return settings.candleCareDefault;
  }

  function openQuickView(id) {
    var product = productById.get(String(id));
    if (!product || !qvDialog) return;
    qvProduct = product;
    qvQty = 1;

    var image = $('#qv-image');
    if (image) {
      image.src = product.image;
      image.alt = productAlt(product);
    }
    var setText = function (selector, value) {
      var el = $(selector);
      if (el) el.textContent = value == null ? '' : String(value);
    };

    var catEl = $('#qv-cat');
    if (catEl) {
      catEl.textContent = product.category || '';
      catEl.hidden = !product.category;
    }
    setText('#qv-title', product.name);

    var scentEl = $('#qv-scent');
    if (scentEl) {
      scentEl.textContent = product.scentNotes || '';
      scentEl.hidden = !product.scentNotes;
    }
    var descEl = $('#qv-desc');
    if (descEl) {
      descEl.textContent = product.description || '';
      descEl.hidden = !product.description;
    }

    var metaRow = $('#qv-meta-row');
    setText('#qv-meta', product.sizeOrBurnTime || '');
    if (metaRow) metaRow.hidden = !product.sizeOrBurnTime;

    var careText = careFor(product);
    var careRow = $('#qv-care-row');
    setText('#qv-care', careText);
    if (careRow) careRow.hidden = !careText;

    var facts = $('#qv-facts');
    if (facts) facts.hidden = (!product.sizeOrBurnTime && !careText);

    var badge = $('#qv-badge');
    if (badge) {
      if (product.inStock === false) {
        badge.textContent = 'Sold Out';
        badge.hidden = false;
        badge.classList.add('product-badge--soldout');
      } else if (product.badge) {
        badge.textContent = product.badge;
        badge.hidden = false;
        badge.classList.remove('product-badge--soldout');
      } else {
        badge.textContent = '';
        badge.hidden = true;
        badge.classList.remove('product-badge--soldout');
      }
    }

    updateQuickView();

    showDialog(qvDialog);
    if (!(history.state && history.state.fbDialog === 'quickview')) pushDialogState('quickview');
  }

  /* ------------------------------------------------------------------------
     Data loading + error state
     ------------------------------------------------------------------------ */
  function fetchJSON(url) {
    return window.fetch(url, { cache: 'no-cache' }).then(function (response) {
      if (!response.ok) throw new Error('Request failed (' + response.status + '): ' + url);
      return response.json();
    });
  }

  function showLoadError(customText) {
    var box = $('#catalog-error');
    var grid = $('#product-grid');
    var emptyEl = $('#category-empty');
    var countEl = $('#results-count');
    if (grid) grid.hidden = true;
    if (emptyEl) {
      emptyEl.hidden = true;
      emptyEl.innerHTML = '';
    }
    if (countEl) countEl.textContent = 'Collection unavailable';
    if (!box) return;
    var title = customText ? 'The collection is being updated.' : 'We couldn\u2019t load the collection just now.';
    var body = customText || 'Check your connection and try again, or message us on WhatsApp and we\u2019ll help you order.';
    box.innerHTML = '' +
      '<div>' +
        '<p class="catalog-error-title">' + escapeHTML(title) + '</p>' +
        '<p class="catalog-error-text">' + escapeHTML(body) + '</p>' +
      '</div>' +
      '<div class="catalog-error-actions">' +
        '<button class="btn btn-dark" type="button" data-retry-catalog>Try again</button>' +
        '<a class="btn btn-outline-dark" href="' + escapeHTML(whatsappLink(generalMessage())) + '" target="_blank" rel="noopener noreferrer">' +
          iconHTML('i-whatsapp') + '<span>Ask on WhatsApp</span>' +
        '</a>' +
      '</div>';
    box.hidden = false;
  }

  function setRetryBusy(busy) {
    var retry = $('[data-retry-catalog]');
    if (!retry) return;
    retry.disabled = !!busy;
    retry.textContent = busy ? 'Trying\u2026' : 'Try again';
  }

  function renderCatalog() {
    var pills = $('#filter-pills');
    if (pills) pills.innerHTML = filterPillsHTML();
    var grid = $('#product-grid');
    if (grid) {
      grid.innerHTML = products.map(productCardHTML).join('');
      grid.hidden = false;
    }
    var box = $('#catalog-error');
    if (box) {
      box.hidden = true;
      box.innerHTML = '';
    }
    var emptyEl = $('#category-empty');
    if (emptyEl) {
      emptyEl.hidden = true;
      emptyEl.innerHTML = '';
    }
    activeFilter = 'all';
    applyFilter('all', { animate: false });
    bag = loadBag();
    saveBag();
    updateBagUI();
    if (scrollTriggersReady && window.ScrollTrigger) {
      try { window.ScrollTrigger.refresh(); } catch (error) { /* non-fatal */ }
    }
  }

  function loadData() {
    if (dataLoading) return;
    dataLoading = true;
    setRetryBusy(true);

    var settingsRequest = fetchJSON('data/settings.json').catch(function () { return null; });
    var catalogRequest = fetchJSON('data/catalog.json');

    Promise.all([settingsRequest, catalogRequest]).then(function (results) {
      dataLoading = false;
      var rawSettings = results[0];
      var rawCatalog = results[1];
      if (rawSettings && typeof rawSettings === 'object' && !Array.isArray(rawSettings)) {
        applySettings(rawSettings);
      }
      var list = Array.isArray(rawCatalog) ? rawCatalog : (rawCatalog && Array.isArray(rawCatalog.products) ? rawCatalog.products : []);
      buildCatalog(list);
      if (!products.length) {
        showLoadError('New pieces are on the way. Please check back soon, or message us on WhatsApp and we\u2019ll help you order.');
        return;
      }
      renderCatalog();
    }).catch(function () {
      dataLoading = false;
      showLoadError();
    });
  }

  /* ------------------------------------------------------------------------
     Wiring
     ------------------------------------------------------------------------ */
  function initEvents() {
    var pills = $('#filter-pills');
    if (pills) {
      pills.addEventListener('click', function (event) {
        var button = event.target.closest('.filter-pill');
        if (!button || button.dataset.filter === activeFilter) return;
        applyFilter(button.dataset.filter);
      });
    }

    $$('[data-jump-filter]').forEach(function (link) {
      link.addEventListener('click', function (event) {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        applyFilter(link.dataset.jumpFilter);
        var target = $('#collection');
        if (target) {
          target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
        }
      });
    });

    document.addEventListener('click', function (event) {
      var retryButton = event.target.closest('[data-retry-catalog]');
      if (retryButton) {
        loadData();
        return;
      }
      var quickTrigger = event.target.closest('[data-quickview]');
      if (quickTrigger) {
        openQuickView(quickTrigger.dataset.quickview);
        return;
      }
      var addButton = event.target.closest('[data-add]');
      if (addButton) {
        var product = productById.get(addButton.dataset.add);
        if (product && addToBag(product.id, 1)) flashAddButton(addButton, product);
      }
    });

    var bagTrigger = $('.bag-trigger');
    if (bagTrigger) bagTrigger.addEventListener('click', function () { openBag(); });

    $$('[data-qv-step]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (!qvProduct || qvProduct.inStock === false) return;
        var step = Number(button.dataset.qvStep) || 0;
        qvQty = Math.max(1, Math.min(99, qvQty + step));
        updateQuickView();
      });
    });

    var qvAdd = $('#qv-add');
    if (qvAdd) {
      qvAdd.addEventListener('click', function () {
        if (!qvProduct || qvProduct.inStock === false) return;
        var product = qvProduct;
        var qty = qvQty;
        addToBag(product.id, qty, { silent: true });
        hideDialog(qvDialog);
        openBag({ replaceHistory: true });
        announce(product.name + ' added to your bag. ' + bagSpokenSummary(bagTotals()) + '.');
      });
    }

    var bagItems = $('#bag-items');
    if (bagItems) {
      bagItems.addEventListener('click', function (event) {
        var button = event.target.closest('button[data-bag-action]');
        if (!button) return;
        var id = button.dataset.id;
        var action = button.dataset.bagAction;
        var index = bag.findIndex(function (entry) { return entry.id === id; });
        if (index < 0) return;
        var product = productById.get(id);
        var remainingQty = bag[index].qty;

        if (action === 'inc') {
          bag[index].qty = Math.min(99, bag[index].qty + 1);
          remainingQty = bag[index].qty;
        } else if (action === 'dec') {
          bag[index].qty = Math.max(1, bag[index].qty - 1);
          remainingQty = bag[index].qty;
        } else if (action === 'remove') {
          bag.splice(index, 1);
          remainingQty = 0;
        }
        saveBag();
        updateBagUI();
        if (action === 'remove') announce((product ? product.name : 'Item') + ' removed from bag.');
        else announce((product ? product.name : 'Item') + ' quantity ' + remainingQty + '.');
        restoreBagFocus(action, id);
      });
    }

    function restoreBagFocus(action, id) {
      var target = null;
      if (action === 'inc' || action === 'dec') {
        var stillThere = bag.some(function (entry) { return entry.id === id; });
        if (stillThere) {
          target = $('#bag-items button[data-bag-action="' + action + '"][data-id="' + cssEscape(id) + '"]');
          if (!target || target.disabled) {
            var other = action === 'dec' ? 'inc' : 'dec';
            target = $('#bag-items button[data-bag-action="' + other + '"][data-id="' + cssEscape(id) + '"]:not(:disabled)');
          }
        }
      }
      if (!target) target = $('#bag-items button[data-bag-action="remove"]');
      if (!target) target = $('#bag-empty .btn');
      if (!target) target = bagDialog ? $('[data-close-dialog]', bagDialog) : null;
      if (target) target.focus();
    }

    var bagClear = $('#bag-clear');
    if (bagClear) {
      bagClear.addEventListener('click', function () {
        if (!bag.length) return;
        bag = [];
        saveBag();
        updateBagUI();
        pulseBag();
        announce('Order bag cleared.');
        var emptyButton = $('#bag-empty .btn');
        if (emptyButton) emptyButton.focus();
      });
    }

    $$('[data-close-dialog]').forEach(function (button) {
      button.addEventListener('click', function () {
        requestClose(button.closest('dialog'));
      });
    });

    $$('[data-close-and-scroll]').forEach(function (button) {
      button.addEventListener('click', function () {
        var target = document.getElementById(button.dataset.closeAndScroll);
        var dialog = button.closest('dialog');
        if (dialog) requestClose(dialog);
        if (target) {
          window.setTimeout(function () {
            target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
          }, 80);
        }
      });
    });

    [qvDialog, bagDialog].forEach(function (dialog) {
      if (!dialog) return;
      dialog.addEventListener('cancel', function (event) {
        event.preventDefault();
        requestClose(dialog);
      });
      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) requestClose(dialog);
      });
      dialog.addEventListener('close', syncScrollLock);
    });

    window.addEventListener('popstate', function () {
      var state = history.state;
      [
        { dialog: qvDialog, marker: 'quickview' },
        { dialog: bagDialog, marker: 'bag' }
      ].forEach(function (entry) {
        if (entry.dialog && entry.dialog.open && (!state || state.fbDialog !== entry.marker)) {
          hideDialog(entry.dialog);
        }
      });
      syncScrollLock();
    });

    window.addEventListener('storage', function (event) {
      if (event.key !== STORAGE_KEY) return;
      bag = loadBag();
      updateBagUI();
    });
  }

  /* ------------------------------------------------------------------------
     Motion — GSAP intro + ScrollTrigger reveals (skipped for reduced motion)
     ------------------------------------------------------------------------ */
  function replayHeroIntro() {
    var gsap = window.gsap;
    if (!gsap || !motionReady) return;
    if (heroTimeline) {
      try { heroTimeline.kill(); } catch (error) { /* non-fatal */ }
    }
    var timeline = gsap.timeline({ defaults: { ease: 'power3.out' } });
    timeline
      .to('.hero-line > span', { y: 0, duration: 0.95, stagger: 0.075, ease: 'power4.out' }, 0.04)
      .to('.hero-eyebrow', { opacity: 1, y: 0, duration: 0.55 }, 0.12)
      .to('.hero-visual', { opacity: 1, y: 0, duration: 0.8 }, 0.16)
      .fromTo('.hero-visual img', { scale: 1.055 }, { scale: 1, duration: 1.5, ease: 'power2.out' }, 0.16)
      .to('.hero-sub', { opacity: 1, y: 0, duration: 0.6 }, 0.34)
      .to('.hero-actions', { opacity: 1, y: 0, duration: 0.55 }, 0.44)
      .to('.hero-notes', { opacity: 1, y: 0, duration: 0.5 }, 0.56);
    heroTimeline = timeline;
  }

  function initMotion() {
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    if (reduceMotion.matches || !gsap || !ScrollTrigger) {
      root.classList.remove('js');
      motionReady = false;
      scrollTriggersReady = false;
      return;
    }
    try {
      gsap.registerPlugin(ScrollTrigger);
      motionReady = true;
      replayHeroIntro();

      $$('.reveal').forEach(function (element) {
        gsap.to(element, {
          opacity: 1,
          y: 0,
          duration: 0.78,
          ease: 'power3.out',
          scrollTrigger: { trigger: element, start: 'top 88%', once: true },
          onComplete: function () {
            element.classList.add('is-revealed');
            gsap.set(element, { clearProps: 'transform' });
          }
        });
      });

      scrollTriggersReady = true;
      window.addEventListener('load', function () {
        try { ScrollTrigger.refresh(); } catch (error) { /* non-fatal */ }
      });
    } catch (error) {
      root.classList.remove('js');
      motionReady = false;
      scrollTriggersReady = false;
    }
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function boot() {
    activeSettings = normalizeSettings(FALLBACK_SETTINGS);
    bindBrand();
    applyHero();
    initLogos();
    initEvents();
    updateBagUI();
    initMotion();
    loadData();
  }

  boot();
})();
