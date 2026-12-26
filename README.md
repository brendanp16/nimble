# nimble

Nimble helps you compare braces, trackers, and grip aids. Choose a body area on the interactive 3D map or browse by goal to see matching products, prices, and seller links.

## Run locally

With Node.js 24.2 or later, start the standalone demo without installing dependencies.

```sh
node server.mjs
```

Open [the demo](http://127.0.0.1:4173) or go straight to [the finder](http://127.0.0.1:4173/#finder).

To develop with Next.js, run the following commands and open [the development server](http://127.0.0.1:3000). Use `npm run build` for a production build.

```sh
npm install
npm run dev
```

## Optional AI matching

Local catalog matching works without an API key. To enable the opt-in AI option, copy [`.env.example`](.env.example) to `.env.local` and set `OPENAI_API_KEY`. Restart Next.js or launch the demo with `node --env-file=.env.local server.mjs`. When selected, AI matching sends your selections and eligible catalog entries to OpenAI and may incur API charges.

## Tests

```sh
npm install
npx playwright install chromium
npm test
```

The browser tests use Microsoft Edge if it is installed, otherwise Playwright's Chromium. They mock OpenAI calls and save screenshots in `.cache/`.

## Catalog and assets

Product details and dated price snapshots are stored in [`catalog.json`](catalog.json). When updating a price, update its date and seller link together. See the [product notes](PRODUCT.md) and [image sources](PRODUCT-IMAGES.md).

The 3D figure uses Blender Studio’s [Human Base Meshes 1.4.1](https://www.blender.org/download/demo-files/) under CC0. Bundled assets include [three.js](public/THREE-LICENSE.txt), [Lucide](public/LUCIDE-LICENSE.txt), and [DM Sans](public/DM-SANS-LICENSE.txt).

## Before you deploy

- The finder supports product discovery. It does not diagnose conditions or replace professional advice.
- Prices and features are dated snapshots, not live data.
- With `OPENAI_API_KEY` set, `/api/match` can be called by anyone who can reach the site. There is no rate limit, so add one before turning AI matching on in public.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The code is under the [MIT License](LICENSE). The license does not cover the product photos in `public/products/`, which belong to their manufacturers and retailers, or third-party product and company names. See [NOTICE.md](NOTICE.md).
