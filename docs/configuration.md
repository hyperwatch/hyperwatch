# Global Configuration

The constants configuration is done with the help of the [rc](https://www.npmjs.com/package/rc) node module.

Our recommended way to configure the constants is to add a `.hyperwatchrc` at the root of your project folder.

This file can be in either `JSON` (recommended) or `ini` format.

Here is an example of how this file can look like:

```JSON
{
  "port": 4000,
  "modules": {
    "logs": { "active": true },
    "agent": { "active": true },
    "address": { "active": true }
  },
  "persistence": { "enabled": true }
}
```

This example would serve the app on port 4000, enable the live log streams, User-Agent parsing and the addresses aggregator, and keep aggregated data between restarts.

Values are merged with the defaults, so you only need to list what you change.

Constants can also be passed from a configuration file, as an argument of `hyperwatch.init()`:

```javascript
module.exports = function (hyperwatch) {
  hyperwatch.init({ modules: { logs: { active: true } } });
  // ...
};
```

You can find below the list of all configurable constants:

## Global

| Constant name     | Type     | Default | Description                                                                             |
| ----------------- | -------- | ------- | --------------------------------------------------------------------------------------- |
| port              | integer  | `3000`  | The port the app is running on                                                          |
| heartbeatInterval | integer  | `30000` | Interval in ms between WebSocket pings sent to clients                                  |
| allowedOrigins    | string[] | `[]`    | Other origins whose browsers may open WebSockets (e.g. `https://dashboard.example.org`) |

The `PORT` environment variable takes precedence over the `port` constant.

WebSocket routes refuse with `403 Forbidden` any handshake whose `Origin` header is neither the host it connects to (a dashboard served by the same host, e.g. `https://example.org` connecting to `wss://example.org/_hyperwatch/logs/raw`) nor listed in `allowedOrigins`, standalone or mounted (after the app's middleware, so an unauthenticated upgrade still gets its `401`). Browsers send that header with every handshake and don't apply CORS to WebSockets: without the check, a page on any site, open in a browser that remembers the credentials of `/_hyperwatch`, could read the live logs. Hyperwatch's own WebSocket client and other services send no `Origin` and are not affected. An origin in `allowedOrigins` is compared as the browser sends it: scheme, host and port, no trailing slash. The same-host check compares the host and port of `Origin` with the `Host` header: behind a proxy that rewrites `Host`, list the dashboard's origin in `allowedOrigins`.

## Modules

Modules enrich logs and expose API endpoints. Each module is configured under `modules.<name>` with:

| Attribute | Type    | Description                                                  |
| --------- | ------- | ------------------------------------------------------------ |
| active    | boolean | Whether the module is loaded                                 |
| priority  | integer | Modules are loaded in ascending priority. Keep the defaults. |

Only `status` is active by default.

| Module        | Description                                                                                                                                                                                                                                                            | Endpoints                                                                 |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| status        | Status of inputs and pipeline nodes                                                                                                                                                                                                                                    | `/`, `/status`                                                            |
| logs          | Streams every pipeline node over HTTP and WebSocket                                                                                                                                                                                                                    | `/logs`, `/logs/<node>`                                                   |
| cloudflare    | Uses Cloudflare headers (`cf-connecting-ip`, `cf-ipcountry`, `cf-ray`) for the client address and data                                                                                                                                                                 | –                                                                         |
| geoip         | Geolocates addresses: logs keep the `country` (geoip-lite's country tables, 6.5 MB in memory); `fields` sets other fields of the lookup (`region`, `city`, `timezone`, `ll`, `range`, `metro`, `area`, `eu`), or `"all"`: all but `range` load its city tables, 110 MB | –                                                                         |
| asn           | The network of client addresses (autonomous system), with [@hyperwatch/iptoasn](https://github.com/hyperwatch/iptoasn): logs carry `asn` (see below), `/addresses` an `asn` column                                                                                     | `/asns`                                                                   |
| agent         | Parses User-Agents with [@hyperwatch/useragent](https://github.com/hyperwatch/useragent)                                                                                                                                                                               | –                                                                         |
| hostname      | Reverse DNS lookup and forward verification of client addresses                                                                                                                                                                                                        | –                                                                         |
| language      | Parses the `Accept-Language` header                                                                                                                                                                                                                                    | –                                                                         |
| dnsbl         | Checks client addresses against DNS blocklists                                                                                                                                                                                                                         | –                                                                         |
| address       | Aggregates traffic per address                                                                                                                                                                                                                                         | `/addresses`                                                              |
| forward-proxy | Marks the addresses in the published egress ranges of a corporate web gateway (Zscaler): the gateway in `address.proxy`, the address it forwards for in `address.forwarded` (see [Log](log.md#address)), and a `proxy` column on `/addresses`                          | –                                                                         |
| signature     | Aggregates traffic per request signature: logs carry `signature.id`, the table its headers                                                                                                                                                                             | `/signatures`                                                             |
| webbotauth    | Verifies [Web Bot Auth](https://datatracker.ietf.org/doc/draft-meunier-web-bot-auth-architecture/) signatures of known robots: logs of signed requests carry `webbotauth` (see below)                                                                                  | `/webbotauth`                                                             |
| identity      | Identifies known robots and crawlers (`identity`), and says what kind of robot they are (`category`, see below). Depends on `agent`, `hostname`, `signature`, `address` and `webbotauth`                                                                               | `/identities`                                                             |
| history       | Keeps the latest logs of each pipeline node in memory (`capacity`, default `100`, and per node, see below), saved and restored when `persistence.enabled`, and optionally on disk (`disk`, see below)                                                                  | `/history/<node>.json`, `/history/<node>/disk.json`, `/history/disk.json` |

Aggregator endpoints render an HTML table by default, or JSON and CSV with a `.json` or `.csv` extension. They accept `limit` (a whole number from 1, default `100` otherwise) and `sort` (default `count15m`) query parameters. In the HTML table, the headings of sortable columns link to the table sorted by them, and only the columns of the last 15 minutes are shown, or of the last 24 hours with `?period=24h` (which also sorts by `count24h` by default). `/addresses` and `/identities` also accept `filter=identified` or `filter=unidentified`, to keep only the entries with or without an identity (before `limit`), with links to switch in the HTML table. A single entry is available at `/<aggregator>/<id>.json`, and `DELETE /<aggregator>` resets it.

An identified request also gets a `category`, the kind of robot it is in the [robots database](https://github.com/hyperwatch/database): `search-engine`, `ai-search`, `ai-assistant`, `ai-training`, `seo`, `marketing`, `social-preview`, `monitoring`, `archive`, `research`, `other` or `unknown`. When all the robots of an identity are of one kind, that is the category whatever the user agent (`Googlebot`: `search-engine`). When they differ, it is the category of the request's agent family among that identity's robots (`Ahrefs`: `seo` for AhrefsBot, `search-engine` for YepBot), and a request with another agent family has none. The identity is what was verified and the agent family is what the request claims: the category is the kind of robot it claims to be among that operator's, never another operator's. Requests without an identity, and identities the database has no robot for (payment notifications such as PayPal's), have no `category`.

The HTTP log streams (`/logs/<node>`, `/logs` opens `main`) link to the nodes above and one level below them in the pipeline, show the latest lines at the bottom, keep the logs of one `?address=`, `?identity=` or `?signature=` (exact matches, like `/history/<node>.json`; an identity without a name is matched by its address), and lines including `?grep=`. On the addresses and identities pages, addresses and identities link to their logs. When `history` is active, they start with the latest `100` logs of the node: `?history=<n>` changes that number, `?history=0` only shows live logs. WebSocket streams only send live logs.

### Web Bot Auth

Some robots sign their requests with HTTP Message Signatures ([RFC 9421](https://www.rfc-editor.org/rfc/rfc9421)) and publish their Ed25519 keys at `/.well-known/http-message-signatures-directory`. The `webbotauth` module verifies the signatures of the agents listed in `src/data/webbotauth-agents.json`, and sets on the log `webbotauth: { agent, keyid, verified, reason }`, where `reason` is `verified`, `bad signature`, `unknown key`, `unknown agent`, `no agent`, `expired`, `not yet valid`, `too old` (over a day), `unsupported` (an algorithm other than Ed25519), `policy` (outside the Web Bot Auth profile, with the reason in `detail`, shown by `/webbotauth.json` and `/webbotauth.csv`, not the HTML table), `malformed` or `error`. Requests without a Web Bot Auth signature get no `webbotauth`. `/webbotauth` shows each agent by its host, in the `domain` column (`crawler.exa.ai`), while logs keep its origin (`https://crawler.exa.ai`). `identity` accepts a verified signature of a robot's agent as proof, next to its address list and hostname, and for Exa as the only proof. A verified signature of ChatGPT Agent (`https://chatgpt.com`), Google Agent (`https://agent.bot.goog`), ExaUser, DuckDuckBot, Octen, Ison, PostHog, Substack, Parallel's Shap-User, Aidealio (aidealioBot), Truvon (TruvonBot), threadsearch, Kamata (KamataBot), AntiClone (AntiCloneBot), DomainsBot (Pandalytics), Yahoo (YahooMailProxy, `https://ecp.yusercontent.com`), Iframely, Comscore (proximic, `https://crawler-key.proximic.com`), Meta Agent (`https://www.meta.com`: link fetches of Meta's agent, from outside Meta's network; a signature of the same agent from Meta's network, as meta-webindexer sends, stays Meta), 4ort (4ort-nexus, `https://4ort.net`) or Fastmail (FastmailUA, `https://www.fastmailcdn.com`) identifies the request whatever its user agent.

Signatures are verified with Cloudflare's [web-bot-auth](https://github.com/cloudflare/web-bot-auth) package, vendored at a commit that follows [draft-ietf-webbotauth-httpsig-protocol-01](https://datatracker.ietf.org/doc/draft-ietf-webbotauth-httpsig-protocol/) (the version on npm requires `alg` and a 64-byte nonce, which the draft doesn't), with one tolerance: a `Signature-Agent` sent as a bare URL (`https://ibou.io`) instead of a quoted string is read as that string. It applies the Web Bot Auth profile: `created`, `expires`, `keyid` and `tag` required, the authority and `Signature-Agent` covered by the signature, and at most a day old.

A signature's `keyid` is the key's JWK thumbprint, or its `kid` when the directory gives one (Google signs with its `kid`). The keys come from `src/data/webbotauth-keys.json` (refreshed by `node scripts/fetch-webbotauth-keys.js`), then from the agents' directories, fetched when first needed, again after their `max-age` (between 5 minutes and a day) or for an unknown key (at most once a minute per agent). Fetched keys replace the committed ones; if a fetch fails, the last good keys stay. Directories of other agents are never fetched: their requests are `unknown agent`.

```json
{
  "modules": {
    "webbotauth": {
      "active": true,
      "fetch": true,
      "authorities": { "internal.example.com": "www.example.com" }
    }
  }
}
```

- `fetch`: `false` uses the committed keys only.
- `authorities`: signatures cover the host the client sent the request to (`@authority`). Behind a proxy that rewrites the `Host` header, map the hosts Hyperwatch sees to the public ones (a string or an array). In a JavaScript configuration, `authority: (log) => host or [hosts]` can be used instead.

### ASN

The `asn` module sets on each log the autonomous system announcing its client address: `asn: { number, organization, country }`, e.g. `{ number: 13335, organization: "CLOUDFLARENET - Cloudflare, Inc.", country: "US" }`. `country` is where the AS is registered, not where the address is (that's `geoip`), and is left out when unknown. Addresses no AS announces (private, reserved, not routed) get no `asn`, and a log that already has one (set by a more specific source, see [the shared fields](log.md#shared-fields)) keeps it. `/asns` counts requests and distinct addresses per AS (sortable by `addressCount15m` or `addressCount24h`), and `/addresses` shows the AS of each address.

The table comes from [@hyperwatch/iptoasn](https://github.com/hyperwatch/iptoasn), iptoasn.com's [`ip2asn-combined`](https://iptoasn.com/) (IPv4 and IPv6, public domain) shipped in that package. It's an optional peer dependency: install it next to Hyperwatch to use the module (without it, the module warns and does nothing):

```bash
npm install @hyperwatch/iptoasn
```

Nothing is downloaded at run time. The package gets a release each day the table changes (versions `1.0.YYYYMMDD`): keep it up to date like your other dependencies, e.g. with Dependabot. The table's source is in `require('@hyperwatch/iptoasn').loadSync().source`. `modules.get('asn').byNumber(number)` gives the value for an AS number, e.g. to put back an `asn` stored as `{ number }` only (it builds an index of the table's AS numbers on first use, about 700 KB).

Lookups are synchronous: a bisection over typed arrays (about 22 MB for the whole table, loaded in well under a second at start), behind a cache of the latest `cacheSize` addresses (`10000` by default).

```json
{
  "modules": {
    "asn": { "active": true, "cacheSize": 10000 }
  }
}
```

To use a custom DNS server for the `hostname` module, set the `HYPERWATCH_DNS_SERVER` environment variable.

### History per node

History is usually what uses the most memory: each node keeps its latest `capacity` logs. Nodes that see the same requests (e.g. `main`, `raw` and the `input-<n>` node of each input) keep them alive longer between them, and each one is a separate persistence document. `modules.history.nodes` sets the number of logs per node, `0` keeping none:

```json
{
  "modules": {
    "history": {
      "active": true,
      "capacity": 300,
      "nodes": { "main": 1000, "raw": 0, "input-*": 0 }
    }
  }
}
```

- An exact node name comes first; otherwise the first pattern ending with `*` that matches the name (`input-*` matches `input-1`, `input-2`…); otherwise `capacity`.
- A node with `0` has no buffer and no persistence document: `/history/<node>.json` answers `[]`, and its live logs start empty. Persistence never deletes documents: one saved before the node was set to `0` stays in storage, and is restored if the node is turned on again (like the document of a renamed or removed node, it's ignored meanwhile).
- Values may be strings (environment variables, through rc). An invalid value is reported, and `capacity` (or `100`) is used instead.

### History on disk

Memory history is short: a filter on `/history/<node>.json` only looks at the latest `capacity` logs. `modules.history.disk` also writes the logs of some nodes to disk, where they cost little memory:

```json
{
  "modules": {
    "history": {
      "active": true,
      "nodes": { "main": 1000 },
      "disk": { "dir": ".hyperwatch-data/logs", "nodes": { "main": true } }
    }
  }
}
```

- `disk.nodes` takes the same names and patterns as `nodes`, with `true` (or `"true"`). A node's logs go to `<dir>/node-<name>/<YYYY-MM-DDTHH>.ndjson`: one file per hour (UTC, by arrival), one JSON log per line, oldest first. `dir` defaults to `.hyperwatch-data/logs` in the current directory. Disk history doesn't depend on `capacity`: a node with `0` can still be written.
- **Filtered views start with them:** `/history/<node>.json` and `/logs/<node>` with `?identity=`, `?address=` or `?signature=` read their history from disk (up to 1000 logs), then go on with live logs, without a gap or a repeat between the two: the writer keeps the logs it hasn't written yet, and a view takes them with the files when it starts. Unfiltered views, and filtered ones while 2 reads are running or when reading fails, use the memory history. On `main` and the nodes made from it, the search starts at the hour the filters were last seen (the `addresses`, `identities` and `signatures` entries, plus 5 minutes), instead of spending the read's bounds on the hours since. Under its history, `/logs/<node>` says where the search started and stopped, with an "older logs" link (`?cursor=`) when there are more.
- `disk.transform` (in options passed to `init()`, not in `.hyperwatchrc`): a function given each log before it's written, returning the log to write (e.g. without a large field), or `null` to skip it. A transform that throws drops the log.
- `disk.restore` (same, a function, may be async): given each log read back, returns it with what `transform` left out put back (e.g. a large field written elsewhere once). Applied to filtered views and `/history/<node>/disk.json`.
- Files are plain text and never deleted or compressed by Hyperwatch: remove old ones yourself. They aren't persistence documents, so they're never uploaded to S3. They hold the same client IPs, headers and URLs as the history.
- Writing never slows the pipeline down: while the disk can't keep up or fails (full, not writable), logs are dropped and counted. A log longer than 1 MB is dropped. After an error, writing is tried again the next hour. When Hyperwatch stops, files are ended after the inputs stop, within 5 seconds.
- `/history/<node>/disk.json` reads them back, newest first, with the `address`, `identity` and `signature` filters of `/history/<node>.json`, and `limit` (1 to 1000, default 100). It answers `{ logs, cursor, truncated, scannedBytes, skipped, oldest, until }`: pass `cursor` back to read the next (older) page; it's `null` after the oldest log. A read stops early (`truncated: true`) after 200 MB read, 10 seconds or 10 MB of logs, so a rare filter may take several pages. At most 2 reads run at once (`429` otherwise). Without `cursor`, it starts like filtered views, at the hour the filters were last seen: `until` gives that hour, `null` when it read from the newest file.
- `/history/disk.json` shows, per node: `files`, `bytes`, `newest` and `oldest` hour, `written`, `dropped`, `lost` (failed writes), `skipped` (by `transform`), `lastError` and `lastWriteAt`.

## Persistence

Aggregated data and the history of each node can be saved when Hyperwatch stops, and periodically, and loaded when it starts, before the inputs start.

| Constant name              | Type    | Default            | Description                                                                               |
| -------------------------- | ------- | ------------------ | ----------------------------------------------------------------------------------------- |
| persistence.enabled        | boolean | `false`            | Whether to save and load aggregator data                                                  |
| persistence.backend        | string  | `file`             | Where the data is kept: `file` or `s3` (below)                                            |
| persistence.path           | string  | `.hyperwatch-data` | Directory for the `file` backend, relative to the cwd                                     |
| persistence.namespace      | string  | `null`             | Sub-directory (files) or key prefix (S3), to run several instances                        |
| persistence.interval       | number  | `null`             | Seconds between periodic snapshots, off when `null`. Without it, a crash loses everything |
| persistence.deadlines.load | number  | `60`               | Seconds before restoring gives up at start                                                |
| persistence.deadlines.dump | number  | `60`               | Seconds before a periodic snapshot gives up                                               |
| persistence.deadlines.stop | number  | `20`               | Seconds for the final snapshot and closing the storage at stop                            |

Each registered aggregator and history buffer is one plain JSON document, not compressed: `<path>/<namespace>/<name>.json` with the `file` backend, `<prefix><namespace>/<name>.json` with `s3`.

- **Environment:** through rc, e.g. `hyperwatch_persistence__enabled=1` or `hyperwatch_persistence__interval=300`. `enabled` accepts `true`, `1`, `"true"` and `"1"`, anything else is off. Durations must be between 1 ms and about 24.8 days (the range of Node timers): an invalid `interval` turns snapshots off with a warning, an invalid deadline falls back to its default, and an unknown `backend` fails at `hyperwatch.init()`.
- **Failures:** missing or unreadable documents are skipped, and what was restored is kept. When a deadline passes, the phase gives up, logs it, and startup or shutdown carries on. Stopping while the data is still being restored waits for it within the stop deadline, and skips the final snapshot if it isn't done, so the stored one isn't overwritten.
- **One writer per namespace:** an instance writes complete snapshots and only reads them at start. Two instances on the same namespace (including the old and new processes during a rolling deployment) overwrite each other: give independent instances their own namespace.
- **Metrics:** every load and dump is logged, e.g. `Persistence (file) loaded 26 documents (213 MB) in 2.3s: fetch 0.27s, parse 0.52s, restore 1.5s`, and the latest ones are on `/status` (all the figures in `/status.json?raw=1`). Stage times are summed over the documents, the total is wall-clock time.
- **Memory:** `/memory.json` tells what holds memory, to decide what to cap. `process` is `process.memoryUsage()` and `heap` and `heapSpaces` V8's statistics, in bytes. `documents` lists every registered document, heaviest first: aggregators with `entries`, `gcSize`, `sorters` and `ceiling` (`gcSize` × `sorters`: the garbage collection keeps the top `gcSize` entries of each sorter, so an aggregator holds up to that many), history buffers with `entries` and `capacity`, and for all `loadedBytes` and `dumpedBytes`, the JSON size at the latest load and dump (`null` before the first one). `?measure=1` adds `bytes`, the size now, by serializing every document as a dump does: it blocks the event loop and allocates about as much as the documents weigh.

A custom storage can replace the backend with `hyperwatch.lib.persistence.setStorage(storage)`, before `hyperwatch.start()`. It has async `read(name, { signal })` (the document, or `null` when missing), `write(name, body, { signal })`, and optionally `close()` (called at stop, to release connections). An aborted write must not overwrite a newer snapshot: prevent it from committing, or reject further writes to that document when a remote commit cannot be ruled out. `test/lib/storage/contract.js` has the tests a storage should pass.

### S3

The `s3` backend keeps the documents in one S3 bucket (or an S3-compatible store). It needs `@aws-sdk/client-s3`, an optional peer dependency: `npm install @aws-sdk/client-s3`.

| Constant name                 | Type    | Default | Description                                                                                             |
| ----------------------------- | ------- | ------- | ------------------------------------------------------------------------------------------------------- |
| persistence.s3.bucket         | string  | `null`  | The bucket, required                                                                                    |
| persistence.s3.prefix         | string  | `''`    | Optional key prefix, e.g. `watch/`, to share a bucket                                                   |
| persistence.s3.region         | string  | `null`  | The bucket's region (`AWS_REGION`, then `us-east-1`, when not set). A wrong one works after a redirect  |
| persistence.s3.endpoint       | string  | `null`  | For S3-compatible stores (MinIO, Cloudflare R2…)                                                        |
| persistence.s3.forcePathStyle | boolean | `false` | Path-style URLs, which MinIO needs                                                                      |
| persistence.s3.credentials    | object  | `null`  | `{ accessKeyId, secretAccessKey, sessionToken? }` or a credentials provider function, from code (below) |

```sh
hyperwatch_persistence__enabled=1
hyperwatch_persistence__backend=s3
hyperwatch_persistence__s3__bucket=my-hyperwatch-bucket
hyperwatch_persistence__s3__region=eu-west-1
AWS_ACCESS_KEY_ID=…
AWS_SECRET_ACCESS_KEY=…
```

Without `persistence.s3.credentials`, the AWS SDK's default chain finds the credentials: the `AWS_*` variables above, a profile, an instance role… An app that keeps its settings elsewhere than in `process.env`, or uses other keys for its other buckets, passes them to `init()` instead:

```javascript
hyperwatch.init({
  persistence: {
    enabled: true,
    backend: 's3',
    s3: {
      bucket: 'my-hyperwatch-bucket',
      credentials: {
        accessKeyId: config.hyperwatch.s3.accessKeyId,
        secretAccessKey: config.hyperwatch.s3.secretAccessKey,
      },
    },
  },
});
```

The firewall lists, stored with the persistence backend, use them too. Hyperwatch never shows or logs them.

- **Credentials:** `persistence.s3.credentials` when given to `init()` (above), otherwise the AWS SDK's default chain (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`, a profile, instance roles…).
- **Permissions:** `s3:GetObject` and `s3:PutObject` on `arn:aws:s3:::<bucket>/*` (or `<bucket>/<prefix>*`), and unconditional `s3:ListBucket` on `arn:aws:s3:::<bucket>`. Hyperwatch never lists the bucket, but without `ListBucket` S3 answers `403 AccessDenied` instead of `404 NoSuchKey` for a missing object, so every document of a new namespace would be counted as failed. A `StringLike` condition on `s3:prefix` doesn't fix this: it requires a prefix parameter on a listing request, which `GetObject` doesn't supply. Prefer one bucket and one user per environment, as in the policy below. For a shared bucket, restrict `GetObject` and `PutObject` to each environment's prefix; unconditional `ListBucket` still allows that user to list other environments' object keys. If that visibility is unacceptable, use separate buckets, or keep prefix-restricted listing permissions and accept that missing documents are reported as failed reads:

  ```json
  {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Action": ["s3:GetObject", "s3:PutObject"],
        "Resource": "arn:aws:s3:::my-hyperwatch-bucket/*"
      },
      {
        "Effect": "Allow",
        "Action": "s3:ListBucket",
        "Resource": "arn:aws:s3:::my-hyperwatch-bucket"
      }
    ]
  }
  ```

- **Security:** the history holds client IPs, headers and URLs. Keep the bucket private ("Block all public access"), with default encryption. Errors only log the key and the S3 error.
- **Deadlines and upload failures:** a request is aborted when its phase's deadline passes. A write S3 has already fully received can still complete. After an upload abort, transport failure, timeout or server error, the backend rejects all further writes to that document for the lifetime of the storage, including the final shutdown snapshot. Other documents continue to be saved. This prevents an uncertain older upload from overwriting a newer snapshot. SDK retries are disabled for the same reason; a definitive rejection such as `403 AccessDenied` allows a later upload. Investigate the failed upload before restarting, and ensure the old remote request has finished before using the same namespace again; a restart alone cannot cancel it. Read errors don't disable uploads.
- **Size:** a busy instance dumps about 100–200 MB. The upload counts toward `deadlines.stop` at shutdown.
