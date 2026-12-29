# Store & Keyword Analytics for Shopee

![Store & Keyword Analytics for Shopee](docs/banner.png)

A Chrome extension that analyzes the Shopee search, category, shop or product open in the current tab. It reads the data Shopee already sends to your browser and turns it into market, keyword, competitor, listing, review and history analytics in Chrome's side panel.

It works on every Shopee web store: Indonesia, Singapore, Malaysia, the Philippines, Thailand, Vietnam, Taiwan, Brazil, Mexico, Colombia and Chile. It needs no account or API key of its own, and keeps what it collects in your browser.

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Install](#install)
- [Usage](#usage)
- [Exports](#exports)
- [How it works](#how-it-works)
- [Permissions](#permissions)
- [Privacy](#privacy)
- [Limitations](#limitations)
- [Troubleshooting](#troubleshooting)
- [Project structure](#project-structure)
- [Development](#development)
- [Responsible use](#responsible-use)
- [Name and trademarks](#name-and-trademarks)
- [License](#license)

## Features

The panel adapts to the page you have open.

**Search results and categories**

- **Overview**: estimated sales in the last 30 days, units sold, median and average price with the middle half of prices, average rating, Mall, ad, discount, free shipping and new-listing shares, and how concentrated sales are. Standout products (best seller, most revenue, rising new product, most reviewed), sales by price band with the band that sells most per product, what sells (Mall vs other shops, discounted vs full price, free shipping, video and more), top products, listing age, ratings, where shops ship from, and brands.
- **Products**: every collected product with its position, ad and Mall badges, price, units sold, estimated revenue and rating. Search, filter (ads • not ads • Mall • discounted • free shipping • new • details loaded) and sort by position, sales, revenue, price, rating, ratings or newest. **Details** shows the original price, total sold, listing date and daily sales since then, likes, stock, brand, category and shop, plus the listing quality score, variations, specifications, photos, video and description once product details are loaded. Ads show the keyword the seller bid on.
- **Load product details** loads the product page details of the top 10, 20, 40 or 60 products in the list (description, variations, specifications, photos, video and category) without opening each product. The Overview then adds **Listing details**: average quality score, photos, variations, description length, video, hashtag and contact-detail shares, and how products sell by quality score.
- **Keywords**: keyword difficulty and opportunity scores, results on Shopee, first-page demand, revenue, median price and ad slots, what makes the keyword hard, the keywords sellers bid on, the words and phrases top-selling titles use, related searches, keyword history and a position finder for any shop or product.
- **Shops**: every shop in the results ranked by estimated revenue, with share of sales, products, best position, followers and rating.

**Shops**

- **Shop**: followers, products, rating split, chat reply rate and time, age and last activity, plus the shop's collected products: sales, revenue, best sellers, price bands, categories, new and sold-out products, listing details, and follower, rating and product history.

**Products**

- **Product**: price, sales in 30 days and all time, estimated revenue, rating, stock, likes, age and daily sales. A listing quality score with a checklist (title length, repeated words, capitals, symbols, brand, keyword coverage, words top sellers use, photos, video, description length, keyword in the description, hashtags, sizes and measurements, overused words, contact details, specifications, variations, rating, ratings, stock, discount and free shipping), ratings by stars, variations with price, stock and sales, the shop, specifications, the price against your last search, and price, sales, daily sales and stock history.
- **Description**: length, words and lines, which words of the title, the keyword and top sellers' titles it uses, hashtags, a warning for phone numbers, outside links and chat apps, the most used words with their share, and the full text.
- **Reviews**: reviews collected, average stars, negative share, text, photo and seller-reply shares, reviews by stars, reviews per month, variations bought, what buyers mention, what unhappy buyers mention, review tags, and every review with search, star and media filters and sorting.

**Everywhere**

- **Tracking**: one snapshot a day of every product, shop and search you open. Track any of them to keep its history for good, see changes since tracking began, open price, daily sales, follower, demand and difficulty charts, and see where tracked products and shops rank in tracked searches.
- **Tools**: a keyword finder that looks up Shopee's suggestions for a keyword followed by each letter and digit, the suggestions you saw while typing in Shopee's search box, a listing checker for any title and description, and a profit calculator with your own fee rates.
- **Load more pages** turns the result pages for you. **Load more reviews** turns the review pages.
- **Export** products, shops, reviews or keywords as CSV (opens in Excel or Google Sheets), or the whole report as JSON.
- Every chart has a table view, keyboard navigation and tooltips. Light and dark mode follow your system setting.

## Requirements

- Google Chrome 116 or newer.
- A Shopee account signed in on one of the supported stores.
- Node.js 20 or newer, only if you want to run the tests.

## Install

1. Get the code. Either clone it:

   ```bash
   git clone https://github.com/ashr-tech/shopee-chrome-extension.git
   ```

   or, on GitHub, click **Code** → **Download ZIP** and unzip it.

2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the folder that contains `manifest.json`.
5. Pin the extension, open a Shopee search, category, shop or product, and click the extension icon to open the side panel.

Tabs that were already open before installing are reached automatically. If the panel says **Reload this tab to start**, reload it once.

### Update

1. Run `git pull` in the folder, or download the ZIP again and replace the folder's contents.
2. Click the reload icon on the extension card in `chrome://extensions`.
3. Reload any open Shopee tabs.

## Usage

### Research a keyword

1. Search for the keyword on Shopee and open the panel. **Overview** sizes the market from the products Shopee loaded.
2. Pick **+1**, **+3**, **+5** or **+10 pages** and press **Load more pages** to collect more results. Press **Stop loading** to end early.
3. Open **Keywords** for difficulty, opportunity, the keywords sellers bid on and the words top-selling titles use.
4. Pick **10**, **20**, **40** or **60 products** and press **Load product details** to compare descriptions, photos, variations and quality scores. Press **Stop loading details** to end early.
5. Open **Shops** to see who wins the keyword, and **Products** to filter ads, Mall products or new listings.
6. Press **Track** to keep the keyword's demand and difficulty history, and see where tracked products and shops rank in it.

### Study a shop

Open the shop on Shopee. **Shop** shows its followers, ratings and chat replies straight away. Scroll through its products, or use **Load more pages**, to fill in sales, revenue, best sellers and categories.

### Check a product

Open the product on Shopee. **Product** scores the listing and lists what to fix. **Reviews** analyzes the reviews Shopee loaded: pick **+5**, **+10**, **+25** or **+50 pages** and press **Load more reviews** for more. Open a search for the product's keyword first, and the panel compares its price and title with that search.

### Find keywords and check listings

Open **Tools**:

- **Keyword finder**: type a keyword and press **Find keywords**. It looks up Shopee's suggestions for the keyword alone and followed by each letter a–z and digit 0–9, then lists them with **Export keywords CSV**.
- **Listing checker**: paste a title and description to score them before you publish.
- **Profit calculator**: enter your cost and Shopee's fee rates for your seller program to see the margin at any price.

Collected products, shops and reviews belong to the tab. Reloading the tab, or pressing **Clear**, starts over. Daily snapshots and your tracking list stay.

## Exports

Files are named `shopee-analytics-<page>-<contents>-<YYYYMMDD-HHmm>.<csv|json>`, for example `shopee-analytics-kemeja-flanel-products-20261229-1405.csv`.

CSV files are UTF-8 with a byte order mark, so Excel shows every language correctly. Text that starts with `=`, `+`, `-`, `@`, a tab or a line break is prefixed with `'`, so spreadsheets never run it as a formula. Times are in UTC, in ISO 8601 format. Prices are in the store's currency, for example `79000` for Rp79.000. Flags are `1` for yes and `0` for no; an empty cell means Shopee did not say.

### Products CSV

One row per collected product.

| Column | Contents |
| --- | --- |
| `position` | Position in the search or category results, starting at 1 |
| `is_ad` | `1` when Shopee served the result through its ads system |
| `organic_rank` | Position counting only results that are not ads |
| `ad_keyword` | The keyword the seller bid on, for keyword ads |
| `traffic_source` | Shopee's own code for where the result came from. On Shopee Indonesia in December 2026, `1` was organic, `2` a keyword ad, and `3` and `6` other ad placements |
| `item_id`, `shop_id`, `url` | The product, its shop and a link to it |
| `name`, `shop_name`, `location` | Product title, shop name and where the shop ships from |
| `currency`, `price`, `price_min`, `price_max` | Current price, and the range across variations |
| `price_before_discount`, `discount_percent` | Original price and discount |
| `monthly_sold` | Units sold in the last 30 days |
| `est_monthly_revenue` | `monthly_sold` × price, using the lowest price for a range |
| `total_sold` | Units sold since the listing went up |
| `rating`, `rating_count`, `likes` | Average stars, number of ratings and likes |
| `stock` | Stock, when Shopee shows it |
| `listed_at` | When the listing went up |
| `mall`, `preferred`, `free_shipping` | Shopee Mall shop, Star or Preferred seller, free shipping |
| `brand`, `category_id` | Brand and Shopee's category ID |
| `details_loaded` | `1` when the product page details were collected |
| `quality_score` | Listing quality score from 0 to 100, for products with details |
| `category_path` | Full category, such as `Pakaian Pria > Atasan > Kemeja` |
| `image_count`, `has_video` | Photos and video |
| `variation_groups`, `variation_count` | Variation names and options, such as `Warna: Hitam, Navy \| Ukuran: M, L`, and the number of combinations |
| `specifications` | Specification names and values, separated by `; ` |
| `description_length`, `description` | Description length in characters and its full text |

### Shops CSV

One row per shop in the results, ranked by estimated revenue: `rank`, `shop_id`, `username`, `name`, `url`, `mall`, `location`, `products` (collected), `monthly_sold`, `est_monthly_revenue`, `sales_share_percent`, `revenue_share_percent`, `average_price`, `best_position`, `followers` and `shop_rating`.

### Reviews CSV

One row per collected review: `review_id`, `item_key` (shop ID and item ID, as `shop.item`), `created_at`, `stars`, `author` (empty for anonymous reviews), `variation`, `likes`, `media_count`, `tags`, `seller_reply` and `text`.

### Keywords CSV

One row per keyword the keyword finder found: `keyword`, `words`, `found_with` (the lookup that returned it, such as `kemeja a`), `contains_seed` (`1` when it contains every word of your keyword) and `search_url`.

### JSON report

The whole report: `generatedAt`, `sourceUrl`, `country`, `route` (the page type), `listing` (keyword, sort and filters), `results` (every position with its ad details), `product`, `shop`, `market`, `keyword` (difficulty, opportunity, title words and keywords sellers bid on), `titleTerms`, `shops`, `productQuality`, `productDescription`, `reviews`, and every collected `items` and `ratings` entry.

## How it works

Shopee's web app loads its data as JSON from `/api/v4/` and `/api/v2/`. The extension reads those responses instead of the page's visible text, so it works in every Shopee language and gets exact values: item and shop IDs, prices, units sold in the last 30 days and all time, rating counts per star, listing dates, stock, ad slots, positions and more.

| Piece | File | Role |
| --- | --- | --- |
| Network hook | `src/injected/network-hook.js` | Runs in the page at `document_start` and forwards search, product, shop, recommendation, category and rating responses. Answers the keyword finder's suggestion lookups and the product detail lookups. |
| Content script | `src/content/` | Parses responses, keeps products, shops, result positions, reviews and suggestions in memory per tab, works out the current page, turns pages, looks up keywords and product details, answers the side panel. |
| Parsers | `src/shared/shopee/` | Item, shop, review, suggestion, category and result-list parsing, URL routing and the store list. Each value is read from several possible field names, because Shopee's responses differ between pages and change over time. |
| Analytics | `src/shared/analytics/` | Pure functions for the market, keyword, shop, review, description, listing quality, profit and history reports. |
| Service worker | `src/background/` | Opens the side panel from the toolbar icon, saves the daily snapshots and the tracking list, and runs the background window for **Load product details**. |
| Side panel | `src/sidepanel/` | Dashboard UI with SVG and HTML charts, no external libraries. |

**Load product details** first asks Shopee for each product's details from the open tab, the same request a product page makes. If Shopee does not answer the first few, it opens the products one after another in a minimized background window, collects what each product page loads and hands it back to your tab, then closes the window. Your search stays where it is.

**Load more pages** clicks Shopee's own next-page button. If it cannot find one, it moves the page number in the address forward the way the browser's back and forward buttons do. **Load more reviews** clicks the next-page button of the product's reviews.

### How the numbers are worked out

- **Ads** are the results Shopee serves through its ads system: in its data they carry an ad ID and usually a campaign ID, and keyword ads also name the keyword the seller bid on. Shopee does not always label these results on the page, so the panel can show far more ads than you see marked on Shopee. Searches where Shopee serves no ads show none.
- **Estimated revenue** is the units Shopee reports as sold in the last 30 days × today's price. For products with a price range it uses the lowest price.
- **Keyword difficulty** (0–100) comes from the top 20 organic results and the first page: median ratings (35%), median units sold (25%), Mall share (15%), average rating (15%) and ad share (10%). Below 30 is easy, below 50 medium, below 70 hard, and above that very hard.
- **Opportunity** (0–100) weighs first-page demand (60%) against how easy the keyword is (40%).
- **Daily sales** in history charts come from the change in a product's total sold between the days you opened it.
- **Listing quality** weighs each check that Shopee sent information for, so a missing description or specification list is skipped rather than counted against the listing.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `sidePanel` | Shows the dashboard in Chrome's side panel. |
| `storage` | Saves daily snapshots, the tracking list and panel preferences in `chrome.storage.local`, and keeps a **Load product details** run in `chrome.storage.session`. |
| `unlimitedStorage` | Lets the snapshot history grow past Chrome's default storage limit. |
| `scripting` | Reaches Shopee tabs that were already open when the extension was installed or updated, so they do not need a reload. |
| The 11 Shopee store sites | Reads the data Shopee sends to those pages. The extension runs nowhere else. |

## Privacy

- Collected data stays in your browser. The extension has no server and sends nothing to anyone but Shopee.
- Products, shops and reviews live only in the tab's memory and are cleared when the tab reloads or you press **Clear**.
- One snapshot a day of each product, shop and search you open, and your tracking list, preferences and profit calculator fees are stored in `chrome.storage.local`. The 500 most recently opened untracked items are kept; tracked items are kept until you stop tracking them. Removing the extension deletes them.
- The keyword finder asks Shopee for search suggestions from the open tab, the same requests Shopee's search box makes while you type. It makes 37 lookups per keyword, one every one to two seconds.
- **Load product details** asks Shopee for product details from the open tab, one product every few seconds. If it switches to a background window, that window opens each product page like a normal visit and closes when it is done.
- Both stop at once if Shopee asks you to check that you are not a robot.
- Product photos and shop pictures in the panel load from Shopee's image server.
- It runs only on Shopee's store sites listed in `manifest.json`.

## Limitations

- Only products and reviews that Shopee loads in the tab are analyzed. Use **Load more pages** or **Load more reviews**, or browse further, to collect more.
- Shopee shows prices and sales figures for what is on sale now. Estimated revenue does not account for vouchers, variations at other prices, returns or cancellations.
- Keyword difficulty, opportunity and positions describe the results Shopee showed you, which can depend on your location, account and search history.
- History snapshots for searches are saved only for searches sorted by relevance without filters, so days stay comparable.
- **Load more pages** stops after 5 minutes, or when no new page loads.
- **Load product details** takes a few seconds per product so Shopee does not mistake it for a bot, and stops if Shopee asks for a verification. Complete the check on Shopee and wait a while before loading more. Closing the background window stops it.
- Shopee hides exact stock on its pages, so stock is not collected. Exact total sales come from search results; a product page alone only shows a rounded number.
- Contact detail warnings look for phone numbers, web addresses and chat app names, so they can miss contact details written in words.
- The keyword finder needs Shopee to answer its suggestion lookups. If Shopee does not, the panel says so; the suggestions Shopee shows while you type in its search box are still collected.
- Shopee's fees differ by seller program, category and campaign, so the profit calculator uses the rates you enter.
- Shopee changes its internal data format from time to time. Parsing is isolated in `src/shared/shopee/` so it can be updated in one place.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| **Reload this tab to start** | The tab was open before the extension was installed or updated. Reload it once. |
| **Open Shopee in this tab** | The tab is not on a supported Shopee store. Open a search, category, shop or product on one of them. |
| **Waiting for search results** (or the category, shop or product) stays on | Shopee has not sent the data yet. Scroll a little, or reload the tab. |
| Stopped because Shopee asked to check that you are not a robot | Complete the check on Shopee, wait a while, then try again with fewer products or keywords. |
| Shopee did not send product details | Open one product to check that you are signed in, then try again. |
| Shopee did not answer these lookups | Type your keyword into Shopee's search box instead: the suggestions it shows are collected in **Tools**. |
| Far more ads than Shopee marks | Expected. Shopee labels few of the results it serves through ads. See [How the numbers are worked out](#how-the-numbers-are-worked-out). |
| Little history in **Tracking** | Snapshots are saved once a day when you open a product, shop or search, so history builds up from the first day you open it. Track it to keep it for good. |
| "Extension context invalidated" in the tab's console | The extension was reloaded while the tab was open. Reload the Shopee tab. |

## Project structure

```text
.
├── manifest.json              Extension manifest (Manifest V3)
├── icons/                     Toolbar and store icons
├── docs/                      Images for this README
├── src/
│   ├── injected/              Network hook that runs inside the Shopee page
│   ├── content/               Content script: collection, page turning, keyword finder, product details
│   ├── background/            Service worker and the background window for product details
│   ├── shared/
│   │   ├── shopee/            Response parsers, URL routing, store list
│   │   ├── analytics/         Market, keyword, shop, listing, review, profit and history reports
│   │   ├── collection/        Choosing products for Load product details
│   │   ├── export/            CSV writers
│   │   └── storage/           Snapshot history and product detail run stores
│   └── sidepanel/             Dashboard: views, charts, styles
└── tests/                     Unit tests and response fixtures
```

## Development

```bash
npm test
```

Runs the unit tests with Node's built-in test runner (Node 20 or newer, no dependencies). The fixtures in `tests/fixtures/` mirror the structure of Shopee's responses.

After changing files, click the reload icon on the extension card in `chrome://extensions`, then reload the Shopee tab.

Where to look when debugging:

- **Side panel**: right-click inside the panel and choose **Inspect**.
- **Service worker**: click **service worker** on the extension card in `chrome://extensions`.
- **Content script and network hook**: open DevTools on the Shopee tab.

Keep new lookups slow and few. Shopee asks for a verification when a tab sends many requests in a short time.

## Responsible use

Use the extension for your own market research at the pace of a person browsing. Follow Shopee's terms and the laws that apply to you, and do not use the code to collect Shopee data at scale or to sell that data.

## Name and trademarks

Shopee is a trademark of Sea Limited. This project is not affiliated with, endorsed by or sponsored by Shopee or Sea Limited.

The license lets you use, change and share the code, but not the names of its authors. The names Ashr Technology and its contributors may not be used to endorse or promote products built from this code without written permission.

## License

[BSD 3-Clause](LICENSE) • Copyright (c) 2026, Ashr Technology
