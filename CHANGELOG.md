# Changelog

Releases are also on [GitHub](https://github.com/hyperwatch/hyperwatch/releases). Versions before 5.0.0 have no entry: see the git history.

## 5.11.0 (2026-12-07)

### Features

- Robot categories `user-triggered`, `security` and `webhook`, from the [robots database](https://github.com/hyperwatch/database): `user-triggered` for fetches a person asked for at that moment (GitHub Camo, Shields.io, Gmail's and Slack's image proxies), `security` for scanners (Censys, Shodan, Kaspersky…), `webhook` for webhook senders (Stripe, PayPal, Wise). An identity whose robots differ has a category per agent family: `Stripe` is `webhook` for its webhooks (`Stripe`) and `other` for its crawler (`Stripebot`). Applications that decide by category should handle the three new values. ([#809](https://github.com/hyperwatch/hyperwatch/pull/809), [#811](https://github.com/hyperwatch/hyperwatch/pull/811))

### Identities

- **Brave** (`Bravebot`, forward-confirmed `*.searchbot.brave.app`), **Telegram** (`TelegramBot`, forward-confirmed `*.ptr.telegram.org`), **Microsoft Teams** (`SkypeUriPreview`, Microsoft 365's endpoint sets 11 and 12, in a new list `microsoft-teams-ips` refreshed like the others) and Slack's image proxy (`Slack-ImgProxy`, by its EC2 hostname, as `Slackbot-LinkExpanding`). ([#808](https://github.com/hyperwatch/hyperwatch/pull/808))
- **4ort** and **Fastmail** by their Web Bot Auth signatures, whatever the user agent. Cloudflare Browser Rendering's signatures verify, without an identity: they don't say who sent the request. ([#793](https://github.com/hyperwatch/hyperwatch/pull/793))
- **Wise** by the webhook addresses it publishes (production and sandbox, `src/data/wise-ips.json`, copied by hand), instead of any hostname under `.eu-central-1.compute.amazonaws.com`, which any AWS customer in that region could have. ([#809](https://github.com/hyperwatch/hyperwatch/pull/809))
- **ibou**: `ibou-discovery` and `ibou-news` by their published list (`iboumedia-ips`); IbouBot, whose list is gone, by its forward-confirmed `.ibou.io` hostname only; `ibou-images` isn't identified (no list yet). ([#812](https://github.com/hyperwatch/hyperwatch/pull/812))
- Published ranges refreshed (ChatGPT-User, Google's user-triggered fetchers, Meta, Zscaler), Web Bot Auth keys (Naver, ChatGPT, Isonai) and robot categories: the three new ones as above, Brave and Polias `search-engine`, Telegram, Microsoft Teams and Flipboard `social-preview`. AntiClone's keys couldn't be fetched (HTTP 503) and are those of 5.10.0. ([#811](https://github.com/hyperwatch/hyperwatch/pull/811))

### Dependencies & tooling

- Dependabot bumps of `cross-spawn` (7.1.2), `@hyperwatch/useragent` (4.2.0), `@aws-sdk/client-s3` (3.1184.0), `lru-cache` (11.5.4), `ip-address` (10.7.7), `lint-staged` (17.6.3), `ws` (8.23.1), `eslint-plugin-n` (18.6.0), `@types/lodash` (4.17.28), `@types/node` (26.6.11), `eslint` (10.16.0). ([#790](https://github.com/hyperwatch/hyperwatch/pull/790), [#791](https://github.com/hyperwatch/hyperwatch/pull/791), [#792](https://github.com/hyperwatch/hyperwatch/pull/792), [#795](https://github.com/hyperwatch/hyperwatch/pull/795), [#796](https://github.com/hyperwatch/hyperwatch/pull/796), [#797](https://github.com/hyperwatch/hyperwatch/pull/797), [#798](https://github.com/hyperwatch/hyperwatch/pull/798), [#800](https://github.com/hyperwatch/hyperwatch/pull/800), [#801](https://github.com/hyperwatch/hyperwatch/pull/801), [#802](https://github.com/hyperwatch/hyperwatch/pull/802), [#803](https://github.com/hyperwatch/hyperwatch/pull/803), [#805](https://github.com/hyperwatch/hyperwatch/pull/805), [#806](https://github.com/hyperwatch/hyperwatch/pull/806), [#807](https://github.com/hyperwatch/hyperwatch/pull/807))
- The category tests take an identity that still has no robot file. ([#810](https://github.com/hyperwatch/hyperwatch/pull/810))

## 5.10.0 (2026-11-26)

### Features

- Aggregator names can have `/`: `registerAggregator('graphql/v1', …)` makes `/graphql`, `/graphql/v1` and `/graphql/v2` possible, which fits the navigation groups from 5.9.0. A name is now segments of letters, digits, `.`, `_` and `-` separated by `/`, and any other name (`a b`, `/a`, `a//b`) throws `Invalid aggregator name`. Names under a built-in page (`logs/x`, `history/main`…) are refused. A name with `/` is persisted as `persistence.safeName(name)` (`graphql_2f_v1`). Names without `/` keep their document. ([#786](https://github.com/hyperwatch/hyperwatch/pull/786))
- `GET /memory.json` shows what holds memory: `process.memoryUsage()`, the V8 heap and its spaces, and for each persisted aggregator and history buffer its entries, its limits (`gcSize`, ceiling, capacity) and its size at the latest load and dump. `?measure=1` also gives each document's current JSON size (this blocks the event loop like a dump). Documented under Persistence in `docs/configuration.md`. ([#782](https://github.com/hyperwatch/hyperwatch/pull/782))
- Less memory. Logs and aggregator entries share the values that repeat across them (agent, language, geoip, asn, cloudflare, signature) instead of each holding a copy: 14% less live heap on a production site. Each aggregator entry's speeds keep their windows in a compact array and create the 2xx/4xx speeds at their first hit: persisted aggregators take 18% less once loaded. Persistence documents and the JSON of entries don't change, and documents from earlier versions load. `Speed` no longer has `counters` and `sums` properties (`toJSON()` still gives them). ([#783](https://github.com/hyperwatch/hyperwatch/pull/783), [#784](https://github.com/hyperwatch/hyperwatch/pull/784))

### Identities

- **Polias** (`PoliasBot`, a German search engine), by its published list of addresses. ([#781](https://github.com/hyperwatch/hyperwatch/pull/781))
- Published ranges refreshed: ChatGPT-User (130 ranges added) and HaloBot (10 addresses removed). ([#787](https://github.com/hyperwatch/hyperwatch/pull/787))

### Dependencies & tooling

- Dependabot bumps of `lint-staged` (17.6.2), `@aws-sdk/client-s3` (3.1175.0). ([#779](https://github.com/hyperwatch/hyperwatch/pull/779), [#785](https://github.com/hyperwatch/hyperwatch/pull/785))

## 5.9.0 (2026-11-24)

### Features

- Logs get `route`, the route the request matched as the application declares it, in its framework's syntax (OpenTelemetry's `http.route`): `{ path, name? }`, for example `{ "path": "/v1/:collectiveSlug.json" }`. The Express input sets it by default, with the router's mount path in front (`/api/users/:id`); no `route` when no route matched (404s, static files). An application sets or overrides it with `req.hyperwatch.route` before the response ends (`{ name }` alone keeps the Express path, `null` means no route). Other inputs keep the `route` a log already has. Limits are in `docs/input.md`. ([#776](https://github.com/hyperwatch/hyperwatch/pull/776))
- `registerAggregator()` and `aggregatorView()` take `nav: { group, label }`: related sections show once in the top navigation, under the group's name, and a second line on their pages lists the members by label. Sections without a group are unchanged; `registerSection()` refuses a group named like another section or a built-in one. ([#775](https://github.com/hyperwatch/hyperwatch/pull/775))

### Fixes

- `stop()` closes the WebSocket clients of the live views and the live log responses, also when Hyperwatch is mounted in a host's own server: before, one open live view kept the host's `server.close()` from completing. A host only needs `await hyperwatch.stop()` before closing its own server. ([#768](https://github.com/hyperwatch/hyperwatch/pull/768))
- Requests signed with the `https://www.meta.com` key from Meta's own ranges (`meta-webindexer`) are **Meta** again, not **Meta Agent**, which stays for signed requests from outside Meta's network. ([#769](https://github.com/hyperwatch/hyperwatch/pull/769))
- Docs: `persistence.s3.credentials` given to `init()` is used first, then the AWS SDK's default chain. ([#765](https://github.com/hyperwatch/hyperwatch/pull/765))

### Identities

- Published ranges and keys refreshed: Google's user-triggered fetchers (8 ranges added) and Naver (a key removed). ([#777](https://github.com/hyperwatch/hyperwatch/pull/777))

### Dependencies & tooling

- Dependabot bumps of `@aws-sdk/client-s3` (3.1174.0). ([#766](https://github.com/hyperwatch/hyperwatch/pull/766), [#774](https://github.com/hyperwatch/hyperwatch/pull/774))

## 5.8.0 (2026-11-20)

### Breaking changes

- `geoip` keeps only the `country` in logs by default, and loads geoip-lite's country tables only (6.5 MB in memory instead of about 110 MB). Logs no longer have `geoip.region` or `geoip.city`, and aggregator tables no longer have a `city` column, unless `modules.geoip.fields` asks for them (`["country", "region", "city"]`, or `"all"`). ([#749](https://github.com/hyperwatch/hyperwatch/pull/749))

### Features

- New `asn` module: logs get the autonomous system of the client address, `asn: { number, organization, country }`, from [@hyperwatch/iptoasn](https://github.com/hyperwatch/iptoasn) (an optional peer dependency to install alongside: nothing is downloaded at run time). `/asns` counts requests and addresses per AS, `/addresses` gets an `asn` column, and `byNumber()` gives the value of an AS number. A log that already has an `asn` keeps it. ([#748](https://github.com/hyperwatch/hyperwatch/pull/748))
- New `forward-proxy` module: an address in the published egress ranges of a corporate web gateway (Zscaler, a new list `zscaler-ips.json`) gets the gateway in `address.proxy`, and the address it forwards for, from `X-Forwarded-For`, in `address.forwarded`. `/addresses` gets a `proxy` column. ([#757](https://github.com/hyperwatch/hyperwatch/pull/757))
- An identified request also gets `category`, the kind of robot it is in the [robots database](https://github.com/hyperwatch/database) (`search-engine`, `seo`, `ai-training`, `research`…), so that applications can decide by kind of robot. Generated into `src/data/robot-categories.json`; an identity whose robots differ has a category per agent family. ([#760](https://github.com/hyperwatch/hyperwatch/pull/760), [#763](https://github.com/hyperwatch/hyperwatch/pull/763))
- Mounted in an Express application, `hyperwatch.start({ listen: false })` runs every step of `start()` but the standalone server, and `hyperwatch.stop()` stops the modules and the pipeline, ends the log files and saves the persistence snapshot. `persistence.s3.credentials` takes keys or a credentials provider, also used by the firewall lists stored there. ([#754](https://github.com/hyperwatch/hyperwatch/pull/754))
- Filtered history views (`/logs/<node>?address=…`, `/history/<node>.json`) start reading the log files at the hour the filters were last seen, instead of the newest file, so a client seen hours ago is found. `/logs/<node>` says where the search started and stopped, with a link to older logs. ([#751](https://github.com/hyperwatch/hyperwatch/pull/751))

### Identities

- New identities for internet scanners, from their operators' own infrastructure, whatever the user agent: **Censys** (a forward-confirmed `*.*.*.*.censys-scanner.com` hostname, or CensysInspect from its published ranges, copied by hand), **Shodan**, **Stretchoid**, **BinaryEdge**, **Infrawatch**, **Internet Census**, **HackerTarget**, **Kaspersky** (CEREBRO) and **TUM** (GINO), by forward-confirmed hostname; **Deepfield** (GenomeCrawlerd, from Nokia's published list) and **Forest** (ForestEngine, from its only range). A hostname pattern starting with a dot matches any name under that domain. ([#756](https://github.com/hyperwatch/hyperwatch/pull/756))
- A verified Web Bot Auth signature of `https://www.meta.com` gives the new identity **Meta Agent**, whatever the user agent: these requests come from outside Meta's network, unlike the `meta-webindexer` crawler, which stays **Meta**. ([#745](https://github.com/hyperwatch/hyperwatch/pull/745), [#753](https://github.com/hyperwatch/hyperwatch/pull/753))
- Published ranges and keys refreshed: Meta (7 ranges added), PerplexityBot (8 addresses added), GitHub (4 ranges added) and a new Naver key. ([#762](https://github.com/hyperwatch/hyperwatch/pull/762))

### Dependencies & tooling

- `@hyperwatch/iptoasn` is an optional peer dependency (for the `asn` module). Releases are made by GitHub Actions workflows, from `main`: the published lists and categories are refreshed by a workflow too, and the package is published with npm provenance (`RELEASING.md`). Dependabot bumps of `@aws-sdk/client-s3`, `immutable`, `lint-staged`, `eslint`, `prettier` and `ws`. ([#758](https://github.com/hyperwatch/hyperwatch/pull/758), [#741](https://github.com/hyperwatch/hyperwatch/pull/741), [#742](https://github.com/hyperwatch/hyperwatch/pull/742), [#743](https://github.com/hyperwatch/hyperwatch/pull/743), [#744](https://github.com/hyperwatch/hyperwatch/pull/744), [#750](https://github.com/hyperwatch/hyperwatch/pull/750), [#752](https://github.com/hyperwatch/hyperwatch/pull/752), [#759](https://github.com/hyperwatch/hyperwatch/pull/759))

## 5.7.0 (2026-11-16)

### Features

- The sources are type-checked in TypeScript's `strict` mode, and the published declarations are typed throughout instead of falling back to `any`: pipeline events and nodes, aggregators, modules, inputs, the firewall, persistence and history, Web Bot Auth. `modules/agent.js` uses `@hyperwatch/useragent`'s own `AgentJSON` for the `agent` of logs. No change in behaviour. ([#703](https://github.com/hyperwatch/hyperwatch/pull/703))
- Documentation: running behind a proxy, with Express's `trust proxy` or `plugins.proxy.detectAddress()` (`docs/express-embedding.md`). ([#718](https://github.com/hyperwatch/hyperwatch/pull/718))

### Fixes

- The declarations published in 5.6.0 rejected code that works: `app.mount()` and the Express input now take an `express.Application`, `input.express.create()` returns an `ExpressInput` (with `middleware`, `success`, `reject` and `status`), `util.createLog()` returns a `Log`, and `Log#getIn()` returns `any`. ([#736](https://github.com/hyperwatch/hyperwatch/pull/736))
- `pipeline.registerNode(name, { monitor })` names the root like any node instead of storing the options as a node; `setNode()` is the node registry. `registerNode(name, node)` still works. ([#719](https://github.com/hyperwatch/hyperwatch/pull/719))
- Aggregators leave out logs without an identifier instead of throwing a warning for each. ([#722](https://github.com/hyperwatch/hyperwatch/pull/722))
- `?limit=` on aggregators is a whole number from 1, otherwise 100 (`abc`, `0` and `-5` returned nothing or all but the last entries). ([#721](https://github.com/hyperwatch/hyperwatch/pull/721))
- `cache.set()` without a TTL no longer passes `NaN` to lru-cache, which turned on age tracking for the whole cache. ([#720](https://github.com/hyperwatch/hyperwatch/pull/720))
- A storage's `close()` is optional: persistence and the firewall store only call it when it exists. `persistence.start()` and `stop()` use the default deadlines when some are missing. ([#723](https://github.com/hyperwatch/hyperwatch/pull/723), [#724](https://github.com/hyperwatch/hyperwatch/pull/724))
- `/status.txt?raw=1` shows the usual table instead of Immutable internals: `raw` only applies to JSON. ([#725](https://github.com/hyperwatch/hyperwatch/pull/725))
- A repeated `?clientId=` on log streams is its last value, served standalone or mounted in Express. ([#726](https://github.com/hyperwatch/hyperwatch/pull/726))

### Identities

- A verified Web Bot Auth signature identifies the request whatever its user agent for Aidealio (aidealioBot), Truvon (TruvonBot), threadsearch, Kamata (KamataBot), AntiClone (AntiCloneBot), DomainsBot (Pandalytics), Yahoo (YahooMailProxy), Iframely and Comscore (proximic). New identities: **Aidealio**, **Truvon**, **threadsearch**, **Kamata**, **AntiClone**, **DomainsBot**, **Iframely**, **Comscore**. ([#727](https://github.com/hyperwatch/hyperwatch/pull/727), [#732](https://github.com/hyperwatch/hyperwatch/pull/732), [#737](https://github.com/hyperwatch/hyperwatch/pull/737))
- New identities: **Dataprovider.com** (a forward-confirmed `crawl-*.dataproviderbot.com` hostname, whatever the user agent), **EcoGPT** (HyperSearchBot: its published list or a forward-confirmed `crawl-*.hypersearchbot.ecogpt.com` hostname), **Marginalia** (search.marginalia.nu: its documented addresses, copied by hand, see RELEASING.md) and **CMU** (ClueWeb-Crawler: a forward-confirmed `crawl-*.lti.cs.cmu.edu` hostname). ([#733](https://github.com/hyperwatch/hyperwatch/pull/733), [#738](https://github.com/hyperwatch/hyperwatch/pull/738))
- Published ranges and keys refreshed: GitHub (5 ranges added), CloudFront (1 added), and a Naver key no longer in its directory removed. ([#740](https://github.com/hyperwatch/hyperwatch/pull/740))

### Dependencies & tooling

- `@hyperwatch/useragent` 4.1.1 ([#703](https://github.com/hyperwatch/hyperwatch/pull/703)). `scripts/` (maintainer tools) is no longer in the npm package ([#708](https://github.com/hyperwatch/hyperwatch/pull/708)). Dependabot bumps of `@aws-sdk/client-s3`, `immutable` and `@types/node`.

## 5.6.0 (2026-11-12)

### Features

- TypeScript declarations are published with the package (`types/hyperwatch.d.ts`), generated from the JSDoc of the JavaScript sources, which `tsc` now checks: `init()`, the pipeline nodes, inputs, `app.mount()` and `app.api` are typed. ([#701](https://github.com/hyperwatch/hyperwatch/pull/701))
- `webbotauth` verifies signatures as [draft-ietf-webbotauth-httpsig-protocol-01](https://datatracker.ietf.org/doc/draft-ietf-webbotauth-httpsig-protocol/) defines them: `alg` is optional and a nonce can have any length (the npm version of Cloudflare's `web-bot-auth` required both; it is now vendored at a protocol-01 commit, see `src/vendor/web-bot-auth/README.md`). A `Signature-Agent` sent as a bare URL (`https://ibou.io`) instead of a quoted string is read as that string. ([#699](https://github.com/hyperwatch/hyperwatch/pull/699), [#704](https://github.com/hyperwatch/hyperwatch/pull/704))
- `webbotauth` finds keys by their `kid` when the directory gives one: Google signs with its own `kid`, not the key's thumbprint. ([#698](https://github.com/hyperwatch/hyperwatch/pull/698))
- The `/webbotauth` table shows each signer by its host in a `domain` column (was `agent`, with the origin), marks `verified` with ✓ in HTML, and keeps `detail` for JSON and CSV only. Logs keep `webbotauth.agent` as the origin. ([#697](https://github.com/hyperwatch/hyperwatch/pull/697), [#706](https://github.com/hyperwatch/hyperwatch/pull/706))

### Identities

- A verified Web Bot Auth signature of ChatGPT Agent (`https://chatgpt.com`), Google Agent (`https://agent.bot.goog`), ExaUser, DuckDuckBot, Octen, Ison, PostHog, Substack or Parallel's Shap-User identifies the request whatever its user agent. New identities: **ChatGPT Agent**, **Octen**, **Ison**, **PostHog**, **Substack**. ([#696](https://github.com/hyperwatch/hyperwatch/pull/696), [#698](https://github.com/hyperwatch/hyperwatch/pull/698), [#705](https://github.com/hyperwatch/hyperwatch/pull/705))
- A verified signature of `https://ibou.io` is one more proof for Babbar (Barkrowler) and ibou (ibou-search). ([#704](https://github.com/hyperwatch/hyperwatch/pull/704))
- Rules check hostname, then signature, then address ranges, the cheapest first; results are unchanged. ([#696](https://github.com/hyperwatch/hyperwatch/pull/696))
- Published ranges and keys refreshed: GitHub (12 ranges added, 5 removed) and a second Naver key. ([#707](https://github.com/hyperwatch/hyperwatch/pull/707))

### Dependencies & tooling

- `web-bot-auth` is no longer a dependency (vendored); dependabot bumps of `structured-headers`, `ws` and `eslint-plugin-import-x`. A CI job checks the published declarations (`npm run types:test`). ([#695](https://github.com/hyperwatch/hyperwatch/pull/695), [#702](https://github.com/hyperwatch/hyperwatch/pull/702), [#680](https://github.com/hyperwatch/hyperwatch/pull/680), [#701](https://github.com/hyperwatch/hyperwatch/pull/701))

## 5.5.0 (2026-11-10)

### Features

- A new module, `webbotauth`, verifies [Web Bot Auth](https://datatracker.ietf.org/doc/draft-meunier-web-bot-auth-architecture/) signatures (HTTP Message Signatures, RFC 9421, with the Ed25519 keys agents publish at `/.well-known/http-message-signatures-directory`), with Cloudflare's `web-bot-auth` package. Signed requests get `webbotauth: { agent, keyid, verified, reason }`; `/webbotauth` counts signed requests per agent and result. Only the directories of the known agents in `src/data/webbotauth-agents.json` are fetched, and the keys committed in `src/data/webbotauth-keys.json` (refreshed by `scripts/fetch-webbotauth-keys.js`) work from the first request. Behind a proxy that rewrites `Host`, `authorities` (or `authority`, a function) maps the hosts Hyperwatch sees to the public ones. See _Web Bot Auth_ in `docs/configuration.md`. ([#688](https://github.com/hyperwatch/hyperwatch/pull/688), [#691](https://github.com/hyperwatch/hyperwatch/pull/691))
- Filtered reads of the logs on disk (`/history/<node>/disk.json`, and filtered views with `?identity=`, `?address=` or `?signature=`) search the filter value in the bytes read, like grep, and parse only the lines holding it: reading the 100 latest logs of one address in 94 MB went from 234 ms to 26 ms. `skipped` now only counts the lines holding the value. ([#682](https://github.com/hyperwatch/hyperwatch/pull/682))
- Address lists are matched with one lookup per prefix length instead of a test per range: 2 µs instead of 19 µs for an IPv4 address against Google's crawler and fetcher lists, with the same results. ([#690](https://github.com/hyperwatch/hyperwatch/pull/690))

### Identities

- Hostname rules require a forward-confirmed hostname (the reverse DNS name resolves back to the address) wherever the operator's names resolve back: an unconfirmed reverse DNS name can be set by whoever controls the address. Baidu, ByteDance, British Library and the rules whose names couldn't be checked keep the unconfirmed hostname. ([#684](https://github.com/hyperwatch/hyperwatch/pull/684))
- Hostname checks match the naming scheme of each robot's servers rather than the operator's whole domain (`crawl-*.googlebot.com`, `msnbot-*.search.msn.com`, …), `*` matching within one label. A forward-confirmed name now identifies You.com, Stripe, Lyrenth, Yandex, Coc Coc and Naver whatever the user agent (their renderers and fetchers). ([#686](https://github.com/hyperwatch/hyperwatch/pull/686))
- The `Google` identity (GoogleDocs, Google Favicon, GoogleImageProxy) is replaced by **`Google Special Crawlers`** and **`Google Proxy`**, from Google's special-case crawlers and user-triggered fetchers lists, matched by address or forward-confirmed name whatever the user agent. Rules matching the `Google` identity must be updated. ([#686](https://github.com/hyperwatch/hyperwatch/pull/686))
- A verified Web Bot Auth signature is one more proof for River, RootCrawl, Lyrenth, DuckAssistBot, You.com, Keenable, Ahrefs, Naver and Parallel. With `webbotauth` active, Exa is identified only by a verified signature, no longer by its `Signature-Agent` header alone. ([#688](https://github.com/hyperwatch/hyperwatch/pull/688), [#691](https://github.com/hyperwatch/hyperwatch/pull/691))
- New identity `Google Agent`, from Google's user-triggered agents list: these requests were identified as `Google Proxy`. ([#689](https://github.com/hyperwatch/hyperwatch/pull/689))
- `ExaSearchBot-Images` is identified as Exa, and Exa's `Signature-Agent` values are matched exactly. ([#679](https://github.com/hyperwatch/hyperwatch/pull/679))
- New identities: YepBot (as Ahrefs), ICC-Crawler (NICT) and LinkCheckerBot (LinkChecker). ([#683](https://github.com/hyperwatch/hyperwatch/pull/683))
- Linkup's published list replaces its single address, and DataForSEO's subnets are checked next to its hostname (copied by hand, see RELEASING.md). ([#687](https://github.com/hyperwatch/hyperwatch/pull/687))
- Published ranges refreshed: five more GitHub ranges. ([#693](https://github.com/hyperwatch/hyperwatch/pull/693))

### Dependencies & tooling

- New dependencies: `web-bot-auth` 0.2.0 and `structured-headers` 2.0.3. ([#688](https://github.com/hyperwatch/hyperwatch/pull/688))
- `@hyperwatch/useragent` 4.0.2. ([#692](https://github.com/hyperwatch/hyperwatch/pull/692))
- Dependency updates: `@aws-sdk/client-s3`.

## 5.4.0 (2026-11-09)

### Features

- History on disk: `modules.history.disk` writes the logs of the nodes it names to hourly NDJSON files (`<dir>/node-<name>/<YYYY-MM-DDTHH>.ndjson`), so a filter can look much further back than the memory history. `/history/<node>/disk.json` reads them back, newest first, with the same filters as `/history/<node>.json`, a cursor for older pages and bounds per read. `/history/disk.json` shows their size and how many logs were written, dropped, lost or skipped. `disk.transform` sets what is written of each log (or skips it), `disk.restore` what is read back. ([#674](https://github.com/hyperwatch/hyperwatch/pull/674))
- Filtered views (`/history/<node>.json`, `/logs/<node>` with `?identity=`, `?address=` or `?signature=`) on a node with disk history start with the logs on disk, then go on live, without a gap or a repeat. HTTP log streams can take a history given as a promise, and hold the live logs received meanwhile. Unfiltered views and the memory history are unchanged. See _History on disk_ in `docs/configuration.md`. ([#674](https://github.com/hyperwatch/hyperwatch/pull/674))
- Smaller logs: they are copied into the history, the aggregator entries, their persistence documents and now to disk, so two modules put less in them. Anything reading the fields left out must set `modules.geoip.fields` or read the headers from `request.headers`.
  - Logs keep `country`, `region` and `city` of the GeoIP lookup instead of all of it: the rest (coordinates, IP range, timezone, metro and area codes, `eu`) was copied into every log. `modules.geoip.fields` keeps other fields (`timezone`, `ll`, `range`, `metro`, `area`, `eu`, as a list or a comma-separated string), or `"all"` for the whole lookup as before. ([#672](https://github.com/hyperwatch/hyperwatch/pull/672))
  - Logs carry only `signature.id`: its headers were copies of `request.headers`, in every log, history buffer and aggregator entry. The `/signatures` table still shows them, computed once per signature (the id is the hash of these headers). Aggregators copying `signature` from logs no longer replace it on every log: its headers were a new plain object each time, so it never compared equal. ([#673](https://github.com/hyperwatch/hyperwatch/pull/673))

### Identities

- Operators' published address lists are checked next to the existing rules (an address in the list is enough, and so is what the rule checked before): Ahrefs (and `AhrefsSiteAudit`), Applebot, Babbar, Bing, Discord, DuckDuckGo (and `DuckAssistBot`), Googlebot, Lyrenth, Mojeek, Naver, Parallel, Pingdom, Qwant, SE Ranking, Seekport, Sentry, Seznam, Sofya, Uptime Robot. Daum and 360Spider now use their published lists instead of a wrong or partial inline range, and Twitter gets two more `/22`s. Single addresses are looked up in a `Map`, so long lists cost about 1–2 µs per lookup. ([#651](https://github.com/hyperwatch/hyperwatch/pull/651))
- New identities: ibou, HubSpot, HaloScan and Idarus; Arquivo, RootCrawl and Reflection lists, SE Ranking's IPv6 list, Pinterest's and You.com's documented ranges; `Googlebot-Image` and `Googlebot-Video` in the Googlebot rule. ([#652](https://github.com/hyperwatch/hyperwatch/pull/652))
- New identities: River (`RiverBot`), Kakao (`KakaoBot`) and PayPal (`PayPal`, `PayPal IPN`). ([#667](https://github.com/hyperwatch/hyperwatch/pull/667))
- Robots are identified by the families their documented user agents actually parse as: Yahoo Slurp, RootCrawl, Arquivo.pt, British Library, Pinterest, Mail.RU, Coc Coc and Qwant never matched their rule. ([#649](https://github.com/hyperwatch/hyperwatch/pull/649))
- Published ranges refreshed: Anthropic's ClaudeBot list shrank from 38 to 14 entries, Perplexity's two lists changed shape and dropped three entries; only additions for Bing, ChatGPT-User, CloudFront, GitHub, Google's user-triggered fetchers, ibou and Pingdom. ([#669](https://github.com/hyperwatch/hyperwatch/pull/669), [#678](https://github.com/hyperwatch/hyperwatch/pull/678))

### Dependencies & tooling

- `scripts/fetch-ips.js` replaces the eleven `scripts/fetch-*-ips.js` updaters: `node scripts/fetch-ips.js` refreshes every list, `node scripts/fetch-ips.js <name>…` only those named. A list that can't be fetched or parsed, is empty, or has an invalid entry keeps its current file, and the script exits with status 1. ([#651](https://github.com/hyperwatch/hyperwatch/pull/651), [#647](https://github.com/hyperwatch/hyperwatch/pull/647))
- The list sources are data, in `src/data/ip-list-sources.json`. ([#654](https://github.com/hyperwatch/hyperwatch/pull/654))
- Dependency updates: `@aws-sdk/client-s3`, body-parser 2.4.0, eslint, eslint-plugin-n, fast-uri, globals, ip-address 10.7.6, serialize-javascript, ws 8.22.1.

## 5.3.3 (2026-10-14)

### Identities

- `KeenableBot` and `Keenable-User` are identified as `Keenable` from the address lists Keenable publishes for each agent (`src/data/keenablebot-ips.json`, `keenable-user-ips.json`, refreshed by `scripts/fetch-keenable-ips.js`). Keenable crawls from Google Cloud, so its hostname proves nothing. ([#642](https://github.com/hyperwatch/hyperwatch/pull/642))

### Navigation

- An application's own aggregators can be linked in the top navigation: `registerAggregator(name, aggregator, { nav: true })` places the link before logs, and `nav: { before: <section> }` or `nav: { after: <section> }` places it next to another section. Sections after the same anchor keep their registration order, and a section whose anchor isn't registered goes last. A section is marked active under its name or under the page its link opens. ([#646](https://github.com/hyperwatch/hyperwatch/pull/646))

### Dependencies & tooling

- Dependency updates: `@aws-sdk/client-s3`, express 5.3.0, prettier.

## 5.3.2 (2026-10-09)

### Identities

- `CCBot` is identified as Common Crawl only from the ranges Common Crawl publishes (`src/data/ccbot-ips.json`, refreshed by `scripts/fetch-commoncrawl-ips.js`). It used to be identified from a `.compute-1.amazonaws.com` hostname, which any EC2 instance has, and its IPv6 crawlers weren't identified at all. ([#633](https://github.com/hyperwatch/hyperwatch/pull/633))
- `PerplexityBot` and `Perplexity-User` are identified as `Perplexity` only from the lists Perplexity publishes for each (`src/data/perplexitybot-ips.json`, `perplexity-user-ips.json`, refreshed by `scripts/fetch-perplexity-ips.js`). `PerplexityBot` used to be identified from an EC2 hostname, and `Perplexity-User` wasn't identified. ([#635](https://github.com/hyperwatch/hyperwatch/pull/635))
- Published ranges refreshed: new ranges for ChatGPT-User, ClaudeBot and Google's user-triggered fetchers. None removed. ([#636](https://github.com/hyperwatch/hyperwatch/pull/636))

### Dependencies & tooling

- `ip-cidr` replaced by `ip-address` 10, through a new `src/lib/cidr.js`. This removes the vulnerable `ip-address` 9 and `sprintf-js` 1.1.3 that `ip-cidr` pulled in ([#638](https://github.com/hyperwatch/hyperwatch/issues/638)). Range lists are now compiled once instead of on every request. An address never matches a range of the other family, and IPv4-mapped IPv6 addresses (`::ffff:192.0.2.1`) are matched as IPv4. ([#639](https://github.com/hyperwatch/hyperwatch/pull/639))
- `@hyperwatch/useragent` updated to 4.0.1: Edge for iOS with `Version/` after the agent, and iOS apps with a `[Name]/version` suffix, are now parsed correctly. ([#640](https://github.com/hyperwatch/hyperwatch/pull/640))
- Dependency updates: `@aws-sdk/client-s3`, eslint, eslint-plugin-n, globals, mocha, source-map-js.

## 5.3.1 (2026-10-05)

### Identities

- `amazon-Quick-on-behalf-of-<id>` (Amazon Quick's Web Crawler) is identified as `Amazon Quick` when it comes from the ranges published in Amazon Quick's documentation, copied in `src/data/amazon-quick-ips.json`. ([#627](https://github.com/hyperwatch/hyperwatch/pull/627))

### Dependencies & tooling

- `@hyperwatch/useragent` updated to 4.0.0, with updated UAP Core regexes and generic rules (for example a name followed by a hex id, such as `amazon-Quick-on-behalf-of-<id>`). Its new Node.js >= 24 requirement matches Hyperwatch's. ([#627](https://github.com/hyperwatch/hyperwatch/pull/627))

## 5.3.0 (2026-10-02)

### Features

- New `firewall` module, inactive by default: IP and User-Agent lists (`block`, `challenge` or `monitor`) that tag matching logs, with an HTTP API to look up and edit them. Lists are stored in local files or on S3, can be declared in the configuration, and can be kept in sync with Cloudflare WAF custom rules automatically. See `docs/firewall.md`. ([#586](https://github.com/hyperwatch/hyperwatch/pull/586))

### Identities

- `github-camo` is identified as `GitHub Camo`, and is also verified from `9.234.0.0/17`, where it fetches from in production. ([#624](https://github.com/hyperwatch/hyperwatch/pull/624))
- Meta and Facebook crawlers are verified from the routes of Meta's network (AS32934) in RADb, fetched by `scripts/fetch-meta-ips.js`, instead of a single hard-coded range. `Hyperlink` is identified as Meta. ([#625](https://github.com/hyperwatch/hyperwatch/pull/625))
- Google's user-triggered fetchers ranges are available in `src/data/google-user-triggered-fetchers-ips.json`, refreshed by `scripts/fetch-google-ips.js`. Data only: Hyperwatch doesn't use them yet. ([#626](https://github.com/hyperwatch/hyperwatch/pull/626))

## 5.2.0 (2026-10-01)

### Breaking changes

- The `history` module keeps 100 logs per node by default instead of 1000. Set `modules.history.capacity` to keep more; configurations that already set it are unaffected ([#623](https://github.com/hyperwatch/hyperwatch/pull/623))
- `hyperwatch.start()` is now async: modules register, persistence restores, then the inputs and the app start. Await it, and handle its rejection, if you rely on the instance being started ([#619](https://github.com/hyperwatch/hyperwatch/pull/619))

### Features

- S3 persistence backend: `persistence.backend: 's3'` stores one JSON object per document in a bucket, configured with `persistence.s3.{bucket,prefix,region,endpoint,forcePathStyle}`, S3-compatible stores included. `@aws-sdk/client-s3` is an optional peer dependency, needed only when S3 is selected ([#620](https://github.com/hyperwatch/hyperwatch/pull/620))
- Pluggable persistence storage: backends implement `read`, `write` and `close`, and `persistence.setStorage()` replaces the default `file` backend, whose layout is unchanged ([#619](https://github.com/hyperwatch/hyperwatch/pull/619))
- Periodic snapshots with `persistence.interval` (seconds, off by default), and `persistence.deadlines` for `load`, `dump` and `stop` (60, 60 and 20 seconds), so a stalled storage doesn't hold a start or a stop ([#619](https://github.com/hyperwatch/hyperwatch/pull/619))
- Each persistence load and dump logs its documents, bytes and stage times, and the latest ones are on `/status` ([#619](https://github.com/hyperwatch/hyperwatch/pull/619))
- History capacity node by node: `modules.history.nodes` sets the number of logs per node, by exact name or with a `*` suffix pattern, and `0` keeps no history for a node ([#623](https://github.com/hyperwatch/hyperwatch/pull/623))

### Fixes

- `persistence.enabled` set to `false` through an environment variable no longer enables persistence: `true`, `1`, `"true"` and `"1"` are on, anything else is off ([#619](https://github.com/hyperwatch/hyperwatch/pull/619))
- Numeric settings for history and persistence accept numbers and decimal strings only: `true`, `''` or `[5]` are reported instead of being read as a number ([#623](https://github.com/hyperwatch/hyperwatch/pull/623))

### Dependencies & tooling

- Bumped ws, dnsbl, chalk, serialize-javascript, fast-uri, brace-expansion, eslint-plugin-n and lint-staged ([#611](https://github.com/hyperwatch/hyperwatch/pull/611), [#612](https://github.com/hyperwatch/hyperwatch/pull/612), [#613](https://github.com/hyperwatch/hyperwatch/pull/613), [#614](https://github.com/hyperwatch/hyperwatch/pull/614), [#616](https://github.com/hyperwatch/hyperwatch/pull/616), [#617](https://github.com/hyperwatch/hyperwatch/pull/617), [#621](https://github.com/hyperwatch/hyperwatch/pull/621), [#622](https://github.com/hyperwatch/hyperwatch/pull/622))
- CI runs the storage contract tests against an S3 mock ([#620](https://github.com/hyperwatch/hyperwatch/pull/620))

## 5.1.0 (2026-09-29)

### Breaking changes

- `/addresses` JSON and CSV: `identity` is now `lastIdentity` and `agent` is now `lastAgent`. `/identities` JSON and CSV: `agent` is now `lastAgent`. Clients reading these fields, like `@hyperwatch/dashboard`, need updating ([#600](https://github.com/hyperwatch/hyperwatch/pull/600))
- The `sparkline` module is removed: configurations enabling it are ignored and the `activity` column is gone ([#600](https://github.com/hyperwatch/hyperwatch/pull/600))
- `/logs/<node>` now shows the latest lines at the bottom and starts with up to 100 history lines when `history` is active (`?history=0` for live only) ([#600](https://github.com/hyperwatch/hyperwatch/pull/600))
- `/nodes` in HTML redirects to the new `/pipeline` page ([#600](https://github.com/hyperwatch/hyperwatch/pull/600))

### Features

- A navigation for the built-in HTML interface, the status page at `/`, a `/pipeline` page, and reworked log streams and aggregator tables: `15m · 24h` and `All · Identified · Unidentified` switches, sortable columns, `?address=`, `?identity=` and `?signature=` filters on logs ([#600](https://github.com/hyperwatch/hyperwatch/pull/600))
- The Hyperwatch version is shared with clients in an `X-Hyperwatch-Version` header on HTTP responses and WebSocket handshakes, shown in the websocket input's status, and exported as `hyperwatch.version` ([#605](https://github.com/hyperwatch/hyperwatch/pull/605))
- Durations over an hour are shown in hours (`9h15m26s` instead of `555m26s`) ([#604](https://github.com/hyperwatch/hyperwatch/pull/604))

### Fixes

- Values shown in the HTML interface are escaped: a user agent containing HTML could run script for whoever opened `/logs` or `/addresses` ([#600](https://github.com/hyperwatch/hyperwatch/pull/600))
- The websocket input retries within seconds when a server cuts the connection right after opening, instead of waiting 10s each time, for clients following several servers behind a load balancer ([#602](https://github.com/hyperwatch/hyperwatch/pull/602))
- `mount()` answers `404` to WebSocket upgrades outside its path when no `fallback` or other listener handles them, instead of leaving them hanging ([#610](https://github.com/hyperwatch/hyperwatch/pull/610))
- Input statuses fill in the host and mount path in `http://__HOST__/...` ([#600](https://github.com/hyperwatch/hyperwatch/pull/600))
- `formatDuration` no longer shows `1m60s` ([#604](https://github.com/hyperwatch/hyperwatch/pull/604))

### Identities

- `github-camo` is identified from the ranges GitHub publishes for its services ([#606](https://github.com/hyperwatch/hyperwatch/pull/606))
- The Google Docs proxy is identified again ([#606](https://github.com/hyperwatch/hyperwatch/pull/606))

### Dependencies & tooling

- Bumped dnsbl to 6, csv-stringify and prettier ([#607](https://github.com/hyperwatch/hyperwatch/pull/607), [#608](https://github.com/hyperwatch/hyperwatch/pull/608), [#609](https://github.com/hyperwatch/hyperwatch/pull/609))
- The release guide has a Fixes section ([#598](https://github.com/hyperwatch/hyperwatch/pull/598))

## 5.0.1 (2026-09-24)

### Fixes

- Persist on shutdown even when a websocket input is still connecting. Stopping a websocket input mid-connection used to throw, so nothing was saved and the process didn't exit. Inputs now stop independently, failures are reported, and state is persisted regardless ([#595](https://github.com/hyperwatch/hyperwatch/pull/595))
- Hostname verification now forward-confirms IPv6 addresses, accepts a match on any returned address, and compares IPv6 in canonical form ([#596](https://github.com/hyperwatch/hyperwatch/pull/596))

### Identities

- Add SEOkicks, identified by a verified `seokicks.de` hostname ([#596](https://github.com/hyperwatch/hyperwatch/pull/596))
- Add Linkup (LinkupBot), identified by its published IP ranges ([#596](https://github.com/hyperwatch/hyperwatch/pull/596))
- Name every Semrush crawler (SiteAuditBot, SplitSignalBot, SemrushBot-SWA/-OCOB/-FT/-ESI, RyteBot), identified by a verified `semrush.com` hostname or Semrush's IP range, with a fallback for crawlers not listed yet ([#596](https://github.com/hyperwatch/hyperwatch/pull/596))
- SEOkicks, Semrush and Reflection now require a forward-confirmed hostname ([#596](https://github.com/hyperwatch/hyperwatch/pull/596))

### Dependencies & tooling

- Add a release guide (`RELEASING.md`) and agent notes (`AGENTS.md`) ([#594](https://github.com/hyperwatch/hyperwatch/pull/594))

## 5.0.0 (2026-09-24)

### Breaking changes

- **Node.js >= 24 is required**, following the upgrade to geoip-lite 2.x ([#548](https://github.com/hyperwatch/hyperwatch/pull/548)).
- **Express 5** ([#514](https://github.com/hyperwatch/hyperwatch/pull/514)): `hyperwatch.app.api` and the WebSocket routers are now Express 5, and express-ws is replaced by built-in WebSocket upgrade handling. This matters for apps that embed Hyperwatch; use `hyperwatch.app.mount()` ([#588](https://github.com/hyperwatch/hyperwatch/pull/588), see `docs/embedding.md`).

### Features

- Persist history buffers across restarts when persistence is enabled ([#591](https://github.com/hyperwatch/hyperwatch/pull/591))
- `hyperwatch.app.mount()` to embed Hyperwatch, including its live WebSocket streams, in an Express app ([#588](https://github.com/hyperwatch/hyperwatch/pull/588))
- 15m and 24h distinct address and signature counts ([#583](https://github.com/hyperwatch/hyperwatch/pull/583)), bounded to a rolling 24h window ([#574](https://github.com/hyperwatch/hyperwatch/pull/574)). Dumps in the old format are discarded on load and the counts rebuild from live traffic ([#584](https://github.com/hyperwatch/hyperwatch/pull/584)).
- 2xx/4xx status counts, `/nodes` endpoint, aggregator reset, and an address enricher with signature tracking ([#545](https://github.com/hyperwatch/hyperwatch/pull/545))

### Identities

- New: Reflection ([#592](https://github.com/hyperwatch/hyperwatch/pull/592)), Exa ([#560](https://github.com/hyperwatch/hyperwatch/pull/560)), You.com and Lyrenth ([#573](https://github.com/hyperwatch/hyperwatch/pull/573)), ShapBot ([#557](https://github.com/hyperwatch/hyperwatch/pull/557)), Sofya ([#556](https://github.com/hyperwatch/hyperwatch/pull/556))
- Claude crawlers are verified against Anthropic's published IP ranges ([#558](https://github.com/hyperwatch/hyperwatch/pull/558))
- Meta no longer trusts Cloudflare Workers egress `2a06:98c0:3600::/48` ([#590](https://github.com/hyperwatch/hyperwatch/pull/590))
- IP range updates for OpenAI, CloudFront and Amazon ([#580](https://github.com/hyperwatch/hyperwatch/pull/580))

### Dependencies & tooling

- chalk 6 ([#563](https://github.com/hyperwatch/hyperwatch/pull/563)), syslog-parse 2 ([#531](https://github.com/hyperwatch/hyperwatch/pull/531)), dnsbl 5 ([#542](https://github.com/hyperwatch/hyperwatch/pull/542))
- ESLint 10, with eslint-plugin-import-x replacing eslint-plugin-import
- Committed lockfile for reproducible installs ([#565](https://github.com/hyperwatch/hyperwatch/pull/565)); Node 26 added to the CI matrix ([#559](https://github.com/hyperwatch/hyperwatch/pull/559))
- Documentation refresh, and a fix for the `hyperwatch_combined` format key in configs ([#587](https://github.com/hyperwatch/hyperwatch/pull/587))
- Routine dependency updates (lru-cache, proxy-addr, js-yaml, mocha, prettier, eslint, lint-staged, globals and others)

**Full Changelog**: https://github.com/hyperwatch/hyperwatch/compare/v4.3.1...v5.0.0
