# Input Configuration

Input configuration consists in 3 steps:

1. Instantiating a [type of input](#input-types) with the right configuration
2. Optionally indicating to the input [how to parse the access logs](#other-formats)
3. Registering the input with the pipeline

You can configure and register as many inputs as you need. The `/status` page shows the configured inputs, their status and how much traffic is going through them.

## Input Types

- All inputs support by default single logs in the [Hyperwatch JSON format](#json-format).
- All inputs support an optional `parse` parameter for other formats.
- All inputs accept an optional `name`, displayed on the `/status` page.

### Syslog

The syslog input listens for syslog messages containing access logs.

The input accepts the following options.

| Attribute | Type    | Required? | Description                                                                              |
| --------- | ------- | --------- | ---------------------------------------------------------------------------------------- |
| port      | integer | yes       | The port to listen to.                                                                   |
| parse     | Parser  | no        | A function to parse the syslog message. (See [Formats](#other-formats) below)            |
| sample    | float   | no        | A sample rate, a float between 0 and 1. Will only send data this percentage of the time. |

### Socket

The socket input listens for raw messages containing access logs.

The input accepts the following options.

| Attribute | Type    | Required? | Description                                                                              |
| --------- | ------- | --------- | ---------------------------------------------------------------------------------------- |
| port      | integer | yes       | The port to listen to.                                                                   |
| protocol  | string  | no        | 'udp' or 'tcp'. If not provided, listen to both.                                         |
| parse     | Parser  | no        | A function to parse the message. (See [Formats](#other-formats) below)                   |
| sample    | float   | no        | A sample rate, a float between 0 and 1. Will only send data this percentage of the time. |

### File

The file input tails a file on the same machine. Each line represents an access log.

The input accepts the following options.

| Attribute | Type   | Required? | Description                                                                    |
| --------- | ------ | --------- | ------------------------------------------------------------------------------ |
| path      | string | yes       | The path of the file.                                                          |
| parse     | Parser | no        | A function to parse a line from the file (See [Formats](#other-formats) below) |

**Note**: The file input does not read the whole file but starts tailing for logs as soon as Hyperwatch starts.

### HTTP

The HTTP input listens for HTTP requests containing access logs.

The input accepts the following options.

| Attribute | Type   | Required? | Description                                                                  |
| --------- | ------ | --------- | ---------------------------------------------------------------------------- |
| path      | string | yes       | The path where to listen for logs.                                           |
| parse     | Parser | no        | A function to parse the request's body (See [Formats](#other-formats) below) |

**Note**: The input mounts the configured endpoint to the same web server as Hyperwatch.

### WebSocket

The WebSocket input subscribes to a WebSocket server sending access logs (`client`), or listens for WebSocket connections sending access logs (`server`).

As a client, its status shows the version of the Hyperwatch server it's connected to, from the `X-Hyperwatch-Version` header of the handshake, when the server sends one.

The input accepts the following options.

| Attribute        | Type    | Required?                 | Description                                                                                                |
| ---------------- | ------- | ------------------------- | ---------------------------------------------------------------------------------------------------------- |
| type             | string  | no                        | Either 'client' or 'server' (default to 'client')                                                          |
| address          | string  | yes (if type is 'client') | The WebSocket address to connect to (e.g. 'wss://localhost:3000')                                          |
| path             | string  | yes (if type is 'server') | The path where to listen for logs                                                                          |
| parse            | Parser  | no                        | A function to parse the messages (See [Formats](#other-formats) below)                                     |
| sample           | float   | no                        | A sample rate, a float between 0 and 1. Will only send data this percentage of the time.                   |
| reconnectOnClose | boolean | no                        | As a client, reconnect when the connection closes, backing off from 10s up to 5 minutes (default to false) |

### Express

The Express input receives logs from a middleware mounted in an Express application running in the same process as Hyperwatch.

Mount its middleware before the application routes, so every request is logged:

```javascript
const expressInput = input.express.create();
app.use(expressInput.middleware()); // Before application routes
pipeline.registerInput(expressInput);
```

| Attribute | Type    | Required? | Description                                                                             |
| --------- | ------- | --------- | --------------------------------------------------------------------------------------- |
| app       | Express | no        | An Express app to mount the middleware on when the pipeline starts. See the note below. |

**Note**: With the `app` option, the input calls `app.use()` only when the pipeline starts. Routes registered on the app before that run first, and their requests are not logged, even if they are declared after `input.express.create()`. Prefer mounting `middleware()` yourself, as above.

When a route handled the request, the log gets its [`route`](./log.md#route). Its `path` is what OpenTelemetry's Express instrumentation sets in `http.route`: `req.baseUrl` (the path of the router the route is in) followed by the route's path, as declared:

| Declared as                               | `route.path`                  |
| ----------------------------------------- | ----------------------------- |
| `app.get('/v1/:collectiveSlug.json', …)`  | `/v1/:collectiveSlug.json`    |
| `router.get('/users/:id', …)` in `/api`   | `/api/users/:id`              |
| `app.get(/^\/(?<slug>[^/]+)\.json$/i, …)` | `/^\/(?<slug>[^/]+)\.json$/i` |
| `app.get(['/a/:id', '/b/:id'], …)`        | `/a/:id,/b/:id`               |

There is no `route` when no route matched (a 404, a static file). Express has no named routes: `route.name` is only set by the application (below).

`req.baseUrl` is the requested path, not the pattern the router is mounted with: under `app.use('/:slug', router)`, `route.path` has the slug of each request, and a request to `/API/users/1` logs `/API/users/:id`. Hyperwatch doesn't patch Express to read the patterns: set the route yourself there.

`route` is the one of the last route that handled the request: Express never clears `req.route`, and doesn't say when a route hands the request on. A route calling `next()` (the item wasn't found) or `next(err)` keeps it in the log of the response the following middleware sends, the 404 or the error, and a route in a router loses the router's path there (`req.baseUrl` is back to the parent's). Set it to `null` in your 404 and error handlers:

```javascript
app.use((req, res) => {
  req.hyperwatch.route = null;
  res.status(404).send('Not found');
});
```

The application can set `req.hyperwatch.route` before the response ends: its `path` and `name` win over what Express gives (`null`: no route).

```javascript
app.get(/^\/(?<slug>[^/]+)\.json$/i, (req, res) => {
  req.hyperwatch.route = { path: '/:slug.json', name: 'collective.json' };
  // …
});
```

Setting only `name` keeps the path read from Express. For example, to name routes, to give a route declared as a regular expression a readable path, for the rewrite that matched in a Next.js custom server, or for the upstream route of a proxy.

Behind a proxy, `request.address` is the proxy's unless Express trusts it: see [Behind a proxy](./express-embedding.md#behind-a-proxy).

To log the traffic of an application running in a separate process, use the [Hyperwatch Express Logger](https://www.npmjs.com/package/@hyperwatch/express-logger) middleware with the HTTP, WebSocket or syslog input (see the [tutorial](./tutorials/express_input.md)).

## JSON Format

The JSON log parser parses access log in JSON that match the following schema.

```
{
  "$schema": "http://json-schema.org/draft-06/schema#",
  "description": "A representation of an HTTP request as seen from a web server.",
  "type": "object",
  "required": ["request", "response"],
  "properties": {
    "request": {
      "type": "object",
      "required": ["time", "address", "method", "url", "headers"],
      "properties": {
        "time": {
          "type": "string",
          "format": "date-time"
        },
        "address": {
          "type": "string",
          "anyOf": [
            {"format": "ipv4"},
            {"format": "ipv6"}
          ]
        },
        "scheme": {
          "type": "string",
          "enum": ["http", "https"]
        },
        "method": {
          "type": "string"
        },
        "url": {
          "type": "string"
        },
        "captured_headers": {
          "type": "array"
        },
        "headers": {
          "type": "object"
        }
      }
    },
    "response": {
      "type": "object",
      "required": ["status"]
    }
  }
}
```

## Other Formats

### Nginx

The Nginx log format parser allows you to specify a log format using a [Nginx log format specification](http://nginx.org/en/docs/http/ngx_http_log_module.html#log_format).

If you are using Nginx, you can simply copy-and-paste the format specification from the Nginx configuration file to the Hyperwatch input configuration file.

```javascript
{
  parse: format.nginx.parser({
    format:
      '$remote_addr - $remote_user [$time_local] "$request" $status $bytes_sent "$http_referer" "$http_user_agent"',
  }),
}
```

Hyperwatch is distributed with two Nginx formats.

- The default `combined` format:
  `'$remote_addr - $remote_user [$time_local] "$request" $status $bytes_sent "$http_referer" "$http_user_agent"'`

- the `hyperwatch_combined` format that extracts important HTTP headers from the request:
  `'$remote_addr - $remote_user [$time_local] "$request" $status $bytes_sent "$http_referer" "$http_user_agent" "$http_accept" "$http_accept_charset" "$http_accept_encoding" "$http_accept_language" "$http_connection" "$http_dnt" "$http_from" "$http_host"'`.

If possible, we recommend you to use the `hyperwatch_combined` format to take full advantage of the Hyperwatch data augmentation in the pipeline.

### Apache

The Apache log format parser allows you to specify a log format using [Apache log configuration](http://httpd.apache.org/docs/current/mod/mod_log_config.html).

If you are using Apache, you can simply copy-and-paste the format specification from the Apache configuration file to the Hyperwatch input configuration file.

```javascript
{
  parse: format.apache.parser({
    format: '%h %l %u %t "%r" %>s %b "%{Referer}i" "%{User-agent}i"',
  }),
}
```

Hyperwatch is distributed with two Apache formats.

- The default `combined` format:
  `'%h %l %u %t "%r" %>s %b "%{Referer}i" "%{User-agent}i"'`

- the `hyperwatch_combined` format that extracts important HTTP headers from the request:
  `'%h %l %u %t "%r" %>s %b "%{Referer}i" "%{User-agent}i" "%{Accept}i" "%{Accept-Charset}i" "%{Accept-Encoding}i" "%{Accept-Language}i" "%{Connection}i" "%{Dnt}i" "%{From}i" "%{Host}i"'`.

If possible, we recommend you to use the `hyperwatch_combined` format to take full advantage of the Hyperwatch data augmentation in the pipeline.

### Custom

If Hyperwatch does not support your access log format you can implement your own log format parser.

In order to work with Hyperwatch, your format JavaScript module must follow a few simple rules.

1. The module must export a `parser` function
2. The parser function accepts an object containing the options of your format.
3. The parser function must return a parser (see below)

A **parser** is a function that takes a message as a JavaScript string and return a log that conforms to the [specification](./log.md).

If you're using a standard log format, do not hesitate to create a ticket in the Hyperwatch github project to request support for it.

## Examples

### Basic

Simple real-time log processing of [Nginx's predefined combined](http://nginx.org/en/docs/http/ngx_http_log_module.html#log_format) log format with a log file located at `/var/log/nginx/access.log` can be achieved with the following configuration:

```javascript
module.exports = function (hyperwatch) {
  const { pipeline, input, format } = hyperwatch;

  hyperwatch.init();

  const nginxInput = input.file.create({
    path: '/var/log/nginx/access.log',
    parse: format.nginx.parser({ format: format.nginx.formats.combined }),
  });

  pipeline.registerInput(nginxInput);
};
```

When placed in `config/custom.js` it can be used by Hyperwatch with:

```bash
npm start config/custom
```

### Detailed

For more detailed log processing, it is recommended to use the _Hyperwatch combined_ log format:

```nginx
log_format hyperwatch_combined '$remote_addr - $remote_user [$time_local] "$request" $status $bytes_sent "$http_referer" "$http_user_agent" "$http_accept" "$http_accept_charset" "$http_accept_encoding" "$http_accept_language" "$http_connection" "$http_dnt" "$http_from" "$http_host"'
access_log /logs/access.log hyperwatch_combined;
```

With the following configuration for Hyperwatch:

```javascript
const defaultInput = input.file.create({
  path: '/logs/access.log',
  parse: format.nginx.parser({
    format: format.nginx.formats.hyperwatch_combined,
  }),
});
```

### Behind a proxy

If behind a proxy, you might want to also report the `HTTP_X_FORWARDED_FOR` header to allow Hyperwatch to properly detect the client IP address.

```nginx
log_format hyperwatch_combined_with_x_forwarded_for '$remote_addr - $remote_user [$time_local] "$request" $status $bytes_sent "$http_referer" "$http_user_agent" "$http_accept" "$http_accept_charset" "$http_accept_encoding" "$http_accept_language" "$http_connection" "$http_dnt" "$http_from" "$http_host" "$http_x_forwarded_for"'
access_log /logs/access.log hyperwatch_combined_with_x_forwarded_for;
```

With the following configuration for Hyperwatch:

```javascript
const defaultInput = input.file.create({
  path: '/logs/access.log',
  parse: format.nginx.parser({
    format:
      '$remote_addr - $remote_user [$time_local] "$request" $status $bytes_sent "$http_referer" "$http_user_agent" "$http_accept" "$http_accept_charset" "$http_accept_encoding" "$http_accept_language" "$http_connection" "$http_dnt" "$http_from" "$http_host" "$http_x_forwarded_for"',
  }),
});
```
