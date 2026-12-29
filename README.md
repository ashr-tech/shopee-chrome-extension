# Store & Keyword Analytics for Shopee

A Chrome extension that analyzes the Shopee search, category, shop or product open in the current tab. It reads the data Shopee already sends to your browser and turns it into market, keyword, competitor, listing, review and history analytics in Chrome's side panel.

It works on every Shopee web store: Indonesia, Singapore, Malaysia, the Philippines, Thailand, Vietnam, Taiwan, Brazil, Mexico, Colombia and Chile.

## Features

The panel adapts to the page you have open.

**Search results and categories**

- **Overview**: estimated sales in the last 30 days, units sold, median and average price with the middle half of prices, average rating, Mall, ad, discount, free shipping and new-listing shares, and how concentrated sales are. Standout products (best seller, most revenue, rising new product, most reviewed), sales by price band with the band that sells most per product, what sells (Mall vs other shops, discounted vs full price, free shipping, video and more), top products, listing age, ratings, where shops ship from, and brands.
- **Products**: every collected product with its position, ad and Mall badges, price, units sold, estimated revenue and rating. Search, filter (ads • not ads • Mall • discounted • free shipping • new • details loaded) and sort by position, sales, revenue, price, rating, ratings or newest. **Details** shows the original price, total sold, listing date and daily sales since then, likes, stock, brand, category and shop, plus the listing quality score, variations, specifications, photos, video and description once product details are loaded.
- **Load product details** loads the product page details of the top 10, 20, 40 or 60 products in the list (description, variations, specifications, photos, video and category) without opening each product. The Overview then adds **Listing details**: average quality score, photos, variations, description length, video, hashtag and contact-detail shares, and how products sell by quality score.
- **Keywords**: keyword difficulty and opportunity scores, results on Shopee, first-page demand, revenue, median price and ad slots, what makes the keyword hard, the words and phrases top-selling titles use, related searches, keyword history and a position finder for any shop or product.
- **Shops**: every shop in the results ranked by estimated revenue, with share of sales, products, best position, followers and rating.

**Shops**

- **Shop**: followers, products, rating split, chat reply rate and time, age and last activity, plus the shop's collected products: sales, revenue, best sellers, price bands, categories, new and sold-out products, and follower, rating and product history.

**Products**

- **Product**: price, sales in 30 days and all time, estimated revenue, rating, stock, likes, age and daily sales. A listing quality score with a checklist (title length, repeated words, capitals, symbols, brand, keyword coverage, words top sellers use, photos, video, description length, keyword in the description, hashtags, sizes and measurements, overused words, contact details, specifications, variations, rating, ratings, stock, discount and free shipping), ratings by stars, variations with price, stock and sales, the shop, specifications, the price against your last search, and price, sales, daily sales and stock history.
- **Description**: length, words and lines, which words of the title, the keyword and top sellers' titles it uses, hashtags, a warning for phone numbers, outside links and chat apps, the most used words with their share, and the full text.
- **Reviews**: reviews collected, average stars, negative share, text, photo and seller-reply shares, reviews by stars, reviews per month, variations bought, what buyers mention, what unhappy buyers mention, review tags, and every review with search, star and media filters and sorting.

**Everywhere**

- **Tracking**: one snapshot a day of every product, shop and search you open. Track any of them to keep its history for good, see changes since tracking began, open price, daily sales, follower, demand and difficulty charts, and see where tracked products and shops rank in tracked searches.
- **Tools**: a keyword finder that looks up Shopee's suggestions for a keyword followed by each letter and digit, the suggestions you saw while typing in Shopee's search box, a listing checker for any title and description, and a profit calculator with your own fee rates.
- **Load more pages** turns the result pages for you. **Load more reviews** turns the review pages.
- **Export** products, shops, reviews or keywords as CSV (opens in Excel or Google Sheets), or the whole report as JSON. The products CSV marks ads with `is_ad`, names the keyword a seller bid on in `ad_keyword`, keeps Shopee's `traffic_source`, gives each organic result its `organic_rank`, and adds the quality score, category path, photos, video, variations, specifications and description of products whose details are loaded.
- Every chart has a table view, keyboard navigation and tooltips. Light and dark mode follow your system setting.

