# HyperSearch Mining Studio — handover

Updated: 2026-12-02

## Purpose
HyperSearch is a public RU/EN portal for discovering early cryptocurrency projects, CPU/GPU and SOLO mining, nodes, testnets, airdrops, listings and crypto news. Prioritize opportunities before exchange listing, especially Tenrai (TRAI). Never equate a new repository with a verified mineable coin.

## Production
- https://murdilimax.com/
- Radar: https://murdilimax.com/radar.html
- Account: https://murdilimax.com/account.html
- GitHub: virus53111/dogizen
- Production branch: release/murdilimax-unified-20261123
- Application root: dating-site/hypersearch/
- Render service: murdilimax-unified, srv-dc22e9ivcj2c73a1oajg
- Neon project: hypersearch-mining, misty-star-16405594
- Original Hatchable project qubic-hypersearch is retained; production now runs directly on Render, not a proxy.
- Do not delete unrelated projects or expose credentials.

## Current implementation
Express/Node, PostgreSQL, static RU/EN pages, mining catalog and calculator, personal email/password accounts, saved public wallet addresses, RSS and GitHub radar. Latest configured radar: 27 channels; previous measured result 19/24 working. New channels not yet verified. Radar refresh runs on server startup and hourly while Render is awake. Free Render can sleep; continuous updates are not guaranteed. Account registration and wallet synchronization need end-to-end testing. Google OAuth and password recovery are not implemented. English tools are only partially translated.

## Owner priorities
No further admin panel development. Keep privileged endpoints closed to ordinary users. Prefer free services; no paid subscriptions without explicit approval. Never collect private keys or seed phrases. Mining requires explicit local user consent, no hidden or remote automatic mining. Hardware reference: Ryzen 5 2600, RTX 3060 12 GB, RAM 32 GB.

## Next tasks
Verify new radar channels and deployments; enrich early project candidates with source-backed algorithm, network status, hardware, miner release, pool/SOLO and listing evidence. Distinguish unknown from verified. Improve airdrop and listing coverage, bilingual interface, Google sign-in and account synchronization. Keep a dated record of actual tests and unresolved issues. Do not claim completion based only on commits.

## Continue in another chat
Read this file and inspect the current production branch and deployment before changing anything. Continue the existing project rather than starting a new one. Do not assume chat memory is available.

## Deferred task for ChatGPT Work — 2026-12-02
Owner explicitly deferred manual scheduler setup. Work should configure the existing GitHub Actions workflow on main (.github/workflows/hypersearch-radar.yml), using repository secret HYPERSEARCH_DATABASE_URL from Neon project misty-star-16405594 and variable HYPERSEARCH_RADAR_ENABLED=true. Never print or commit credentials. Prefer a least-privilege database role for radar tables. Verify radar-worker.js against actual refresh response, run workflow manually, inspect logs and database freshness, then avoid duplicate radar refreshes on Render. Keep free services only. Current verified source count: 21/27. Existing Render scheduler remains active; independent workflow is not enabled. Do not ask owner to perform manual setup again unless essential.

## Owner-directed pivot — 2026-12-02
Public homepage pivot to HyperSearch Pool (CPAY), RU/EN; preserve existing portal code and data for rollback. Planned operator fee 2%, not active. See pool-deployment/README.md. External browser mining uses user consent and earns no HyperSearch commission. No pool host, configured fee wallet, or verified payouts yet. No paid services authorized.

## Onchain terminal — 2026-12-03
Home now uses GeckoTerminal new/trending pools and hourly OHLCV, DEX Screener search, GoPlus risk lookup, six chains. Market feed limited to provider sample; no guarantee of scam detection. API caches and bounds upstream requests. External swap links only; internal Buy/Sell disabled, proposed fee 0.3% not collected. No new credentials, no funds, no paid services. Before live trades, verify integration terms, legal requirements and fee recipient; test quotes, approvals, transaction simulation and fee receipt on appropriate test environment. Preserve existing mining portal via pool.html and prior code. Deployment and upstream behavior require verification.

## Quote preview — 2026-12-03
Previous DEX terminal confirmed live on domain; search API returned data, GeckoTerminal new feed returned 503. Added labeled DEX Screener profiles/boosts fallback (not equivalent to new/trending pools). Added public read-only swap estimates via Jupiter V2 order without taker and 0x allowance-holder price; no transactions, signing, or approvals. Optional MetaMask-compatible / Phantom injected wallet address connection. Operator fee parameters 30 bps require locally configured DEX_FEE_WALLET for EVM and JUPITER_REFERRAL_ACCOUNT for Solana; ZEROX_API_KEY required, JUPITER_API_KEY optional subject to limits. No credentials configured or funds collected. Token decimals UX, legal review, provider terms, end-to-end testing and transaction validation remain prerequisites to trading. Never commit secrets.

