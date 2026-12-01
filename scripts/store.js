/*
 * Bungi x Bobby storefront core: product data, cart, and Shopify checkout.
 * No DOM in here; scripts/site.js renders with it.
 *
 * Data comes from the same Netlify functions the old site used:
 *   GET  /.netlify/functions/get-products
 *   GET  /.netlify/functions/get-product-by-handle?handle=…
 *   POST /.netlify/functions/create-checkout-fixed   { items: [{ variantId, quantity }] }
 */
(function () {
  'use strict';

  const CART_KEY = 'bobby-cart-items'; // same key as the previous cart, so saved carts carry over
  const CACHE_KEY = 'bobby-products-v2';
  const CACHE_MS = 5 * 60 * 1000;
  const SHOPIFY_DOMAIN = 'mfdkk3-7g.myshopify.com';

  // Storefront sale carried over from the previous site: 12% off these garment types.
  const SALE_PERCENT = 12;
  const SALE_TYPES = ['hoodie', 'sweatshirt', 'sweatpants'];

  const CATEGORIES = [
    { id: 'hoodies', label: 'Hoodies', test: /hoodie/i },
    { id: 'sweatshirts', label: 'Sweatshirts', test: /sweatshirt/i },
    { id: 'tees', label: 'Tees', test: /t-?shirt|tee\b/i },
    { id: 'joggers', label: 'Joggers', test: /jogger|sweatpants/i },
    { id: 'outerwear', label: 'Windbreakers', test: /windbreaker|jacket/i },
    { id: 'beanies', label: 'Beanies', test: /beanie|hat\b/i },
  ];

  const money = (n) => '$' + Number(n).toFixed(2);

  function categoryOf(title) {
    const hit = CATEGORIES.find((c) => c.test.test(title));
    return hit ? hit.id : 'other';
  }

  function saleFor(title) {
    const t = title.toLowerCase();
    return SALE_TYPES.some((type) => t.includes(type)) ? SALE_PERCENT : 0;
  }

  function priorityOf(tags) {
    for (const tag of tags || []) {
      const m = /^priority:?(\d+)$/i.exec(tag);
      if (m) return Number(m[1]);
    }
    return 99;
  }

  // "BUNGI X BOBBY RABBIT HARDWARE Unisex Hoodie" -> "Rabbit Hardware Unisex Hoodie"
  function shortTitle(title) {
    const rest = title.replace(/^\s*bungi\s*x\s*bobby\s*/i, '').trim() || title;
    return rest.replace(/\b([A-Z]{2,})\b/g, (w) =>
      /^(XS|XL|XXL|\dXL)$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()
    );
  }

  function normalize(node) {
    const variants = (node.variants?.edges || []).map(({ node: v }) => {
      const options = {};
      (v.selectedOptions || []).forEach((o) => (options[o.name] = o.value));
      return {
        id: v.id,
        title: v.title,
        basePrice: Number(v.price.amount),
        compareAt: v.compareAtPrice ? Number(v.compareAtPrice.amount) : null,
        available: v.availableForSale !== false,
        image: v.image?.url || null,
        options,
      };
    });

    const options = {};
    variants.forEach((v) =>
      Object.entries(v.options).forEach(([name, value]) => {
        if (name === 'Title') return; // Shopify's placeholder for single-variant products
        (options[name] = options[name] || []).includes(value) || options[name].push(value);
      })
    );

    const images = (node.images?.edges || []).map((e) => e.node.url);
    const featured = node.featuredImage?.url;
    if (featured && !images.includes(featured)) images.unshift(featured);

    const sale = saleFor(node.title);
    const priced = variants.map((v) => ({ ...v, price: sale ? v.basePrice * (1 - sale / 100) : v.basePrice }));
    const prices = priced.map((v) => v.price);
    const basePrices = priced.map((v) => v.basePrice);

    return {
      id: node.id,
      handle: node.handle,
      title: node.title,
      name: shortTitle(node.title),
      category: categoryOf(node.title),
      description: node.description || '',
      descriptionHtml: node.descriptionHtml || '',
      image: featured || images[0] || '',
      images,
      options,
      variants: priced,
      sale,
      price: prices.length ? Math.min(...prices) : 0,
      priceMax: prices.length ? Math.max(...prices) : 0,
      basePrice: basePrices.length ? Math.min(...basePrices) : 0,
      priority: priorityOf(node.tags),
      available: priced.some((v) => v.available),
    };
  }

  async function getJSON(url) {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('Request failed (' + res.status + ')');
    return res.json();
  }

  // Repeat visits show the saved catalogue instantly (up to a day old) and refresh it quietly
  // in the background once it is more than a few minutes old.
  let productsPromise = null;
  function fetchProducts() {
    return getJSON('/.netlify/functions/get-products').then((data) => {
      const list = (data.products || [])
        .map((e) => normalize(e.node || e))
        .sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), list })); } catch (_) {}
      return list;
    });
  }
  function products() {
    if (productsPromise) return productsPromise;
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Array.isArray(cached.list) && Date.now() - cached.at < 24 * 60 * 60 * 1000) {
        productsPromise = Promise.resolve(cached.list);
        if (Date.now() - cached.at > CACHE_MS) fetchProducts().catch(() => {});
        return productsPromise;
      }
    } catch (_) { /* ignore a bad cache */ }
    productsPromise = fetchProducts().catch((err) => { productsPromise = null; throw err; });
    return productsPromise;
  }

  // Full product (all images, per-variant images) for the detail page.
  async function product(handle) {
    const data = await getJSON('/.netlify/functions/get-product-by-handle?handle=' + encodeURIComponent(handle));
    const node = data.product || data;
    if (!node || !node.id) throw new Error('Product not found');
    return normalize(node);
  }

  // Images for one colour: Printful file names carry the colour ("…-navy-blazer-front-…").
  function imagesForColor(p, color) {
    if (!color) return p.images;
    const slugOf = (c) => c.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const slug = slugOf(color);
    // "black" must not pick up "vintage-black" photos
    const longer = (p.options.Color || []).map(slugOf).filter((s) => s !== slug && s.includes(slug));
    const hits = p.images.filter((url) => {
      const file = url.toLowerCase().split('/').pop();
      return file.includes('-' + slug + '-') && !longer.some((s) => file.includes('-' + s + '-'));
    });
    const variantImage = p.variants.find((v) => v.options.Color === color && v.image)?.image;
    if (variantImage) {
      const i = hits.indexOf(variantImage);
      if (i > 0) hits.splice(i, 1);
      if (i !== 0) hits.unshift(variantImage);
    }
    return hits.length ? hits : p.images;
  }

  function findVariant(p, selection) {
    return p.variants.find((v) => Object.keys(p.options).every((name) => v.options[name] === selection[name])) || null;
  }

  /* ---------- cart ---------- */

  const listeners = new Set();
  let items = load();

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(saved) ? saved.filter((i) => i && i.id && i.quantity > 0) : [];
    } catch (_) {
      return [];
    }
  }

  function commit() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch (_) {}
    listeners.forEach((fn) => fn(cart));
  }

  const cart = {
    get items() { return items; },
    get count() { return items.reduce((n, i) => n + i.quantity, 0); },
    get subtotal() { return items.reduce((n, i) => n + i.price * i.quantity, 0); },
    get savings() {
      return items.reduce((n, i) => n + Math.max(0, (i.originalPrice || i.price) - i.price) * i.quantity, 0);
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    add(p, variant, quantity = 1) {
      const existing = items.find((i) => i.id === variant.id);
      if (existing) {
        existing.quantity += quantity;
      } else {
        items.unshift({
          id: variant.id,
          cartItemId: variant.id,
          shopifyVariantId: variant.id,
          productId: p.id,
          handle: p.handle,
          title: p.name,
          price: variant.price,
          originalPrice: variant.basePrice,
          image: variant.image || p.image,
          quantity,
          variant: variant.title === 'Default Title' ? '' : variant.title,
          selectedColor: variant.options.Color || '',
          selectedSize: variant.options.Size || '',
          hasDiscount: p.sale > 0,
          discountPercentage: p.sale || null,
        });
      }
      commit();
    },
    setQuantity(id, quantity) {
      const item = items.find((i) => i.id === id);
      if (!item) return;
      if (quantity <= 0) items = items.filter((i) => i.id !== id);
      else item.quantity = Math.min(quantity, 20);
      commit();
    },
    remove(id) { items = items.filter((i) => i.id !== id); commit(); },
    clear() { items = []; commit(); },

    // Creates the Shopify checkout and returns its URL. The caller redirects.
    async checkoutUrl() {
      if (!items.length) throw new Error('Your bag is empty.');
      const res = await fetch('/.netlify/functions/create-checkout-fixed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ variantId: i.shopifyVariantId || i.id, quantity: i.quantity })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error || !data.checkoutUrl) {
        throw new Error(data.error || 'Checkout could not be started. Please try again.');
      }
      let url = data.checkoutUrl;
      if (!url.includes('myshopify.com') && url.includes('bobbytherabbit.com')) {
        url = url.replace('bobbytherabbit.com', SHOPIFY_DOMAIN);
      }
      return url;
    },
  };

  // Keep several open tabs in step.
  window.addEventListener('storage', (e) => {
    if (e.key === CART_KEY) { items = load(); listeners.forEach((fn) => fn(cart)); }
  });
  // Coming back from Shopify via the back button restores the page from bfcache.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) { items = load(); listeners.forEach((fn) => fn(cart)); }
  });

  window.BobbyStore = { products, product, imagesForColor, findVariant, cart, money, CATEGORIES, SALE_PERCENT };
})();
