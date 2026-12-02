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
