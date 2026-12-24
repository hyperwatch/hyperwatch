const assert = require('assert');
const { EventEmitter } = require('events');
const http = require('http');
const net = require('net');

const express = require('express');
const WebSocket = require('ws');

const websocket = require('../../src/app/websocket');
const wsServer = require('../../src/app/ws-server');
const constants = require('../../src/constants');
const websocketInput = require('../../src/input/websocket');

/**
 * Create a test server (Express + HTTP + WebSocket routing) wired to the
 * real ws-server module, the same way src/app/index.js does it.
 */
function createTestServer() {
  const app = express();
  const httpServer = http.createServer(app);

  httpServer.on('upgrade', (request, socket, head) => {
    wsServer.handleUpgrade(request, socket, head);
  });

  return { app, httpServer, wsServer };
}

/**
 * Start the server on a random port and return the base URL.
 */
function listen(httpServer) {
  return new Promise((resolve) => {
    httpServer.listen(0, () => {
      const { port } = httpServer.address();
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

/**
 * Connect a WebSocket client and wait for it to open.
 */
function connectWs(url) {
  return new Promise((resolve, reject) => {
    const client = new WebSocket(url);
    client.on('open', () => resolve(client));
    client.on('error', reject);
  });
}

/**
 * Wait for the next message on a WebSocket client.
 */
function nextMessage(client) {
  return new Promise((resolve) => {
    client.once('message', (data) => resolve(data.toString()));
  });
}

/**
 * Close a server and wait for it to finish.
 */
function close(httpServer) {
  return new Promise((resolve) => httpServer.close(resolve));
}

/**
 * Connect with ws options and resolve with the client, or reject with the
 * status of a refused handshake.
 */
function connectWithStatus(url, options) {
  return new Promise((resolve, reject) => {
    const client = new WebSocket(url, options);
    client.on('open', () => resolve(client));
    client.on('unexpected-response', (req, res) =>
      reject(new Error(`Unexpected server response: ${res.statusCode}`))
    );
    client.on('error', reject);
  });
}

/**
 * Run a test with `allowedOrigins` set, then restore it.
 */
async function withAllowedOrigins(origins, fn) {
  const previous = constants.allowedOrigins;
  constants.allowedOrigins = origins;
  try {
    await fn();
  } finally {
    constants.allowedOrigins = previous;
  }
}

describe('WebSocket integration', () => {
  let httpServer, wsServer, baseUrl;

  afterEach(async () => {
    if (httpServer) {
      await close(httpServer);
      httpServer = null;
    }
  });

  describe('ws-server routing', () => {
    it('should connect to a registered WebSocket route', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      baseUrl = await listen(httpServer);

      let handlerCalled = false;
      wsServer.ws('/echo', (client) => {
        handlerCalled = true;
        client.on('message', (msg) => client.send(msg));
      });

      const client = await connectWs(`${baseUrl.replace('http', 'ws')}/echo`);
      assert.strictEqual(handlerCalled, true);

      const msgPromise = nextMessage(client);
      client.send('hello');
      const reply = await msgPromise;
      assert.strictEqual(reply, 'hello');

      client.close();
    });

    it('should reject connections to unregistered paths', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      baseUrl = await listen(httpServer);

      wsServer.ws('/valid', () => {});

      await assert.rejects(
        () => connectWs(`${baseUrl.replace('http', 'ws')}/invalid`),
        (err) => {
          assert.ok(
            err.message.includes('closed') ||
              err.message.includes('socket hang up') ||
              err.message.includes('ECONNRESET') ||
              err.code === 'ECONNRESET'
          );
          return true;
        }
      );
    });

    it('should reject malformed upgrade targets without crashing', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      baseUrl = await listen(httpServer);

      const statusLine = await new Promise((resolve, reject) => {
        const socket = net.connect(httpServer.address().port, '127.0.0.1');
        socket.on('error', reject);
        socket.once('data', (data) => {
          resolve(data.toString().split('\r\n')[0]);
          socket.destroy();
        });
        socket.write(
          'GET //[/ HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n'
        );
      });
      assert.strictEqual(statusLine, 'HTTP/1.1 400 Bad Request');
    });

    it('should match routes exactly, keeping streams that differ by case apart', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      baseUrl = await listen(httpServer);

      wsServer.ws('/logs/team', (client) => client.send('team'));
      wsServer.ws('/logs/TEAM', (client) => client.send('TEAM'));

      const upper = new WebSocket(`${baseUrl.replace('http', 'ws')}/logs/TEAM`);
      assert.strictEqual(await nextMessage(upper), 'TEAM');
      upper.close();

      const lower = new WebSocket(`${baseUrl.replace('http', 'ws')}/logs/team`);
      assert.strictEqual(await nextMessage(lower), 'team');
      lower.close();

      await assert.rejects(() =>
        connectWs(`${baseUrl.replace('http', 'ws')}/logs/Team`)
      );
    });

    it('should parse query parameters onto request.query', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      baseUrl = await listen(httpServer);

      let receivedQuery;
      wsServer.ws('/params', (client, req) => {
        receivedQuery = req.query;
        client.send('ok');
      });

      const client = await connectWs(
        `${baseUrl.replace('http', 'ws')}/params?foo=bar&num=42`
      );
      assert.deepStrictEqual(receivedQuery, { foo: 'bar', num: '42' });

      client.close();
    });

    it('should route multiple paths independently', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      baseUrl = await listen(httpServer);

      const connections = { a: 0, b: 0 };
      wsServer.ws('/route-a', (client) => {
        connections.a++;
        client.on('message', (msg) => client.send(`a:${msg}`));
      });
      wsServer.ws('/route-b', (client) => {
        connections.b++;
        client.on('message', (msg) => client.send(`b:${msg}`));
      });

      const clientA = await connectWs(
        `${baseUrl.replace('http', 'ws')}/route-a`
      );
      const msgPromiseA = nextMessage(clientA);
      clientA.send('ping');
      const msgA = await msgPromiseA;
      assert.strictEqual(msgA, 'a:ping');
      assert.strictEqual(connections.a, 1);
      assert.strictEqual(connections.b, 0);

      const clientB = await connectWs(
        `${baseUrl.replace('http', 'ws')}/route-b`
      );
      const msgPromiseB = nextMessage(clientB);
      clientB.send('ping');
      const msgB = await msgPromiseB;
      assert.strictEqual(msgB, 'b:ping');
      assert.strictEqual(connections.a, 1);
      assert.strictEqual(connections.b, 1);

      clientA.close();
      clientB.close();
    });
  });

  describe('Origin check', () => {
    beforeEach(async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      baseUrl = await listen(httpServer);
      wsServer.ws('/origin-check', (client) =>
        client.on('message', (data) => client.send(data.toString()))
      );
    });

    const url = () => `${baseUrl.replace('http', 'ws')}/origin-check`;

    it('accepts handshakes without an Origin, as services send them', async () => {
      const client = await connectWithStatus(url());
      const message = nextMessage(client);
      client.send('ok');
      assert.strictEqual(await message, 'ok');
      client.close();
    });

    it('refuses handshakes from a browser on another site with a 403', async () => {
      await assert.rejects(
        () => connectWithStatus(url(), { origin: 'https://evil.example' }),
        /Unexpected server response: 403/
      );
    });

    it('refuses an opaque null Origin', async () => {
      await assert.rejects(
        () => connectWithStatus(url(), { origin: 'null' }),
        /Unexpected server response: 403/
      );
    });

    it('accepts a browser on the host it connects to', async () => {
      const client = await connectWithStatus(url(), { origin: baseUrl });
      const message = nextMessage(client);
      client.send('ok');
      assert.strictEqual(await message, 'ok');
      client.close();
    });

    it('refuses the same host on another port or scheme', async () => {
      const { port } = httpServer.address();
      await assert.rejects(
        () =>
          connectWithStatus(url(), { origin: `http://127.0.0.1:${port + 1}` }),
        /Unexpected server response: 403/
      );
      await assert.rejects(
        () => connectWithStatus(url(), { origin: `ftp://127.0.0.1:${port}` }),
        /Unexpected server response: 403/
      );
    });

    it('accepts the origins listed in allowedOrigins, exactly', async () => {
      await withAllowedOrigins(['https://watch.example'], async () => {
        const client = await connectWithStatus(url(), {
          origin: 'https://watch.example',
        });
        const message = nextMessage(client);
        client.send('ok');
        assert.strictEqual(await message, 'ok');
        client.close();
        await assert.rejects(
          () =>
            connectWithStatus(url(), { origin: 'https://watch.example.evil' }),
          /Unexpected server response: 403/
        );
      });
    });
  });

  describe('streamToWebsocket pattern', () => {
    it('should broadcast stream data to connected WebSocket clients', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      baseUrl = await listen(httpServer);

      let mapCallback;
      const mockStream = {
        map(fn, name) {
          mapCallback = fn;
          assert.strictEqual(name, 'ws:/logs/test');
        },
      };

      const originalSetInterval = global.setInterval;
      global.setInterval = () => undefined;
      try {
        websocket.streamToWebsocket('/logs/test', mockStream);
      } finally {
        global.setInterval = originalSetInterval;
      }

      const client = await connectWs(
        `${baseUrl.replace('http', 'ws')}/logs/test?clientId=test1`
      );

      const msgPromise = nextMessage(client);
      mapCallback({ event: 'request', method: 'GET', url: '/api/test' });
      const received = JSON.parse(await msgPromise);

      assert.strictEqual(received.event, 'request');
      assert.strictEqual(received.method, 'GET');
      assert.strictEqual(received.url, '/api/test');

      client.close();
    });

    it('should handle multiple clients with clientId deduplication', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      baseUrl = await listen(httpServer);

      const originalSetInterval = global.setInterval;
      global.setInterval = () => undefined;
      try {
        websocket.streamToWebsocket('/logs/dedup', { map() {} });
      } finally {
        global.setInterval = originalSetInterval;
      }

      const client1 = await connectWs(
        `${baseUrl.replace('http', 'ws')}/logs/dedup?clientId=abc`
      );

      const client2 = new WebSocket(
        `${baseUrl.replace('http', 'ws')}/logs/dedup?clientId=abc`
      );
      await new Promise((resolve) => {
        client2.on('close', resolve);
        client2.on('error', () => {});
      });

      assert.strictEqual(client1.readyState, WebSocket.OPEN);

      client1.close();
    });
  });

  describe('repeated ?clientId=', () => {
    // The client with ?clientId=a&clientId=b is 'b', standalone and mounted:
    // a second client 'b' is turned away, a client 'a' isn't
    async function checkLastValue(url) {
      const first = await connectWs(url('?clientId=a&clientId=b'));
      const duplicate = new WebSocket(url('?clientId=b'));
      duplicate.on('error', () => {});
      const closed = await new Promise((resolve) => {
        const timer = setTimeout(() => resolve(false), 2000);
        duplicate.on('close', () => {
          clearTimeout(timer);
          resolve(true);
        });
      });
      if (!closed) {
        duplicate.terminate();
        first.close();
      }
      assert.ok(closed, "a second client 'b' wasn't turned away");
      const other = await connectWs(url('?clientId=a'));
      assert.strictEqual(first.readyState, WebSocket.OPEN);
      first.close();
      other.close();
    }

    function stream(endpoint) {
      const originalSetInterval = global.setInterval;
      global.setInterval = () => undefined;
      try {
        websocket.streamToWebsocket(endpoint, { map() {} });
      } finally {
        global.setInterval = originalSetInterval;
      }
    }

    it('keeps the last value standalone', async () => {
      stream('/logs/repeated-standalone');
      httpServer = createTestServer().httpServer;
      baseUrl = await listen(httpServer);
      await checkLastValue(
        (query) =>
          `${baseUrl.replace('http', 'ws')}/logs/repeated-standalone${query}`
      );
    });

    it('keeps the last value when mounted', async () => {
      stream('/logs/repeated-mounted');
      const app = express();
      httpServer = http.createServer(app);
      require('../../src/app/mount')(app, {
        server: httpServer,
        path: '/_hw',
      });
      baseUrl = await listen(httpServer);
      await checkLastValue(
        (query) =>
          `${baseUrl.replace('http', 'ws')}/_hw/logs/repeated-mounted${query}`
      );
    });
  });

  describe('WebSocket server input pattern', () => {
    it('should receive messages sent by a WebSocket client', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      baseUrl = await listen(httpServer);

      let resolveReceived;
      const received = new Promise((resolve) => {
        resolveReceived = resolve;
      });
      const input = websocketInput.create({
        type: 'server',
        path: '/input',
      });
      input.start({
        status() {},
        reject: assert.fail,
        success: resolveReceived,
      });

      const client = await connectWs(`${baseUrl.replace('http', 'ws')}/input`);

      client.send(JSON.stringify({ type: 'log', data: 'test' }));
      const message = await received;
      assert.strictEqual(message.get('type'), 'log');
      assert.strictEqual(message.get('data'), 'test');

      client.close();
    });
  });

  describe('HTTP and WebSocket coexistence', () => {
    it('should serve HTTP and WebSocket on the same port', async () => {
      const setup = createTestServer();
      httpServer = setup.httpServer;
      wsServer = setup.wsServer;
      setup.app.get('/health', (req, res) => res.send('ok'));
      baseUrl = await listen(httpServer);

      // Test HTTP using http.get to avoid connection pooling
      const body = await new Promise((resolve, reject) => {
        http
          .get(`${baseUrl}/health`, (res) => {
            let data = '';
            res.on('data', (chunk) => (data += chunk));
            res.on('end', () => resolve(data));
          })
          .on('error', reject);
      });
      assert.strictEqual(body, 'ok');

      // Test WebSocket
      let wsConnected = false;
      wsServer.ws('/ws', (client) => {
        wsConnected = true;
        client.on('message', (msg) => client.send(msg));
      });

      const client = await connectWs(`${baseUrl.replace('http', 'ws')}/ws`);
      assert.strictEqual(wsConnected, true);

      const msgPromise = nextMessage(client);
      client.send('test');
      const msg = await msgPromise;
      assert.strictEqual(msg, 'test');

      client.close();
    });
  });
  describe('Embedding in an Express app', () => {
    const mount = require('../../src/app/mount');

    const credentials = `Basic ${Buffer.from('hyperwatch:secret').toString('base64')}`;
    const headers = { authorization: credentials };

    const auth = (req, res, next) => {
      if (req.headers.authorization === credentials) {
        return next();
      }
      res.status(401).send('Unauthorized');
    };

    /**
     * A host application mounting Hyperwatch under /_hyperwatch, behind
     * authentication, with a catch-all route like a Next.js custom server.
     */
    function createHost({
      middleware = auth,
      fallback,
      caseSensitive = false,
      before,
    } = {}) {
      const app = express();
      app.set('case sensitive routing', caseSensitive);
      const server = http.createServer(app);
      if (before) {
        app.use(before);
      }
      const mounted = mount(app, {
        server,
        path: '/_hyperwatch',
        middleware,
        fallback,
      });
      app.use((req, res) => res.status(200).send('Host page'));
      return { app, server, mounted };
    }

    function streamTo(endpoint) {
      let emit;
      const originalSetInterval = global.setInterval;
      global.setInterval = () => undefined;
      try {
        websocket.streamToWebsocket(endpoint, {
          map(fn) {
            emit = fn;
          },
        });
      } finally {
        global.setInterval = originalSetInterval;
      }
      return (log) => emit(log);
    }

    function connectWithOptions(url, options) {
      return new Promise((resolve, reject) => {
        const client = new WebSocket(url, options);
        client.on('open', () => resolve(client));
        client.on('unexpected-response', (req, res) =>
          reject(new Error(`Unexpected server response: ${res.statusCode}`))
        );
        client.on('error', reject);
      });
    }

    const wsUrl = (path) => `${baseUrl.replace('http', 'ws')}${path}`;

    // Send a raw upgrade request and resolve with the status line of the response
    function rawUpgrade(target) {
      return new Promise((resolve, reject) => {
        const socket = net.connect(httpServer.address().port, '127.0.0.1');
        socket.on('error', reject);
        socket.once('data', (data) => {
          resolve(data.toString().split('\r\n')[0]);
          socket.destroy();
        });
        socket.write(
          `GET ${target} HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`
        );
      });
    }

    function httpStatus(path, options = {}) {
      return new Promise((resolve, reject) => {
        http
          .get(`${baseUrl}${path}`, options, (res) => {
            res.resume();
            resolve(res.statusCode);
          })
          .on('error', reject);
      });
    }

    const teapot = (req, socket) =>
      socket.end("HTTP/1.1 418 I'm a Teapot\r\nConnection: close\r\n\r\n");

    describe('mount() contract', () => {
      it('validates its arguments before registering anything', () => {
        const app = express();
        const server = http.createServer(app);
        const before = app.router.stack.length;

        assert.throws(() => mount({}, { server, path: '/_hw' }), TypeError);
        assert.throws(() => mount(app, { path: '/_hw' }), /\{ server \}/);
        assert.throws(() => mount(app, { server, path: '_hw' }), TypeError);
        assert.throws(() => mount(app, { server, path: '/_hw/' }), TypeError);
        assert.throws(
          () => mount(app, { server, path: '/_hw', middleware: 'auth' }),
          /middleware must be a function or an array/
        );
        assert.throws(
          () => mount(app, { server, path: '/_hw', fallback: true }),
          /fallback must be a function/
        );

        assert.strictEqual(app.router.stack.length, before);
        assert.strictEqual(server.listenerCount('upgrade'), 0);
      });

      it('uses the supplied server without listening', () => {
        const { server } = createHost();
        assert.strictEqual(server.listening, false);
        assert.strictEqual(server.listenerCount('upgrade'), 1);
      });

      it('registers the routes where it is called, keeping middleware order', async () => {
        const seen = [];
        streamTo('/logs/mount-order');
        const app = express();
        httpServer = http.createServer(app);
        app.use((req, res, next) => {
          seen.push(`before ${req.path}`);
          next();
        });
        mount(app, {
          server: httpServer,
          path: '/_hyperwatch',
          middleware: auth,
        });
        app.use((req, res) => {
          seen.push(`after ${req.path}`);
          res.send('Host page');
        });
        baseUrl = await listen(httpServer);

        assert.strictEqual(
          await httpStatus('/_hyperwatch/nodes.json', { headers }),
          200
        );
        const client = await connectWithOptions(
          wsUrl('/_hyperwatch/logs/mount-order'),
          { headers }
        );
        client.close();
        assert.strictEqual(await httpStatus('/page'), 200);

        // Middleware registered before mount() runs for HTTP and WebSocket,
        // routes registered after it never see Hyperwatch requests
        assert.deepStrictEqual(seen, [
          'before /_hyperwatch/nodes.json',
          'before /_hyperwatch/logs/mount-order',
          'before /page',
          'after /page',
        ]);
      });

      it('applies an array of middleware to HTTP requests and upgrades', async () => {
        streamTo('/logs/mount-array');
        const calls = [];
        const trace = (req, res, next) => {
          calls.push(req.headers.upgrade ? 'upgrade' : 'http');
          next();
        };
        httpServer = createHost({ middleware: [trace, auth] }).server;
        baseUrl = await listen(httpServer);

        assert.strictEqual(await httpStatus('/_hyperwatch/nodes.json'), 401);
        await assert.rejects(
          () => connectWithOptions(wsUrl('/_hyperwatch/logs/mount-array')),
          /Unexpected server response: 401/
        );
        const client = await connectWithOptions(
          wsUrl('/_hyperwatch/logs/mount-array'),
          { headers }
        );
        client.close();
        assert.deepStrictEqual(calls, ['http', 'upgrade', 'upgrade']);
      });

      it('works without middleware', async () => {
        streamTo('/logs/mount-open');
        httpServer = createHost({ middleware: [] }).server;
        baseUrl = await listen(httpServer);

        assert.strictEqual(await httpStatus('/_hyperwatch/nodes.json'), 200);
        const client = await connectWithOptions(
          wsUrl('/_hyperwatch/logs/mount-open')
        );
        client.close();
      });

      it('throws when mounted twice on the same server, before registering anything', () => {
        const { app, server } = createHost();
        const routes = app.router.stack.length;
        assert.throws(
          () => mount(app, { server, path: '/_other', middleware: auth }),
          /already mounted on this server/
        );
        assert.strictEqual(app.router.stack.length, routes);
        assert.strictEqual(server.listenerCount('upgrade'), 1);
      });

      it('refuses to mount the same app path again, even after detachUpgrades()', async () => {
        streamTo('/logs/mount-remount');
        // Mounted without authentication
        const { app, server, mounted } = createHost({ middleware: [] });
        httpServer = server;
        baseUrl = await listen(httpServer);
        mounted.detachUpgrades();

        const rejectAll = (req, res) => res.status(401).send('Unauthorized');
        const routes = app.router.stack.length;
        // Mounting again with authentication can't protect the existing routes
        assert.throws(
          () =>
            mount(app, { server, path: '/_hyperwatch', middleware: rejectAll }),
          /already mounted on this app at \/_hyperwatch/
        );
        // Same path as Express routes it (case-insensitive by default)
        assert.throws(
          () =>
            mount(app, { server, path: '/_HYPERWATCH', middleware: rejectAll }),
          /already mounted on this app/
        );
        // Same app and path, on another server
        assert.throws(
          () =>
            mount(app, {
              server: http.createServer(app),
              path: '/_hyperwatch',
              middleware: rejectAll,
            }),
          /already mounted on this app/
        );
        assert.strictEqual(app.router.stack.length, routes);
        assert.strictEqual(server.listenerCount('upgrade'), 0);

        // The original routes still answer, as documented
        assert.strictEqual(await httpStatus('/_hyperwatch/nodes.json'), 200);
      });

      it('allows another case of the path when the app routes case-sensitively', () => {
        const { app } = createHost({ caseSensitive: true });
        const other = http.createServer(app);
        assert.doesNotThrow(() =>
          mount(app, { server: other, path: '/_HYPERWATCH', middleware: auth })
        );
      });

      it('detachUpgrades() only stops WebSocket handling, and releases the server', async () => {
        streamTo('/logs/mount-detach');
        const { app, server, mounted } = createHost();
        httpServer = server;
        baseUrl = await listen(httpServer);

        mounted.detachUpgrades();
        mounted.detachUpgrades();
        assert.strictEqual(server.listenerCount('upgrade'), 0);

        // The HTTP routes stay mounted: Express can't remove them
        assert.strictEqual(
          await httpStatus('/_hyperwatch/nodes.json', { headers }),
          200
        );
        // Upgrades are no longer handled by Hyperwatch
        await assert.rejects(() =>
          connectWithOptions(wsUrl('/_hyperwatch/logs/mount-detach'), {
            headers,
          })
        );

        // The server can be mounted on again
        const again = mount(app, { server, path: '/_hw2', middleware: auth });
        assert.strictEqual(server.listenerCount('upgrade'), 1);
        again.detachUpgrades();
      });
    });

    it('accepts the legacy websocket middleware in app.use', () => {
      assert.doesNotThrow(() => express().use('/_hyperwatch', auth, websocket));
    });

    it('streams logs under the mount path', async () => {
      const emit = streamTo('/logs/embedded');
      httpServer = createHost().server;
      baseUrl = await listen(httpServer);

      const client = await connectWithOptions(
        wsUrl('/_hyperwatch/logs/embedded'),
        { headers }
      );
      const message = nextMessage(client);
      emit({ request: { url: '/' } });
      assert.deepStrictEqual(JSON.parse(await message), {
        request: { url: '/' },
      });
      client.close();
    });

    it('rejects unauthenticated upgrades through the Express chain', async () => {
      streamTo('/logs/embedded-auth');
      httpServer = createHost().server;
      baseUrl = await listen(httpServer);

      await assert.rejects(
        () => connectWithOptions(wsUrl('/_hyperwatch/logs/embedded-auth')),
        /Unexpected server response: 401/
      );
    });

    it('keeps the status of middleware errors', async () => {
      streamTo('/logs/embedded-error');
      const unavailable = (req, res, next) => {
        const error = new Error('Service unavailable');
        error.status = 503;
        next(error);
      };
      const { app, server } = createHost({ middleware: unavailable });
      app.set('env', 'test');
      httpServer = server;
      baseUrl = await listen(httpServer);

      await assert.rejects(
        () =>
          connectWithOptions(wsUrl('/_hyperwatch/logs/embedded-error'), {
            headers,
          }),
        /Unexpected server response: 503/
      );
    });

    it('answers 404 for an unknown route under the mount path', async () => {
      httpServer = createHost().server;
      baseUrl = await listen(httpServer);

      await assert.rejects(
        () =>
          connectWithOptions(wsUrl('/_hyperwatch/logs/unknown'), { headers }),
        /Unexpected server response: 404/
      );
    });

    it('refuses authenticated upgrades from another site with a 403', async () => {
      streamTo('/logs/embedded-origin');
      httpServer = createHost().server;
      baseUrl = await listen(httpServer);

      await assert.rejects(
        () =>
          connectWithOptions(wsUrl('/_hyperwatch/logs/embedded-origin'), {
            headers,
            origin: 'https://evil.example',
          }),
        /Unexpected server response: 403/
      );
      // Authentication still answers first
      await assert.rejects(
        () =>
          connectWithOptions(wsUrl('/_hyperwatch/logs/embedded-origin'), {
            origin: 'https://evil.example',
          }),
        /Unexpected server response: 401/
      );
    });

    it('accepts authenticated upgrades from a dashboard on the same host', async () => {
      const emit = streamTo('/logs/embedded-same-host');
      httpServer = createHost().server;
      baseUrl = await listen(httpServer);

      const client = await connectWithOptions(
        wsUrl('/_hyperwatch/logs/embedded-same-host'),
        { headers, origin: baseUrl }
      );
      const message = nextMessage(client);
      emit({ ok: true });
      assert.deepStrictEqual(JSON.parse(await message), { ok: true });
      client.close();
    });

    it('accepts upgrades from the origins listed in allowedOrigins', async () => {
      const emit = streamTo('/logs/embedded-allowed');
      httpServer = createHost().server;
      baseUrl = await listen(httpServer);

      await withAllowedOrigins(['https://watch.example'], async () => {
        const client = await connectWithOptions(
          wsUrl('/_hyperwatch/logs/embedded-allowed'),
          { headers, origin: 'https://watch.example' }
        );
        const message = nextMessage(client);
        emit({ ok: true });
        assert.deepStrictEqual(JSON.parse(await message), { ok: true });
        client.close();
      });
    });

    it('leaves routes outside the mount path to other listeners, even with a Hyperwatch suffix', async () => {
      streamTo('/logs/embedded-suffix');
      httpServer = createHost().server;
      const other = new WebSocket.Server({ noServer: true });
      httpServer.on('upgrade', (req, socket, head) => {
        if (req.url === '/other/logs/embedded-suffix') {
          other.handleUpgrade(req, socket, head, (client) =>
            client.send('other service')
          );
        }
      });
      baseUrl = await listen(httpServer);

      const client = new WebSocket(wsUrl('/other/logs/embedded-suffix'));
      assert.strictEqual(await nextMessage(client), 'other service');
      client.close();
      other.close();
    });

    it('sends only the upgrades it does not own to the fallback', async () => {
      const emit = streamTo('/logs/embedded-fallback');
      // A framework with its own upgrade handling, like Next.js, which ends
      // the socket of upgrades it doesn't serve. It only listens to the
      // fallback channel, so it never sees Hyperwatch upgrades.
      const framework = new EventEmitter();
      const seen = [];
      framework.on('upgrade', (req, socket) => {
        seen.push(req.url);
        setTimeout(() => socket.end(), 10);
      });
      httpServer = createHost({
        fallback: (req, socket, head) =>
          framework.emit('upgrade', req, socket, head),
      }).server;
      baseUrl = await listen(httpServer);

      const client = await connectWithOptions(
        wsUrl('/_hyperwatch/logs/embedded-fallback'),
        { headers }
      );
      await assert.rejects(() => connectWs(wsUrl('/_next/hmr')));

      await new Promise((resolve) => setTimeout(resolve, 50));
      assert.strictEqual(client.readyState, WebSocket.OPEN);
      const message = nextMessage(client);
      emit({ ok: true });
      assert.deepStrictEqual(JSON.parse(await message), { ok: true });
      assert.deepStrictEqual(seen, ['/_next/hmr']);
      client.close();
    });

    // Send a raw upgrade request and resolve with the status line of the
    // response once the server closes the connection, or 'no response' when
    // it's left hanging
    function rawUpgradeClosed(target) {
      return new Promise((resolve, reject) => {
        const socket = net.connect(httpServer.address().port, '127.0.0.1');
        let response = '';
        socket.setTimeout(1000, () => {
          resolve('no response');
          socket.destroy();
        });
        socket.on('error', reject);
        socket.on('data', (data) => (response += data));
        socket.on('close', () => resolve(response.split('\r\n')[0]));
        socket.write(
          `GET ${target} HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`
        );
      });
    }

    it('closes upgrades nobody handles with a 404', async () => {
      httpServer = createHost().server;
      baseUrl = await listen(httpServer);

      assert.strictEqual(
        await rawUpgradeClosed('/other'),
        'HTTP/1.1 404 Not Found'
      );
    });

    it('leaves upgrades to a listener added after mount(), without a 404', async () => {
      httpServer = createHost().server;
      // Like Next.js, which adds its listener with its first request
      httpServer.on('upgrade', teapot);
      baseUrl = await listen(httpServer);

      assert.strictEqual(
        await rawUpgradeClosed('/other'),
        "HTTP/1.1 418 I'm a Teapot"
      );
    });

    // The whole response to a raw upgrade request, once the server closes
    // the connection
    function rawUpgradeResponse(target) {
      return new Promise((resolve, reject) => {
        const socket = net.connect(httpServer.address().port, '127.0.0.1');
        let response = '';
        socket.setTimeout(1000, () => {
          resolve(response);
          socket.destroy();
        });
        socket.on('error', reject);
        socket.on('data', (data) => (response += data));
        socket.on('close', () => resolve(response));
        socket.write(
          `GET ${target} HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`
        );
      });
    }

    // Fails on errors thrown outside the test, e.g. writing to an ended socket
    async function withoutUncaughtErrors(fn) {
      const errors = [];
      const onError = (err) => errors.push(err);
      process.on('uncaughtException', onError);
      try {
        await fn();
        await new Promise((resolve) => setTimeout(resolve, 50));
      } finally {
        process.off('uncaughtException', onError);
      }
      assert.deepStrictEqual(errors, []);
    }

    it('leaves upgrades to a once() listener added before mount(), without a 404', async () => {
      const app = express();
      httpServer = http.createServer(app);
      // Node removes it just before calling it
      httpServer.once('upgrade', teapot);
      mount(app, { server: httpServer, path: '/_hyperwatch' });
      baseUrl = await listen(httpServer);

      await withoutUncaughtErrors(async () => {
        const response = await rawUpgradeResponse('/other');
        assert.match(response, /^HTTP\/1\.1 418/);
        assert.doesNotMatch(response, /404/);
        // Once it's gone, the next upgrade nobody handles gets the 404
        assert.match(await rawUpgradeResponse('/other'), /^HTTP\/1\.1 404/);
      });
    });

    it('leaves an upgrade kept open by a once() listener prepended after mount()', async () => {
      httpServer = createHost().server;
      const other = new WebSocket.Server({ noServer: true });
      // Runs before Hyperwatch's listener and is removed before it: the
      // WebSocket it opens must not get a 404 appended
      httpServer.prependOnceListener('upgrade', (req, socket, head) => {
        other.handleUpgrade(req, socket, head, (client) =>
          setTimeout(() => client.send('still open'), 50)
        );
      });
      baseUrl = await listen(httpServer);

      await withoutUncaughtErrors(async () => {
        const client = await connectWs(wsUrl('/other'));
        assert.strictEqual(await nextMessage(client), 'still open');
        assert.strictEqual(client.readyState, WebSocket.OPEN);
        client.close();
      });
      other.close();
    });

    it("doesn't write a 404 to a socket another listener already ended", async () => {
      httpServer = createHost().server;
      // Runs before Hyperwatch's listener, and is removed before it counts
      httpServer.prependOnceListener('upgrade', teapot);
      baseUrl = await listen(httpServer);

      await withoutUncaughtErrors(async () => {
        const response = await rawUpgradeResponse('/other');
        assert.match(response, /^HTTP\/1\.1 418/);
        assert.doesNotMatch(response, /404/);
      });
    });

    it('gives upgrades nobody handles to the fallback, without a 404', async () => {
      httpServer = createHost({ fallback: teapot }).server;
      baseUrl = await listen(httpServer);

      assert.strictEqual(
        await rawUpgradeClosed('/other'),
        "HTTP/1.1 418 I'm a Teapot"
      );
    });

    it('rejects malformed upgrade targets without crashing', async () => {
      let fallbackCalled = false;
      httpServer = createHost({
        fallback: () => (fallbackCalled = true),
      }).server;
      baseUrl = await listen(httpServer);

      assert.strictEqual(await rawUpgrade('//[/'), 'HTTP/1.1 400 Bad Request');
      assert.strictEqual(
        await rawUpgrade('http://example.org/_hyperwatch/logs/raw'),
        'HTTP/1.1 400 Bad Request'
      );
      assert.strictEqual(fallbackCalled, false);
      // The server is still up
      assert.strictEqual(await httpStatus('/'), 200);
    });

    it('matches the mount path case-insensitively by default, like Express', async () => {
      streamTo('/logs/embedded-case');
      httpServer = createHost({ fallback: teapot }).server;
      baseUrl = await listen(httpServer);

      // HTTP and WebSocket both reach authentication
      assert.strictEqual(await httpStatus('/_HYPERWATCH/nodes.json'), 401);
      await assert.rejects(
        () => connectWithOptions(wsUrl('/_HYPERWATCH/logs/embedded-case')),
        /Unexpected server response: 401/
      );

      const client = await connectWithOptions(
        wsUrl('/_HyperWatch/LOGS/embedded-case'),
        { headers }
      );
      client.close();
    });

    it('matches the mount path case-sensitively when the app does', async () => {
      streamTo('/logs/embedded-sensitive');
      httpServer = createHost({ caseSensitive: true, fallback: teapot }).server;
      baseUrl = await listen(httpServer);

      // Neither HTTP nor WebSocket reach Hyperwatch
      assert.strictEqual(
        await httpStatus('/_HYPERWATCH/nodes.json', { headers }),
        200 // the host's catch-all page
      );
      await assert.rejects(
        () =>
          connectWithOptions(wsUrl('/_HYPERWATCH/logs/embedded-sensitive'), {
            headers,
          }),
        /Unexpected server response: 418/
      );

      const client = await connectWithOptions(
        wsUrl('/_hyperwatch/logs/embedded-sensitive'),
        { headers }
      );
      client.close();
    });

    it('still serves the HTTP API under the mount path', async () => {
      httpServer = createHost().server;
      baseUrl = await listen(httpServer);
      assert.strictEqual(
        await httpStatus('/_hyperwatch/nodes.json', { headers }),
        200
      );
    });
  });
});