## Market reliability / fee configuration — 2026-12-03
Live quote test returned 689556 USDC base units for 0.01 SOL, no transaction. Render has EVM fee wallet and Solana owner wallet; Jupiter referral account and 0x key still required. Jupiter order referral fee corrected to 50 bps, estimated operator share 40 bps. Added Jupiter token-level recent/trending feed for Solana/all fallback scope, token metadata lookup, explicit token-wide labels and public boolean fee readiness (no secret values), fixed quote button state. No live trades enabled. No paid services. Verify deployed endpoints and coverage; do not imply all-chain coverage for Solana feed.

## Mobile-first redesign — 2026-12-03
Rebuilt bilingual terminal with original compact mobile layout, bottom navigation, token images from whitelisted HTTPS provider CDNs with initial fallback, selected token metrics/price changes, quick buy/sell quote controls. On narrow screens less important table columns move to token detail. Fixed decimal display formatting. No wallet signing or real swaps; external exchange link only, no commission yet. Visual/browser testing and provider coverage still need verification.

## Mobile app navigation / watchlist — 2026-12-03
Version 4 deployment verified live, both languages and Solana API with real icons, fee status showed EVM recipient set but no API key; Solana owner set but no referral. Added separate mobile Market/Token/Swap views, local watchlist with snapshot labeling, provider-reported links and audit fields, and optional official Jupiter Plugin modal per docs. Plugin requires DEX_LIVE_SWAPS=true plus actual JUPITER_REFERRAL_ACCOUNT; neither was configured. Do not enable until legal review, provider terms, referral setup and end-to-end testing, including fee receipt. No signing or transactions tested. No paid services. Mobile visual testing still pending; container has no public internet.

## 0x quote verification — 2026-12-03
Render key configuration confirmed live; public indicative 0x BSC quote for 0.01 BNB returned 5.401534746518058720 USDT and integrator fee 0.016277854585187538 USDT (no transaction). Added read-only ERC-20 precision lookup, blocked sell estimation when precision unknown, quick buy amount controls, explicit minimum output and fee breakdown. No live swaps, approvals or signing enabled. Jupiter referral account still missing. Validate current build, provider RPC and fee details before real trading. No paid services.

## BNB transaction preflight — 2026-12-03
Version 6 live; read-only BSC USDT decimals endpoint returned 18; fee status confirmed 0x key + recipient configured. Added POST /api/swap-check to request firm 0x quote for connected wallet and report balance, allowance, simulation, expected target, fee, slippage validation. No calldata exposed; no allowance requests, signatures or broadcasts. BSC only, maximum 1% preflight slippage. Client invalidates quotes when account or chain changes; supports injected Solflare in addition to Phantom. End-to-end test still required, execution disabled. Jupiter referral deferred due to insufficient SOL. No paid services.

## Chart and trade access fixes — 2026-12-03
User mobile screenshots showed missing chart and disabled Jupiter. Added selectable 1m/5m/15m/1h candles, token-to-pool resolution, verified pool embed fallback, no fabricated candles. Official Jupiter plugin available without referral fee, with explicit disclosure; external PancakeSwap and Uniswap links prefill token direction, no HyperSearch fee on these external trades. Native 0x execution remains disabled pending security and compliance review. No wallet signatures or transactions performed. Verify live chart responses and actual plugin opening on mobile wallet browser.

## Token icon recovery — 2026-12-03
Live all-chain GeckoTerminal feed returned 20 rows with no images, Solana Jupiter had icons. Added batched exact-address Jupiter enrichment for Solana, DEX Screener enrichment for EVM, positive icon cache with 24h expiry, safe host allowlist and initials fallback. Bumped all HTML asset query versions to v9 (previous version bump failed). No trade logic modified. Validate live icon coverage after deploy; upstream may omit logos.

## Logo persistence — 2026-12-03
Live v9 feed sample: all-chain 19 image URLs, Solana 28/30. v9 removed remembered URLs after any image failure; v10 retains successfully loaded addresses across refresh/reload in bounded localStorage, merges prior same-address images on feed refresh, tries same-origin raster-only proxy on direct image failure, then old URL. Proxy uses fixed HTTPS host allowlist, no redirects, validates image signature, 512 KiB response limit, 12 MiB memory cache and 10 concurrent requests. Jupiter feed now enriched for missing logos including DEX Screener exact Solana token matches. Trade logic unchanged. Verify browser image rendering and API after publication.

