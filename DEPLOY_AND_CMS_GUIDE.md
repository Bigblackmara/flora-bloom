# Flora Bloom - Deploy and CMS Guide

This guide covers hosting, deployment, Pages CMS setup, custom-domain changes, and day-to-day editing for the Flora Bloom website. Routine content work happens in Pages CMS. Code changes are only for layout, navigation, metadata, or hosting changes.

## 1. Overview and architecture

Flora Bloom is a static website. The finished site is the `dist\` folder inside the repository root (`flora-bloom\`). There is no build step, server, database, customer login, or payment gateway.

- `dist\index.html`, `dist\styles.css`, and `dist\app.js` hold the page, styles, and application logic.
- `dist\data\catalog.json` holds the product list (24 products at hand-off).
- `dist\data\settings.json` holds brand details, WhatsApp number, Instagram handle, announcement bar, homepage copy, and bulk-order message.
- `dist\assets\products\` holds 24 product photos (800 x 1000 px WebP, 4:5 portrait).
- `dist\assets\editorial\` holds `hero.webp` and `gifting.webp`; `dist\assets\og-image.jpg` is the social preview image.
- The order bag is stored only in the visitor's browser. Orders are completed in WhatsApp; prices shown on the site are informational and are not charged online.

```text
Owner or client
  -> Pages CMS (https://app.pagescms.org), configured by .pages.yml
  -> commits to GitHub repository Bigblackmara/flora-bloom, branch main
  -> GitHub Actions workflow ".github/workflows/deploy-pages.yml" (every push to main)
  -> Cloudflare Pages project "flora-bloom" (Wrangler direct upload of dist/)
  -> live site https://flora-bloom-b08.pages.dev/ (until a custom domain is connected)
  -> visitor's browser loads dist/index.html, app.js, data/catalog.json, data/settings.json
WhatsApp buttons -> https://wa.me/917357321928 with a pre-filled message
```

Cloudflare's native Git integration is not connected on this account: attempts to create or connect a Git-backed Pages project returned Cloudflare API error `8000011` ("internal issue with your Cloudflare Pages Git installation"), which requires a GitHub App installation/OAuth click in a browser. The GitHub Actions workflow supplies the same push-to-`main` auto-deploy by uploading `dist/` to the existing Pages project with Wrangler.

### Current reference

| Item | Current setting |
|---|---|
| Live site | https://flora-bloom-b08.pages.dev/ |
| GitHub repository | https://github.com/Bigblackmara/flora-bloom (public, default branch `main`) |
| Auto-deploy | `.github/workflows/deploy-pages.yml` runs on every push to `main` (and manual dispatch) and deploys `dist/` to Cloudflare Pages project `flora-bloom`; repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are configured |
| Cloudflare Pages project | `flora-bloom` (Wrangler direct upload; production URL `https://flora-bloom-b08.pages.dev/`), account ID `36ca4581405d6622823ef6d56f060380` |
| Cloudflare build configuration | No build step: framework preset `None`; build command empty; output directory `dist` is uploaded as-is |
| Pages CMS configuration | `.pages.yml` at the repository root |
| Owner bookmark | `/admin/` (unlisted, `noindex, nofollow`, links to https://app.pagescms.org/) |
| Products | 24 in `dist/data/catalog.json`; all prices blank at hand-off |
| WhatsApp | +91 73573 21928 (`wa.me/917357321928`), set in Store Settings |
| Instagram | @flora._.candle_3 |
| City | Morbi, Gujarat |

### File map

```text
flora-bloom/
|-- .pages.yml                  Pages CMS config: Products, Store Settings, product media
|-- .github/workflows/deploy-pages.yml  Auto-deploy dist/ to Cloudflare Pages on push to main
|-- DEPLOY_AND_CMS_GUIDE.md     This guide
|-- CLIENT_HOWTO.txt            Forwardable client instructions for WhatsApp
|-- .gitignore                  Excludes .gate*/, node_modules/, .env*, .wrangler/, logs, etc.
|-- dist/                       SITE ROOT - deploy this folder
|   |-- index.html              Page markup, static SEO and social metadata, nav jump links
|   |-- styles.css              Styles (design changes only)
|   |-- app.js                  Catalog, filters, quick view, order bag, WhatsApp links
|   |-- admin/
|   |   `-- index.html          Unlisted owner bookmark to Pages CMS (noindex, not linked from shop)
|   |-- site.webmanifest        Install metadata
|   |-- data/
|   |   |-- catalog.json        Products (edited in Pages CMS > Products)
|   |   `-- settings.json       Store settings (edited in Pages CMS > Store Settings)
|   |-- assets/
|   |   |-- products/           Product photos (WebP recommended)
|   |   |-- editorial/          hero.webp, gifting.webp
|   |   |-- og-image.jpg        Social preview: 1200 x 630 px JPEG
|   |   |-- fonts/              Self-hosted fonts
|   |   |-- logo/               logo.png
|   |   `-- favicon.svg, favicon-32.png, apple-touch-icon.png, icon-192.png, icon-512.png
|   `-- vendor/                 Local GSAP and ScrollTrigger
`-- .gate*/                     Local render-audit output; git-ignored; never deploy
```

Do not edit `index.html`, `styles.css`, or `app.js` for routine copy, price, stock, or photo changes. Those changes belong in Pages CMS.

## 2. How the content works

### Product fields (`dist/data/catalog.json`)

| Field | Required | What it controls |
|---|---|---|
| `name` | Yes | Product name on cards, quick view, bag, and WhatsApp messages. Keep it free of emoji. |
| `id` | Yes | Stable, unique lowercase slug with hyphens, for example `strawberry-coupe-candle`. The order bag identifies items by this ID. Never change it after sharing the site; duplicate IDs are ignored by the page and a changed ID drops the item from an existing visitor's bag. |
| `category` | Yes | One of the six values listed under "Categories and navigation" below. Drives the filter pills. |
| `priceINR` | No | A positive number such as `749` (digits only, no currency symbol or commas). Blank or `0` shows **Price on WhatsApp** on the card, in quick view, and in the bag; the WhatsApp message asks for the price. A number shows a formatted INR price and updates single-item and bag totals. |
| `inStock` | No (defaults on) | When off: the card shows a **Sold Out** badge, the photo is dimmed, Add to Bag is disabled, and the WhatsApp link becomes **Ask When Back in Stock** with a restock message. Quick view also disables Add to Bag and shows Sold Out. The product stays visible and is not deleted. |
| `badge` | No | Optional corner label on the product card: `None`, `Bestseller`, `New`, `Festive`, or `Limited`. When an item is sold out, the Sold Out badge takes priority over this label. |
| `image` | Yes | Product photo selected in Pages CMS. Stored in `dist/assets/products/` and referenced as `/assets/products/<file>`. |
| `scentNotes` | No | Short line under the product name. Hidden when blank. |
| `sizeOrBurnTime` | No | Size and/or burn time row in quick view, for example `180 g, 35-40 hours`. Hidden when blank. |
| `description` | No | Short paragraph shown in quick view. |
| `careInstructions` | No | Optional **How to Care For It** text shown in quick view, exactly as written. Leave blank to use the automatic tip: soap tip for a category containing `soap`, wax-sachet tip for a product name containing `sachet`, otherwise the candle tip. |

Bag totals: if every item in the bag has a price, the bag shows a full total. If any item is unpriced, the total shows the priced subtotal plus **Price on WhatsApp** for the unpriced items.

### Store Settings (`dist/data/settings.json`)

| Field | Current value | What it controls |
|---|---|---|
| `brandName` | `Flora Bloom` | Header and footer brand name and WhatsApp greetings. |
| `tagline` | `Small-batch soy candles and gift hampers, hand-poured in Morbi.` | Footer tagline. |
| `whatsappNumber` | `917357321928` | Digits only, country code first. Used in every WhatsApp link and displayed as +91 73573 21928. A 10-digit entry is treated as an Indian number and gets `91` added, but always enter the full country-code number. |
| `instagramHandle` | `@flora._.candle_3` | Instagram handle, including `@`, used for the Instagram link. The link is hidden if this is blank. |
| `city` | `Morbi, Gujarat` | "Hand-poured in ..." headline label and footer location. |
| `announcementBar.enabled` | `true` | Turns the top announcement bar on or off. |
| `announcementBar.text` | Hand-poured in small batches; order on WhatsApp; made in Morbi, Gujarat. | Message shown in the announcement bar. |
| `heroTitle` | Line 1: `A slower evening`; line 2: `starts with a *match.*` | Homepage headline. Each new line becomes a separate headline line. Text wrapped in `*asterisks*` renders as the gold italic accent. |
| `heroSubtitle` | `Hand-poured soy candles and gift hampers, made in small batches in Morbi.` | Paragraph under the homepage headline. |
| `bulkOrderMessage` | Starts `Hi Flora Bloom, I'd like to inquire about bulk orders / custom gifting.` and includes Occasion, Quantity, Delivery city prompts. | Pre-filled WhatsApp message for the Bulk & Custom Gifting button. Line breaks are preserved. If cleared completely, the page falls back to a standard template. |
| `candleCareDefault` | `Trim the wick to 5 mm before each light and keep the candle away from draughts.` | Automatic **How to Care For It** text in quick view when a product has no `careInstructions` and is not matched as a soap or wax sachet. If cleared, the built-in candle tip is used. |
| `soapCareDefault` | `Keep on a well-draining soap dish between uses and let it air-dry to help your bar last longer.` | Automatic care text for products whose `category` contains `soap` (for example `Handmade Soaps`) and have no `careInstructions`. If cleared, the built-in soap tip is used. |
| `sachetCareDefault` | `Hang or place in a wardrobe, drawer, or closet away from direct heat and sunlight.` | Automatic care text for products whose `name` contains `sachet` and have no `careInstructions`. If cleared, the built-in sachet tip is used. |

### Categories and navigation

The six category choices fixed in `.pages.yml` are:

- `Glass & Coupe Candles`
- `Wooden Bowls`
- `Sculptural & Cute`
- `Festive & Diyas`
- `Wax Sachets & Gifts`
- `Handmade Soaps`

Filter pills are generated automatically from the products in `catalog.json`: `All` is always first, followed by each category that has at least one product. `Handmade Soaps` is also listed in `PERSISTENT_CATEGORIES` in `dist/app.js`, so its pill and the header/footer **Handmade Soaps** jump links always stay visible. While no product uses `category: "Handmade Soaps"`, selecting it shows a **Handmade Soaps — Coming Soon** panel with an **Enquire on WhatsApp** button. As soon as the first product with that category is saved in Pages CMS, the panel disappears automatically and the real product cards, quick view, and order bag take over.

The top navigation **Gift Sets** link and the footer **Gift Sets** link target `wax-sachets-gifts` (Wax Sachets & Gifts). The header and footer **Handmade Soaps** links target `handmade-soaps`. The footer **Festive & Diyas** link targets `festive-diyas` (Festive & Diyas). These targets are `data-jump-filter` attributes in `dist/index.html`. Do not rename these categories unless you also edit those navigation links and the matching `.pages.yml` options. Adding another category is a developer change, not a routine CMS edit; to keep a new empty category visible before its first product, also add it to `PERSISTENT_CATEGORIES` in `dist/app.js` and add matching jump links.

## 3. Step 1 - Put the project on GitHub

The repository is already published at https://github.com/Bigblackmara/flora-bloom with `origin` configured and `main` tracking `origin/main`. The steps below are kept as the reference procedure if the repository ever needs to be recreated.

Pages CMS reads and writes the GitHub repository; it does not read the copy on the owner's PC. GitHub Actions deploys each push to `main`.

**1. Check the local repository.** Open PowerShell in the repository root (`flora-bloom\`) and run:

```powershell
git status
git branch --show-current
git log -1 --oneline
```

Expected: branch `main`, a clean working tree, and an initial commit. No remote is expected yet.

**2. Initialize only if needed.** If Git replies `fatal: not a git repository` (for example, the folder was copied without its hidden `.git` directory), initialize it once:

```powershell
git init -b main
git add .
git commit -m "Initial Flora Bloom site"
```

If Git asks for an identity, set your own details and repeat the commit:

```powershell
git config --global user.name "<your name>"
git config --global user.email "<your GitHub email>"
```

The included `.gitignore` keeps local `.gate*/` audit folders, `.env*` files, `.wrangler/`, dependencies, and logs out of Git.

**3. Create an empty GitHub repository.**

- Go to https://github.com/new and sign in.
- Choose the owner account or organization and a repository name (for example `flora-bloom`).
- Choose **Public**. This is recommended because the hosted Pages CMS free tier needs a public repository. A private repository is fine only for local-only editing and manual deploys; Pages CMS will not connect to it on the free tier.
- Leave **Add a README file**, **Add .gitignore**, and **Choose a license** empty/off. The repository must start empty.

**4. Connect the remote and push.** Copy the repository URL from GitHub, then run:

```powershell
git remote add origin <your-repo-url>
git push -u origin main
```

Replace `<your-repo-url>` with the real URL shown by GitHub. The first push may open a browser sign-in. If `origin` already exists, check it with `git remote -v` and update it with `git remote set-url origin <your-repo-url>` instead of adding it again.

**5. Verify.** Refresh the GitHub repository page. It should show `.pages.yml`, `dist/`, this guide, and `CLIENT_HOWTO.txt` at the root on branch `main`. It should not contain `.gate*/` folders or any `.env` files.

## 4. Step 2 - Connect Pages CMS and invite the client

Pages CMS is the hosted editing interface at https://app.pagescms.org. It reads the `.pages.yml` file at the repository root and writes changes back to GitHub.

### Connect the repository (owner)

1. Go to https://app.pagescms.org and sign in with GitHub. Approve access to the repository when prompted.
2. Add the repository: choose the GitHub owner and `flora-bloom` (or whatever name you gave it), and branch `main`.
3. The configuration is detected automatically from `.pages.yml` at the repository root. If the repository is not listed, confirm it is public and that `.pages.yml` is at the root of `main`.
4. Confirm the sidebar or dashboard shows **Products**, **Store Settings**, and **Media**, and that **Products** lists 24 pieces.

### Invite the client

1. The client needs a free GitHub account. Ask for the exact GitHub username or email tied to that account.
2. In Pages CMS repository settings, send an invite to that GitHub account or email.
3. The client must accept the invite email, then sign in at https://app.pagescms.org with the same GitHub account.
4. Confirm the client can open **Products**, **Store Settings**, and **Media**. Once the invite is accepted, send the text in `CLIENT_HOWTO.txt` on WhatsApp.
5. Test the workflow: change a small field in Pages CMS, click **Save**, and check that a new commit appears on `main` in GitHub. Revert the test change if it was not wanted.

Every **Save** in Pages CMS creates a Git commit directly in GitHub. It does not change the copy of the site on your PC. If you edit locally later, run `git pull` first so you do not work from an old copy.

## 5. Step 3 - How the site is published

### Current setup (active): GitHub Actions auto-deploy to Cloudflare Pages

The live site is the Cloudflare Pages project `flora-bloom` (account ID `36ca4581405d6622823ef6d56f060380`), served at https://flora-bloom-b08.pages.dev/. It is a Wrangler direct-upload project. Cloudflare's native Git integration is **not** active: attempts to create a Git-backed project or connect the repository through the Cloudflare API failed with HTTP 401 / error `8000011` ("internal issue with your Cloudflare Pages Git installation"). Fixing that requires a one-time browser sign-in to GitHub and Cloudflare to install/authorize the Cloudflare Pages GitHub App.

To make every push to `main` deploy automatically anyway, the repository includes `.github/workflows/deploy-pages.yml`:

- **Trigger:** every push to `main` (including every Pages CMS Save) plus manual dispatch from the Actions tab.
- **Runner:** GitHub Actions `ubuntu-latest`, Node.js 24.
- **Command:** `npx --yes wrangler@4 pages deploy dist --project-name=flora-bloom --branch=main`.
- **Auth:** repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, used only inside the workflow and never written to the repository. Replace them in GitHub **Settings > Secrets and variables > Actions** if the Cloudflare token is revoked.
- **Result:** uploads `dist/` as a production deployment of `flora-bloom`. Runs usually finish in 1-3 minutes. A failed run leaves the previous live version in place.

Check deployment status at https://github.com/Bigblackmara/flora-bloom/actions. No Cloudflare build step is needed: framework preset `None`, build command empty, output `dist/` uploaded as-is.

### Optional: switch to Cloudflare's native Git integration later

If the owner wants Cloudflare's own Git integration instead of GitHub Actions:

1. Sign in to GitHub in a browser as the repository owner and authorize the Cloudflare Pages GitHub App for `Bigblackmara/flora-bloom` when prompted from the Cloudflare dashboard.
2. In Cloudflare **Workers & Pages**, open `flora-bloom` (or create a new Pages project such as `flora-bloom-git`) and choose **Connect to Git** / **Connect a repository**.
3. Select `Bigblackmara/flora-bloom`, branch `main`, framework preset `None`, build command blank, output directory `dist`, root directory blank/default.
4. If a new project is created, its `*.pages.dev` address changes. Update the six metadata URLs in `dist/index.html` (see Step 4), change `--project-name` in `.github/workflows/deploy-pages.yml` or remove the workflow, and re-check the live site.

### Manual deploy fallback (Wrangler)

Run these from inside `flora-bloom\` only if Actions is unavailable:

```powershell
git pull --ff-only
npx wrangler@latest pages deploy dist --project-name flora-bloom --branch main
```

- **Always pull first:** Pages CMS edits happen in GitHub, not on the PC; deploying a stale local `dist\` would overwrite newer CMS edits on the live site.
- The first interactive Wrangler run opens a browser window for Cloudflare login; on CI, Wrangler uses the repository secrets instead.
- Prefer the Actions route so every CMS Save publishes without local commands.

### Which path to use

| | GitHub Actions (current) | Manual Wrangler |
|---|---|---|
| Trigger | Every push to `main`, including Pages CMS saves | A person runs the command after each change |
| Local setup needed | None for routine edits | `git pull` and Wrangler each time |
| CMS edits go live | Automatically after the workflow run succeeds | After pull plus deploy |
| Recommended for | Normal operation | Emergency fallback only |

## 6. Step 4 - Custom domain and metadata

### Attach the domain to Cloudflare Pages

1. Complete domain registration and any registrar requirements first. For a `.in` domain, the registrar account must be activated and KYC completed before the domain can resolve; this can take time. Keep using the `*.pages.dev` URL until the domain is live.
2. In the Cloudflare dashboard, open the Pages project that serves production (`flora-bloom` under the current GitHub Actions setup).
3. Go to **Custom domains**, add the hostname you want (root domain or `www`), and follow the DNS instructions Cloudflare shows.
4. If the domain uses Cloudflare nameservers, Cloudflare can create the needed DNS record. If DNS is managed at another registrar or provider, add the exact CNAME record shown, pointing to the project's `<project>.pages.dev` address (or follow the provider's equivalent for a root domain).
5. Wait until the custom domain shows as active and HTTPS is issued. Test `https://<your-domain>/` in a private browser window.
6. Keep the custom domain attached to only one Pages project so two builds never compete for it.

### Update metadata for the final URL

All six canonical, social, and structured-data URLs in `dist/index.html` already point to the current live production URL, `https://flora-bloom-b08.pages.dev/`. If a custom domain is connected later, update these six places:

| Location in `dist/index.html` | Current value | Change to |
|---|---|---|
| `<link rel="canonical" href="...">` | `https://flora-bloom-b08.pages.dev/` | `https://<your-domain>/` |
| `<meta property="og:url" content="...">` | `https://flora-bloom-b08.pages.dev/` | `https://<your-domain>/` |
| `<meta property="og:image" content="...">` | `https://flora-bloom-b08.pages.dev/assets/og-image.jpg` | `https://<your-domain>/assets/og-image.jpg` |
| `<meta name="twitter:image" content="...">` | `https://flora-bloom-b08.pages.dev/assets/og-image.jpg` | `https://<your-domain>/assets/og-image.jpg` |
| JSON-LD `"url"` | `https://flora-bloom-b08.pages.dev/` | `https://<your-domain>/` |
| JSON-LD `"image"` | `https://flora-bloom-b08.pages.dev/assets/og-image.jpg` | `https://<your-domain>/assets/og-image.jpg` |

Use `https://` and keep the URL style consistent (for example, always the `www` host if that is the chosen canonical host). If a new `*.pages.dev` address is live before the custom domain is ready, use that exact address in all six places until the domain is connected.

Optional JSON-LD updates in the same file: change `"telephone"` if the WhatsApp/business number changes, and `"sameAs"` if the Instagram handle changes. The current values are `+91-73573-21928` and `https://www.instagram.com/flora._.candle_3/`. If the social preview image is replaced, keep `dist/assets/og-image.jpg` at 1200 x 630 px or update the image URLs.

Commit and push the metadata edit:

```powershell
git add dist/index.html
git commit -m "Update metadata for custom domain"
git push
```

The GitHub Actions workflow deploys this push automatically. Watch the run at https://github.com/Bigblackmara/flora-bloom/actions, then check the page source for the new canonical URL and share the site once in a fresh chat to check the link preview. Existing WhatsApp chats may keep an older cached preview.

## 7. Day-to-day editing checklist (Pages CMS)

### Rules that prevent most problems

- Use Pages CMS for copy, prices, stock, photos, and store settings. Never edit code for those changes.
- Never change an existing product's `id`.
- Do not use emoji in product names.
- For a temporary stock-out, switch **In stock** off. Do not delete the product.
- Save each product or settings form after editing, then refresh the live site in a private tab or with a hard refresh.
- A blank price is valid. Enter a price only when it is ready to be shown publicly.

### Add a product

1. Open **Media** and upload the product photo first. Use a lowercase kebab-case file name such as `rose-coupe-candle.webp`. Wait for the upload to finish.
2. Open **Products** and add a new item.
3. Fill in **Product name** (no emoji), **Product ID** (unique lowercase letters, numbers, and hyphens, for example `rose-coupe-candle`), and **Category** (one of the six allowed values, including `Handmade Soaps`).
4. Leave **Price (INR)** blank if the price should show as **Price on WhatsApp**, or enter digits only. Choose **In stock**, an optional **Badge**, the photo in **Product photo**, and fill in scent notes, size/burn time, description, and **How to Care For It** as needed.
5. Click **Save**. Refresh the live site and check the card, filter pill, quick view, Add to Bag, and the product's WhatsApp message.

### Edit a product's care tip

- Leave **How to Care For It (optional)** blank on a product to use the automatic quick-view tip: soap tip for a category containing `soap`, wax-sachet tip for a product name containing `sachet`, otherwise the candle tip.
- To show special instructions for one product, type them in **How to Care For It (optional)** and click **Save**. Your text replaces the automatic tip exactly as written (line breaks are kept; HTML is shown as plain text, not run).
- To change the automatic tips for all products, edit **Default candle care tip**, **Default soap care tip**, or **Default wax sachet care tip** in **Store Settings**. Clearing a field restores the built-in default.

### Change or add a price

1. Open **Products**, open the piece, and enter a positive number in **Price (INR)**, for example `749`. Use digits only; no currency symbol, commas, or text.
2. Click **Save**.
3. Blank (or `0`) shows **Price on WhatsApp** on the card, in quick view, and in the bag. A number shows the formatted INR price and updates bag line totals and order messages.
4. Products without a price show **Price on WhatsApp**. Enter prices whenever they are ready; no code change is needed. If the price still looks unchanged, confirm the GitHub commit, deployment, and browser refresh (see Troubleshooting).

### Mark a product sold out or available again

1. Open **Products**, open the piece, and switch **In stock** off. Click **Save**.
2. The card shows the **Sold Out** badge (replacing any custom badge until restocked), the photo is dimmed, Add to Bag is disabled, and the card and quick-view WhatsApp action changes to **Ask When Back in Stock**. An existing bag stops counting that item while it is out of stock. The product remains visible and keeps its ID.
3. To restock it, switch **In stock** on and click **Save**. The custom badge, Add to Bag, and **Order on WhatsApp** return.

### Add or replace a product photo

- Recommended format: 4:5 portrait, longest edge no more than 1000 px, file size under about 200 KB, WebP preferred.
- Use lowercase kebab-case file names with no spaces. Upload in **Media**, then open the product, choose the file in **Product photo**, and click **Save**.
- Product photos belong only in the media library / `dist/assets/products/`. Do not place product photos in other folders. Pages CMS stores uploads in `dist/assets/products/` and references them as `/assets/products/<file>`.
- Existing product photo file names were generated for the current products. Uploading a new photo and picking it in the product works without renaming existing files. For a new photo, a new kebab-case name such as `rose-coupe-candle-2.webp` is simplest. Leave an unused old photo in place or remove it from Media only after confirming no product still uses it.

### Edit store settings

1. Open **Store Settings**, make changes, and click **Save**.
2. Branding, announcement bar, headline, subheading, and bulk-order message update on the next page load as described in Section 2. Check the homepage on mobile after changing hero text.
3. WhatsApp number: use digits only with country code, no `+`, spaces, or dashes. Current: `917357321928`. After changing it, test a product button, the bag button, and the bulk gifting button.
4. Instagram handle: keep the `@`. If it is blank, the Instagram link is hidden.
5. Homepage headline: press Enter to create a new headline line; wrap words in `*asterisks*` for the gold italic accent, for example `starts with a *match.*`. Do not use HTML tags.
6. Bulk order message: edit the pre-filled text for the Bulk & Custom Gifting button. Keep blank lines if you want the Occasion / Quantity / Delivery city prompts spaced apart.
7. Default care tips: **Default candle care tip**, **Default soap care tip**, and **Default wax sachet care tip** control the automatic quick-view text for products without their own **How to Care For It** text. Clearing a field restores the built-in tip. The soap tip is chosen when the category contains `soap`; the sachet tip is chosen when the product name contains `sachet`; every other product gets the candle tip. A product's own care text always wins.

### After every change

- Refresh the live site (not just Pages CMS) and check the change on a phone-sized window.
- For price or stock changes, tap the product's WhatsApp button and confirm the pre-filled message is correct.
- For photo changes, confirm the new photo appears and the old one is not cached.

## 8. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Site still shows old text, price, or stock after Save | Save was not committed; the GitHub Actions deploy failed or is still running; browser cached the old page; or the wrong branch/project is being viewed | Hard-refresh (Ctrl+F5) or open a private window. Check GitHub for the latest commit on `main`, then open the repository's Actions tab and confirm the `Deploy to Cloudflare Pages` run succeeded. Open Cloudflare Pages > `flora-bloom` > Deployments to confirm the new production deployment is active. If the workflow failed, inspect its log or run the manual Wrangler fallback in Step 3. |
| Price still says **Price on WhatsApp** | Price is blank, `0`, or not a positive number; the change was not deployed; the page or tab is stale; or the bag contains another unpriced item | Enter digits only, for example `749` (no symbol, commas, or text), Save, and confirm `priceINR` in GitHub's `dist/data/catalog.json` is `749` (not `null`, `0`, or `""`). Check the latest deployment, then refresh. A mixed bag shows a priced subtotal plus **Price on WhatsApp** if any item is unpriced. |
| Product photo is broken or missing | Photo was not fully uploaded; it was not selected in **Product photo**; the image path is wrong or has different capitalization; the file is outside `dist/assets/products/`; or the deploy is pending | Upload the photo in **Media**, open the product, choose it in **Product photo**, and Save. The `image` value must be `/assets/products/<file>` and that file must exist in `dist/assets/products/` on GitHub. Use kebab-case WebP, 4:5, max 1000 px on the longest edge, under about 200 KB. Refresh after the new deployment finishes. |
| WhatsApp opens the wrong chat or shows an invalid number | `whatsappNumber` has the wrong digits or is missing the country code; the old Settings value is still cached/deployed; or the page is stale | In **Store Settings**, set `whatsappNumber` to digits only with country code, no `+`, spaces, or dashes, for example `917357321928`. Save, check that `dist/data/settings.json` on GitHub has the same digits, wait for deployment, refresh, and test a product button, the bag button, and the bulk gifting button. |
| `.in` domain does not resolve, cannot be attached, or HTTPS stays pending | Registrar account or KYC is incomplete; domain registration is still processing; DNS records are missing or still propagating; the domain is still attached to the old Pages project; or the certificate is still being issued | Complete registrar KYC/account activation and confirm the domain is active. In Cloudflare Pages > project > Custom domains, check the domain status and add the exact DNS record shown. Make sure only the intended Pages project holds the domain. Wait for DNS and certificate issuance, and keep using the `*.pages.dev` URL until it is active. |
| Pages CMS does not show Products or Store Settings | Repository is private on the free tier; `.pages.yml` is missing or not at the repository root; or Pages CMS is connected to the wrong repo/branch | Make the repository public, confirm `.pages.yml` is at the root of `main`, then remove and re-add the repository in Pages CMS. |
| Client cannot sign in or see the repo in Pages CMS | Invite was not accepted; the client signed in with a different GitHub account; or the repo is private | Accept the invite email using the invited GitHub account, resend the invite if needed, and sign in at https://app.pagescms.org with that same account. |
| Manual deploy wiped out newer CMS edits | Local `dist/` was behind GitHub when Wrangler uploaded it | In `flora-bloom\`, run `git pull --ff-only`, then rerun the Wrangler deploy command. Prevent this by letting the GitHub Actions workflow publish (push to `main`) instead of running local manual uploads. |
| New Pages project shows the old site or a domain error | The custom domain is assigned to a different Pages project, or the old link is still being shared | Attach the custom domain to the project that should serve production and remove it from any other project. Share the project's `*.pages.dev` address until the domain is active. Do not assign the same domain to two Pages projects. |
| `git push` is rejected because the remote has work | The GitHub repository was created with a README, license, or other initial file, or another commit already exists on the remote | For a first push, it is simplest to create a new empty GitHub repository. Otherwise fetch and reconcile histories with a developer before pushing. |

## 9. Security and operations notes

- **Never commit secrets.** Do not put Cloudflare API tokens, GitHub personal access tokens, passwords, `.env` files, private keys, or customer data in the repository, docs, screenshots, or chat messages. The GitHub Actions workflow authenticates with repository secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`); those values must stay in GitHub Secrets and never be committed, pasted into docs, or shared in chat. Pages CMS uses GitHub authorization.
- `.gitignore` ignores local audit output, dependencies, environment files (`.env`, `.env.*`), logs, and local Wrangler/Pages state. Do not force-add ignored files. Never place credentials in a Git remote URL.
- If Git or GitHub asks for a token, use browser sign-in, Git Credential Manager, or a fine-grained token kept in the operating system credential store. Do not paste tokens into files or share them on WhatsApp.
- **The GitHub repository is public.** Everything in `dist/` and `.pages.yml` is visible to anyone. That is normal for a public marketing site and exposes only business information (brand copy, catalog, prices, business WhatsApp number, Instagram handle). Do not add order logs, customer phone numbers, internal notes, or any private data.
- **The site has no backend.** Orders arrive in WhatsApp, and the order bag lives only in the visitor's browser. There are no customer accounts or payment details on the site.
- **Limit access.** Invite the client with their own GitHub account; do not share a single login. Enable two-factor authentication on GitHub, Cloudflare, and the domain registrar. Remove GitHub or Pages CMS access when someone no longer needs it.
- **Recovery.** Every Pages CMS save is a Git commit, and the GitHub Actions run for that commit deploys the site, so the history shows what went live. A developer can inspect or revert a mistaken change through Git history; keeping the repository on GitHub is the backup.

## 10. Hand-off checklist

- [x] GitHub repository is public at https://github.com/Bigblackmara/flora-bloom and `main` contains `.pages.yml`, `dist/`, and all 24 product photos.
- [ ] Pages CMS is connected to the repository and branch `main`; the client invite has been accepted.
- [x] The GitHub repository is public and the `Deploy to Cloudflare Pages` workflow deploys every push to `main` into the `flora-bloom` Pages project (framework `None`, no build step, `dist/` uploaded as-is); repository secrets are configured.
- [ ] Custom domain is attached to the production project, HTTPS is active, and the six URL references in `dist/index.html` use the final URL.
- [ ] A test edit in Pages CMS committed to GitHub and appeared on the live site (auto-deploy path: GitHub Actions -> Cloudflare Pages).
- [ ] Product, bag, bulk gifting, and sold-out WhatsApp links open the correct chat (+91 73573 21928) with sensible pre-filled messages.
- [ ] `CLIENT_HOWTO.txt` has been sent to the owner after the Pages CMS invite.
