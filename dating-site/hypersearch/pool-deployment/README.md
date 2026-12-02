# HyperSearch Pool — CPAY
Status: preparation, 2026-12-02. No live HyperSearch mining endpoint, no verified pool payout and no owner revenue yet.

## Public website
RU index and EN index focus on CPAY. The old portal source and account/radar endpoints remain in the repository; no destructive database changes. The external browser miner requires an explicit checkbox and a click; its own wallet and pool are selected by the user. No HyperSearch commission on the external route.

## Actual pool architecture
Official open source: https://github.com/cryptix-network/cryptix-pool-miningcore (upstream config.json, inspect current revision before building).
Linux host running synchronized CPAY node, local wallet daemon and PostgreSQL. Render Free remains only the public HTTP frontend; it is not an always-on Stratum host. Do not run mining workloads on free hosting without provider permission.
Miningcore rewardRecipients type op percentage 2 directs the configured portion of block rewards to the operator's fee wallet; verify actual payout handler on pinned version. PPLNS allocation 98% before other costs. No fees hidden from miners.
Browser route requires compatible WebSocket/Stratum transport. Verify actual official miner custom endpoint support and gateway protocol. Do not claim compatibility based on UI alone. Native clients use Stratum.

## Prepare locally
1. Pin and build official Miningcore per upstream instructions. Install the node and wallet daemon, synchronize and check chain health. Create separate pool/fee public CPAY addresses locally; use strong local wallet and DB passwords; never share seeds or keys. Initialize a separate pool PostgreSQL DB with upstream schema (not the existing portal DB).
2. Run make-config.mjs with the upstream config.json and private destination outside the repository. Provide CPAY_POOL_WALLET, CPAY_FEE_WALLET, POOL_DB_PASSWORD, CPAY_WALLET_PASSWORD as local environment variables. Script only generates a disabled config; it does not start mining.
3. Validate address checksums using upstream wallet software. Inspect settings and run private testnet / isolated pool validation using test funds; confirm share validation, duplicate handling, maturity, fee accounting and payout transaction reconciliation. Set actual ports, secure firewall, TLS and compatible browser gateway. Keep wallet RPC, PostgreSQL, admin API on localhost. Use separate low-balance payout wallet and offline backups.
4. Only after end-to-end testing enable pool and payouts; publish endpoint, actual fees and payout terms, verify with an opt-in browser and native miner. Verify live metrics before updating website status.
5. For revenue: confirm 2% fee reaches the owner's CPAY wallet, convert through markets only where legally available. Liquidity and profit are not guaranteed.

No purchases, token launch or presale were added.
