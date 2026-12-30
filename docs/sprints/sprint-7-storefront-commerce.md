# Sprint 7: storefront commerce (December 2026)

Source: [cash control and commerce backlog](https://github.com/Bengo-Hub/codevertex-private-docs/blob/main/shared-docs-internal/backlog/2026-12-cash-control-commerce-backlog.md) (private), raised from a client proposal in December 2026. Item numbers (C1, C2 ...) match that doc.

## Done
- [x] C19: Hero slides (tenant banners, store fact slides, generic slides), brand logo marquee, quick view, compare, wishlist, was/now price with the percentage badge, optional Buy via WhatsApp that still creates an order. Live 9 Dec 2026 (c1bc73d to 743432f).
- [x] C20: `sitemap.xml`, `robots.txt`, per-product metadata and JSON-LD.
- [x] Choices of a dish by kind on the menu, cart and order pages (30 December 2026). Open work for all apps: inventory-api `docs/sprints/sprint-menu-choices.md`.

## Open
- [x] C20: Google Merchant product feed at `/{slug}/merchant-feed.xml` (and `/merchant-feed.xml` on a store's own domain): live catalogue prices, stock-based availability, images, brand and category. The store adds the address in Merchant Center.
- [ ] C21, C34: WooCommerce importer (inventory-api) and the 301 map from old `/shop/...` URLs, needed before a store moves its existing domain onto ordering.
