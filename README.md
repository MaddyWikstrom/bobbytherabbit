# BUNGI X BOBBY

Storefront for the Bobby the Rabbit brand: **[bobbytherabbit.com](https://bobbytherabbit.com)**

A custom static site on Netlify, with Netlify Functions handling everything that talks to Shopify, so store credentials stay server-side.

## How it works

| Piece | What it does |
|---|---|
| Static pages (`index.html`, `products.html`, `product.html`, `cart.html`, ...) | The storefront UI, plain HTML, CSS and JavaScript |
| `netlify/functions/get-products.js`, `get-product-by-handle.js` | Load the catalog and single products from the Shopify Storefront API |
| `netlify/functions/create-checkout*.js` | Build a Shopify cart and hand the customer off to Shopify checkout |
| `netlify/functions/get-discounts.js`, `get-active-discounts.js` | Read live discounts from the Shopify Admin API |
| Printful | Print-on-demand production and fulfillment, connected through Shopify |

## Running locally

```bash
npm install
npm run dev
```

`npm run dev` starts `netlify dev`, which serves the site and the functions together. Shopify credentials come from environment variables (see `.env.example`).

## Notes

Setup guides and fix notes from building the site are in [`docs/`](docs/).
