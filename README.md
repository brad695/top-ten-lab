# top ten lab

Honest top-10 gadget lists. One team, one method: we rank on specs, price and owner reviews (no hands-on testing claims).

- `node build.js` → `dist/` (zero dependencies)
- `data/products.json` shared product db, `data/categories.json` categories, `content/lists/*.md` list copy
- `data/image-sources.json` where every product image came from (manufacturer sites only; placeholders otherwise)
- `AFFILIATE_TAG` env var appends an Amazon Associates tag to buy links. Empty = untagged.
- Deploys on Render as a static site (render.yaml), auto-deploy on `main`.