## Production check and chart pool lookup — 2026-12-03

The RU homepage and /en-index.html served v10. The Solana and all-network API samples each returned 30 rows with icon URLs. A sampled Solana chart returned pool_not_found. The chart lookup now accepts exact quote-side matches when no base-side pool is available. The DEX Screener embed remains limited to base-side matches so it displays the selected asset. A local fixture verified quote-side resolution and candle output. This change has not been published.

The public swap status confirmed EVM key and recipient configuration with 30 bps proposed, Solana owner configuration without a referral account, and native trading disabled. No transaction or fee receipt was verified.

## Murdilimax terminal v11 — 2026-12-03

The RU and EN terminal now use the Murdilimax brand, a new market icon, and a lightweight CSS radar illustration. GeckoTerminal attempts a second page and deduplicates pools. When the all-networks feed falls back to DEX Screener, it also attempts to include Jupiter Solana tokens and labels the sources. Jupiter trading remains available without a Murdilimax fee while referral configuration is absent. Native 0x execution and on-chain fee receipt still require verification.

On production, both v11 pages loaded. During the check, EVM trending feeds returned HTTP 503 and all networks fell back to Jupiter. A second EVM fallback uses the Uniswap default token list for addresses, then reads actual DEX Screener market data in bounded per-chain batches. It selects the deepest reported pool per tracked token and labels the results as listed tokens.

## Market ranking and chart volume — v13

The RU/EN market tables can rank their current provider sample by positive or negative price change, 24-hour volume, liquidity, market cap, age and 24-hour transaction count. The change column and gainer/loser ranking follow the selected 5m, 1h, 6h or 24h period. Unknown scores are sorted last, and the volume filter works alongside the existing liquidity filter. Charts support 4h and daily candles and draw provider-reported volume when available.

## Market radar — v14

The RU/EN terminal adds funding rates from Binance and Bybit, Bybit listing announcements, one-hour price movements in the loaded market sample, same-contract DEX pool price comparisons, and recent on-chain buys/sells. Prices in the pool comparison omit fee and slippage estimates. Trade direction is derived from the exact selected token address. The dedicated API bounds cache entries, upstream requests and returned rows. Each panel can show unavailable data independently. Validate provider reachability from production because exchange endpoints can vary by region.

Production served Bybit funding and listing announcements. Binance funding and server-side DEX queries were unavailable during the check. The terminal now retries DEX pair and trade data directly from the browser using the same address validation and transformations as the server. Both public providers returned usable data with cross-origin access enabled during testing.

## Exchange cards and automatic risk checks — v16

Funding uses independently loaded Binance, Bybit, Gate, OKX and Hyperliquid sources. Listing announcements combine Bybit and OKX, with exchange cards and publication timestamps. New pairs in the terminal require a reported pool age of 24 hours or less. Opening a token checks GoPlus automatically and shows a badge for reported trading restrictions, contract permissions, no critical flag among the checked fields, or unavailable data. The desktop and mobile navigation include a Home link.

## Terminal speed and search metadata — v17

Removed the third-party chart frame, external chart link and DEX Screener API dependency from the terminal. Market and pool data use GeckoTerminal and Jupiter. The native canvas draws provider candles or aggregates observed recent trades as partial history. Chart requests start near the viewport and superseded requests are cancelled. Market data uses short request deadlines and a labeled session snapshot, and versioned static assets use long browser caching. Both language pages have reciprocal hreflang, self-canonicals, social metadata, structured data and short visible descriptions of available tools.

## Candlestick recovery — v18

The chart defaults to one hour and loads immediately on explicit token selection. The server can resolve token-level rows to pools using a second independent public provider and fetch pool candles if the primary provider fails. Sub-hour requests preserve the actual returned interval on screen if only hourly candles are available. Four-hour fallback candles aggregate observed hourly buckets. Empty results provide a retry action and never fabricate price history.

v19 aggregates daily fallback from the same hourly history and tries an independently matched pool when the token-level primary pool lacks fallback history. After showing hourly fallback, the browser checks whether it can upgrade to the requested short interval using the resolved pool.

## Interactive native chart — v20

The chart supports mouse wheel zoom, pointer dragging, two-finger pinch and buttons for zooming, panning and reset. Keyboard shortcuts work when the chart has focus. Optional overlays include SMA 20, EMA 9, volume and markers for actual recent pool buys and sells. Trade markers are fetched only when enabled and are mapped to the displayed timeframe. Desktop pointer movement shows OHLC for the candle under the cursor.

## Stable chart snapshots — v21

