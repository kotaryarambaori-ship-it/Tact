# V+R Optician

Responsive online eyewear storefront for V+R Optician, Tilhapur Mod, Kaushambi.

## Included
- Responsive long-scroll storefront with animated marquee and eyewear photo gallery.
- In-site search of the shop's own catalogue.
- Optional Google Shopping search through SerpApi; results render inside the website.
- Enquiry form and WhatsApp/call links.
- Express backend, PostgreSQL tables for products and enquiries, and protected admin API endpoints.
- Render deployment blueprint.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Set `DATABASE_URL`, `ADMIN_KEY`, and optionally `SERPAPI_API_KEY` in your environment.
4. Run `npm start` and open http://localhost:3000.

## Render environment variables
- `DATABASE_URL`: Render PostgreSQL Internal Database URL.
- `ADMIN_KEY`: a long random private admin key.
- `SERPAPI_API_KEY`: optional SerpApi key to enable live Google Shopping results.

## Important
The displayed products and prices are illustrative sample listings, not confirmed shop inventory or official prices. Replace them with real products and prices before advertising them. Prescription lens power and suitability must be confirmed by a qualified eye-care professional.

The admin API currently supports adding products at `POST /api/admin/products` and viewing enquiries at `GET /api/admin/enquiries`, both using the `x-admin-key` request header. A full visual admin dashboard can be added as a next iteration.

Business contact shown on the page: 88407 29301.