## Install

1. Open `chrome://extensions` in Chrome 116 or newer.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose this folder (the one that contains `manifest.json`).
4. Pin the extension, open a Shopee search, category, shop or product, and click the extension icon to open the side panel.

Tabs that were already open before installing are reached automatically. If the panel asks you to reload the tab, reload it once.

## How it works

Shopee's web app loads its data as JSON from `/api/v4/` and `/api/v2/`. The extension reads those responses instead of the page's visible text, so it works in every Shopee language and gets exact values: item and shop IDs, prices, units sold in the last 30 days and all time, rating counts per star, listing dates, stock, ad slots, positions and more.

| Piece | File | Role |
| --- | --- | --- |
| Network hook | `src/injected/network-hook.js` | Runs in the page at `document_start` and forwards search, product, shop, recommendation, category and rating responses. Answers the keyword finder's suggestion lookups. |
| Content script | `src/content/` | Parses responses, keeps products, shops, result positions, reviews and suggestions in memory per tab, works out the current page, turns pages and looks up keywords, answers the side panel. |
| Parsers | `src/shared/shopee/` | Item, shop, review, suggestion, category and result-list parsing, URL routing and the store list. Each value is read from several possible field names, because Shopee's responses differ between pages and change over time. |
| Analytics | `src/shared/analytics/` | Pure functions for the market, keyword, shop, review, listing quality, profit and history reports. |
| Service worker | `src/background/` | Opens the side panel from the toolbar icon and saves the daily snapshots and the tracking list. |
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

## Privacy

- Collected data stays in your browser. Products, shops and reviews live only in the tab's memory and are cleared when the tab reloads or you press **Clear**.
- One snapshot a day of each product, shop and search you open, and your tracking list, preferences and profit calculator fees are stored in `chrome.storage.local`. The 500 most recently opened untracked items are kept; tracked items are kept until you stop tracking them.
- The keyword finder asks Shopee for search suggestions from the open tab, the same requests Shopee's search box makes while you type. It makes 37 lookups per keyword, one every one to two seconds.
- **Load product details** asks Shopee for product details from the open tab, one product every few seconds, and the keyword finder makes about one lookup a second. Both stop at once if Shopee asks you to check that you are not a robot. If it switches to a background window, that window opens each product page like a normal visit and closes when it is done.
- Product photos and shop pictures in the panel load from Shopee's image server.
- It runs only on Shopee's store sites listed in `manifest.json`.

## Limitations

- Only products and reviews that Shopee loads in the tab are analyzed. Use **Load more pages** or **Load more reviews**, or browse further, to collect more.
- Shopee shows prices and sales figures for what is on sale now. Estimated revenue does not account for vouchers, variations at other prices, returns or cancellations.
- Keyword difficulty, opportunity and positions describe the results Shopee showed you, which can depend on your location, account and search history.
- History snapshots for searches are saved only for searches sorted by relevance without filters, so days stay comparable.
- **Load product details** takes a few seconds per product so Shopee does not mistake it for a bot, and stops if Shopee asks for a verification. Complete the check on Shopee and wait a while before loading more. Closing the background window stops it.
- Shopee hides exact stock on its pages, so stock is not collected. Exact total sales come from search results; a product page alone only shows a rounded number.
- Contact detail warnings look for phone numbers, web addresses and chat app names, so they can miss contact details written in words.
- The keyword finder needs Shopee to answer its suggestion lookups. If Shopee does not, the panel says so; the suggestions Shopee shows while you type in its search box are still collected.
- Shopee's fees differ by seller program, category and campaign, so the profit calculator uses the rates you enter.
- Shopee changes its internal data format from time to time. Parsing is isolated in `src/shared/shopee/` so it can be updated in one place.

## Development

```bash
npm test
```

Runs the unit tests with Node's built-in test runner (Node 20 or newer, no dependencies). The fixtures in `tests/fixtures/` mirror the structure of Shopee's responses.

After changing files, click the reload icon on the extension card in `chrome://extensions`, then reload the Shopee tab.
