# Botera: unified website redesign preview

A redesign preview of Botera's two regional sites, boterama.com (Massachusetts) and boteranj.com (New Jersey). They are combined into one multi-state website on RISE Cannabis's information architecture (architecture only: no RISE text, images or branding).

**Preview:** https://sgen-sites.github.io/botera-preview/ (every page is `noindex`)

| Store | Preview |
|---|---|
| Botera Brockton, MA | https://sgen-sites.github.io/botera-preview/dispensaries/massachusetts/brockton/ |
| Botera Harrison, NJ | https://sgen-sites.github.io/botera-preview/dispensaries/new-jersey/harrison/ |
| Botera Union, NJ | https://sgen-sites.github.io/botera-preview/dispensaries/new-jersey/union/ |
| Botera Franklin, MA | https://sgen-sites.github.io/botera-preview/dispensaries/massachusetts/franklin/ |
| Botera Taunton, MA | https://sgen-sites.github.io/botera-preview/dispensaries/massachusetts/taunton/ |
| Botera Rahway, NJ | https://sgen-sites.github.io/botera-preview/dispensaries/new-jersey/rahway/ |

## What is live and what is a demo

- **Live data:** each store's menu, prices, specials, hours and address, captured from that store's own live menu and site on 2026-12-01/02.
- **Live ordering:** every product's **Order** button opens the product on Botera's live menu for that store, where the real cart and checkout are. MA stores use the Dutchie storefront on boterama.com; NJ stores use Joint on boteranj.com. No orders are placed through this preview.
- **Demo only:** the contact form sends nothing.
- **Snapshot:** menus here do not update. In production, each store page connects to its platform's live feed.

## Architecture

One codebase builds the unified site (this preview) or two regional sites at their current live URLs. `architecture/` holds the route summary and the 301 maps from both legacy domains to the unified URLs.

Generated imagery is generic: category still lifes, botanical cut-outs and regional mood scenes. It never shows Botera's premises or products. Botera's own photographs are used for its stores and community.