The chart API stores successful real candle responses in bounded memory and in the dedicated PostgreSQL chart cache. Valid prior data can be returned with its observation timestamp during upstream failure, while one refresh per key runs in the background. Results are merged only for the same pool and actual interval. The browser also saves a bounded set of recent charts, labels old snapshots, refreshes the visible chart periodically, and preserves zoom on same-series updates. Automatic market refresh no longer switches the selected pair.

## Pool coverage and token images — v23

The market accepts the GeckoTerminal asset CDN. Missing images are filled in the background by exact token address using GeckoTerminal batch metadata and Jupiter for Solana. An unverified or absent image has a clearly marked initials avatar. For token-level data, the chart now also tests the supplied pool identifier against pool metadata before using it. When a chart has no verified history the user can search for and open another pool of the same token.

### 2026-12-04 — Cat Trade paper terminal

The existing HyperSearch application serves the RU/EN terminal at /trade/ and the public candles endpoint at /api/cat-market. The DEX remains at the existing routes. Its pre-change state is preserved in backup/hypersearch-dex-20261204 at 150e15e81bafda5bd4e459174b54390e84fec03b. The terminal serves its locally installed TradingView chart bundle. Market data uses fixed public endpoints for BTC, ETH and SOL versus USDT. Binance and Bybit have optional public candlestick WebSockets with reconnect and REST fallback. Bitget and MEXC use REST. Unsupported intervals show as disabled.

The paper account starts with 10,000 virtual USDT and is stored in this browser. The market-order simulator has fixed per-side fees and slippage, weighted entry and partial closes. Long and short simulations use spot reference prices and simplified leveraged P&L without funding, maintenance margin or liquidation. Positions on another exchange or pair require selecting that market to mark or close them. No exchange keys or authenticated exchange routes are involved. Stage 1 still lacks the full indicator library, user presets, and 5/15/30s candle generation. Authentication, private exchange reads and testnet execution are later milestones.

Pre-launch jurisdiction review: Latvijas Banka lists execution of crypto-asset orders for clients as a licensed service under MiCA. A server transmitting instructions with customer API keys warrants assessing execution and reception/transmission under the actual architecture even if assets stay on exchange. Financial instruments, including qualifying crypto derivatives, require separate MiFID II and Latvian Financial Instrument Market Law analysis. GDPR assessment must cover controller/processor roles, legal basis, minimisation and retention, user rights, and security and privacy by design before identity and exchange-account processing. Sources: https://www.bank.lv/en/operational-areas/licensing/crypto-asset/crypto-asset-service-providers , https://www.bank.lv/en/operational-areas/licensing/financial-instrument-market/investment-service-providers , https://eur-lex.europa.eu/eli/reg/2016/679 . Obtain jurisdiction-specific confirmation and explicit owner approval before activating live execution.

Broker models reviewed: Binance Link eligibility depends on account attribution and Link ID (https://www.binance.com/en-AU/support/faq/detail/a78a065d0c4846aaa1af474d8e712ab9). MEXC documents API broker orders using approved Broker ID plus customer API key (https://www.mexc.com/api-docs/broker/mexc-broker-introduction). Bybit uses assigned Broker ID with order attribution and programme conditions (https://www.bybit.com/en/help-center/article/FAQ-API-Brokers-Program). Bitget uses an issued API channel code (https://www.bitget.com/support/articles/12560603831454). Ordinary API key connection earns no automatic rebate. Existing-account eligibility, customer jurisdiction, products and distributions require confirmation under each programme agreement. No billing integration was added.

Cat Trade is now served directly at / on the production domain. /trade/ remains an entry point and the previous DEX is available at /dex/ (RU) and /en-index.html (EN).

Paper P&L now tracks each opening fill at its original simulated execution price. Partial closes allocate quantity and fees proportionally across entries. Positions saved before this update retain their recorded average as a historical entry. Account-wide realized profit comes from the ledger balance and holds, so truncating displayed history does not affect the total. Open and total P&L require fresh quotes for every open market.

The selected market has direct market-close controls above the chart and individual market-close controls in the entry table. Binance and Bybit stream matched trades separately from candles, driving the selected market quote and net P&L. Bitget and MEXC retain REST updates. Older entries without recorded individual margin receive a proportional allocation of existing position margin when first changed.

Market recovery keeps a labeled last chart, opens public sockets without waiting for historical REST data, and retries history with bounded backoff. Binance history can fall back to the same exchange's public market-data host from the browser. Background tabs suspend their selected-market polling and socket and reconnect on return. Incremental REST windows and throttled quote rendering reduce updates. Render Free can still delay the initial HTML response on a cold instance.
