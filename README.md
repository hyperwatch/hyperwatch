[![NPM version](https://img.shields.io/npm/v/@hyperwatch/hyperwatch)](https://www.npmjs.com/package/@hyperwatch/hyperwatch) [![Build Status](https://github.com/hyperwatch/hyperwatch/workflows/CI/badge.svg)](https://github.com/hyperwatch/hyperwatch/actions?query=workflow%3ACI)

Hyperwatch is a flexible access log processor that helps operators analyze HTTP traffic reaching their infrastructure.

Hyperwatch is built on a real-time stream processor handling logs from inputs of any type:

- CDNs (Cloudfront, Cloudflare, Akamai, ...)
- Load Balancers (ELB)
- Reverse Proxies (Nginx, Haproxy, ...)
- Web Servers (Nginx, Apache, ...)
- Applications (Node, Ruby, PHP, ...)

## Install

Make sure you have Node.js version >= 24.

We recommend using [nvm](https://github.com/nvm-sh/nvm): `nvm install && nvm use`.

```bash
git clone https://github.com/hyperwatch/hyperwatch.git
cd hyperwatch
npm install
```

## Start

```bash
npm start
```

It's loading the default configuration, it's the same as:

```bash
npm start config/default
```

## Configure

The first thing you might want is configuring inputs to connect Hyperwatch to your traffic sources and convert it in the proper format.

In order to do this, you need to create a new configuration file such as `config/custom.js`.

See [Input Configuration](./docs/input.md) for the list of available input types and how to configure them.

Modules (live log streams, User-Agent parsing, GeoIP, aggregations, …) and a few constants are configured with a `.hyperwatchrc` file. Only the `status` module is active by default. To learn more, head to [Global Configuration](./docs/configuration.md).

To tag requests from listed IPs and User-Agents, and sync those lists with Cloudflare custom rules, see [Firewall](./docs/firewall.md).

### Start with custom configuration

```shell
npm start config/custom
```

The Hyperwatch API and WebSocket will be served from port `3000` by default. Open `http://localhost:3000/` to check the status of your inputs. The top navigation links to the addresses, identities and logs pages of the active modules, and to `/pipeline`, which shows how the pipeline is set up: inputs, nodes, and what runs on each. An application's own aggregators join it with `app.api.registerAggregator(name, aggregator, { nav: true })`, before logs, or `{ nav: { after: 'logs' } }` (`before` or `after` any registered section; last when that section isn't registered). Related aggregators can share one link: `{ nav: { group: 'routes', label: 'rest' } }` shows `routes` once in the top navigation, opening the group's first member and placed like it, and lists the members (`api · rest · images`, by their label, the aggregator's name by default) on a second line of their pages. A group can't have the name of another section (but one of its members), and the built-in sections can't be grouped. A name may contain `/`: `registerAggregator('graphql/v1', …)` is served at `/graphql/v1` (`.json`, `.csv`), next to a `graphql` aggregator, and fits a `graphql` group (`{ nav: { group: 'graphql', label: 'v1' } }`). Its segments take letters, digits, `.`, `_` and `-`, and it can't be under a built-in page (`logs/…`). The persistence saves it as `graphql_2f_v1`.

You can change that using an environment variable:

```shell
PORT=80 npm start config/custom
```

## TypeScript

The package ships type declarations (`types/`), generated from the JSDoc of its JavaScript sources. They use Express's types: install `@types/express` (an optional peer dependency) in a TypeScript project.

```ts
import hyperwatch = require('@hyperwatch/hyperwatch');

hyperwatch.init({ modules: { geoip: { active: true } } });
hyperwatch.pipeline
  .getNode('main')
  .filter((log) => log.getIn(['request', 'method']) === 'GET')
  .registerNode('get');
```

A log is an Immutable `Map` (see [Log](./docs/log.md)). In JavaScript, editors use the same types.

## Tutorials

- [Monitor web traffic with syslog input from Apache](./docs/tutorials/apache_input.md)
- [Relay a legacy Apache server behind Cloudflare to a current Hyperwatch](./docs/tutorials/apache_cloudflare_relay.md)
- [Monitor web traffic with Node/Express middleware integration](./docs/tutorials/express_input.md)

## License

[Apache License, version 2](LICENSE)
