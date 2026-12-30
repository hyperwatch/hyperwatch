const assert = require('assert');

const useragent = require('@hyperwatch/useragent');
const { fromJS } = require('immutable');

const html = require('../../src/app/html');
const spider360Ips = require('../../src/data/360spider-ips.json');
const ccbotIps = require('../../src/data/ccbot-ips.json');
const claudeBotIps = require('../../src/data/claude-bot-ips.json');
const daumBotIps = require('../../src/data/daumbot-ips.json');
const keenableUserIps = require('../../src/data/keenable-user-ips.json');
const keenableBotIps = require('../../src/data/keenablebot-ips.json');
const perplexityUserIps = require('../../src/data/perplexity-user-ips.json');
const perplexityBotIps = require('../../src/data/perplexitybot-ips.json');
const { logMatches } = require('../../src/lib/util');
const identity = require('../../src/modules/identity.js');

const claudeFamilies = [
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'Claude-Web',
  'anthropic-ai',
];

function log({ family, address, hostname, verified }) {
  return fromJS({
    request: { address },
    address: { value: address, hostname },
    agent: { family },
    ...(verified !== undefined && { hostname: { value: hostname, verified } }),
  });
}

describe('identity', () => {
  describe('Claude', () => {
    it('should not trust a reverse DNS claim from shared cloud hosting', () => {
      // Any EC2 instance in us-east-2 gets this PTR suffix by default, so it
      // proves nothing about the operator.
      const result = identity.augment(
        log({
          family: 'ClaudeBot',
          address: '3.142.252.166',
          hostname: 'ec2-3-142-252-166.us-east-2.compute.amazonaws.com',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify an address outside the published ranges', () => {
      for (const family of claudeFamilies) {
        const result = identity.augment(log({ family, address: '8.8.8.8' }));
        assert.strictEqual(result.get('identity'), undefined);
      }
    });

    // Skipped until `node scripts/fetch-ips.js` has been run
    (claudeBotIps.length > 0 ? it : it.skip)(
      'should identify every Claude family from a published range',
      () => {
        const address = claudeBotIps[0].split('/')[0];
        for (const family of claudeFamilies) {
          const result = identity.augment(log({ family, address }));
          assert.strictEqual(result.get('identity'), 'Claude');
        }
      }
    );
  });

  describe('Common Crawl', () => {
    // The first address of each range, so a refresh of ccbot-ips.json
    // (`node scripts/fetch-ips.js`) never breaks the tests
    const published = ccbotIps.map((cidr) => cidr.split('/')[0]);

    it('should identify CCBot from every published range', () => {
      assert.ok(published.length > 0);
      for (const address of published) {
        const result = identity.augment(log({ family: 'CCBot', address }));
        assert.strictEqual(result.get('identity'), 'Common Crawl');
      }
    });

    it('should not trust an EC2 hostname outside the published ranges', () => {
      // Any EC2 instance in us-east-1 gets this PTR suffix
      const result = identity.augment(
        log({
          family: 'CCBot',
          address: '3.80.0.1',
          hostname: 'ec2-3-80-0-1.compute-1.amazonaws.com',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify another agent from a published range', () => {
      const result = identity.augment(
        log({ family: 'Chrome', address: published[0] })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Slack', () => {
    const cases = [
      ['Slackbot-LinkExpanding', 'ec2-3-80-0-1.compute-1.amazonaws.com'],
      ['Slack-ImgProxy', 'ec2-3-80-0-1.compute-1.amazonaws.com'],
      ['Slack-ImgProxy', 'ec2-13-40-69-109.eu-west-2.compute.amazonaws.com'],
    ];

    for (const [family, hostname] of cases) {
      it(`should identify ${family} from ${hostname}`, () => {
        const result = identity.augment(
          log({ family, address: '203.0.113.7', hostname })
        );
        assert.strictEqual(result.get('identity'), 'Slack');
      });
    }

    it('should not identify Slack-ImgProxy outside EC2', () => {
      const result = identity.augment(
        log({
          family: 'Slack-ImgProxy',
          address: '203.0.113.7',
          hostname: 'host.example.com',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Perplexity', () => {
    // The first address of each published range, so a refresh
    // (`node scripts/fetch-ips.js`) never breaks the tests
    const first = (ranges) => ranges.map((cidr) => cidr.split('/')[0]);

    it('should identify PerplexityBot from every published range', () => {
      assert.ok(perplexityBotIps.length > 0);
      for (const address of first(perplexityBotIps)) {
        const result = identity.augment(
          log({ family: 'PerplexityBot', address })
        );
        assert.strictEqual(result.get('identity'), 'Perplexity');
      }
    });

    it('should identify Perplexity-User from every published range', () => {
      assert.ok(perplexityUserIps.length > 0);
      for (const address of first(perplexityUserIps)) {
        const result = identity.augment(
          log({ family: 'Perplexity-User', address })
        );
        assert.strictEqual(result.get('identity'), 'Perplexity');
      }
    });

    it('should not trust an EC2 hostname outside the published ranges', () => {
      // Any EC2 instance in us-east-1 gets this PTR suffix
      const result = identity.augment(
        log({
          family: 'PerplexityBot',
          address: '3.80.0.1',
          hostname: 'ec2-3-80-0-1.compute-1.amazonaws.com',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify a PerplexityBot UA from elsewhere', () => {
      // Seen on another site: Google Cloud, in neither list
      const result = identity.augment(
        log({ family: 'PerplexityBot', address: '35.202.236.104' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should check each agent against its own list', () => {
      const result = identity.augment(
        log({ family: 'Perplexity-User', address: first(perplexityBotIps)[0] })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Keenable', () => {
    // The first address of each published range, so a refresh
    // (`node scripts/fetch-ips.js`) never breaks the tests
    const first = (ranges) => ranges.map((cidr) => cidr.split('/')[0]);

    it('should identify KeenableBot from every published range', () => {
      assert.ok(keenableBotIps.length > 0);
      for (const address of first(keenableBotIps)) {
        const result = identity.augment(
          log({ family: 'KeenableBot', address })
        );
        assert.strictEqual(result.get('identity'), 'Keenable');
      }
    });

    it('should identify Keenable-User from every published range', () => {
      assert.ok(keenableUserIps.length > 0);
      for (const address of first(keenableUserIps)) {
        const result = identity.augment(
          log({ family: 'Keenable-User', address })
        );
        assert.strictEqual(result.get('identity'), 'Keenable');
      }
    });

    it('should not trust a Google Cloud hostname outside the published ranges', () => {
      const result = identity.augment(
        log({
          family: 'KeenableBot',
          address: '35.202.236.104',
          hostname: '104.236.202.35.bc.googleusercontent.com',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should check each agent against its own list', () => {
      const result = identity.augment(
        log({ family: 'Keenable-User', address: first(keenableBotIps)[0] })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Meta', () => {
    const metaFamilies = [
      'meta-externalads',
      'meta-externalagent',
      'meta-webindexer',
      'Hyperlink',
    ];

    it('should identify an address in the Meta network', () => {
      for (const family of metaFamilies) {
        for (const address of ['2a03:2880:f800:1::', '57.141.2.18']) {
          const result = identity.augment(log({ family, address }));
          assert.strictEqual(result.get('identity'), 'Meta');
        }
      }
    });

    it('should not identify an address outside the Meta network', () => {
      for (const family of metaFamilies) {
        const result = identity.augment(
          log({ family, address: '203.0.113.7' })
        );
        assert.strictEqual(result.get('identity'), undefined);
      }
    });

    it('should not trust Cloudflare Workers egress', () => {
      // Shared by every Cloudflare Worker, so anyone can send a Meta UA from it
      for (const family of metaFamilies) {
        const result = identity.augment(
          log({ family, address: '2a06:98c0:3600::103' })
        );
        assert.strictEqual(result.get('identity'), undefined);
      }
    });
  });

  describe('Facebook', () => {
    it('should identify FacebookBot from the Meta network', () => {
      const result = identity.augment(
        log({ family: 'FacebookBot', address: '57.141.2.18' })
      );
      assert.strictEqual(result.get('identity'), 'Facebook');
    });

    it('should not identify FacebookBot from elsewhere', () => {
      // Seen in production from residential addresses
      const result = identity.augment(
        log({ family: 'FacebookBot', address: '87.122.0.102' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Reflection', () => {
    it('should identify a reflection.ai hostname', () => {
      const result = identity.augment(
        log({
          family: 'Reflectionbot',
          address: '16.216.88.112',
          hostname: 'reflectionbot-88-112.reflection.ai',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'Reflection');
    });

    it('should not identify an unconfirmed hostname', () => {
      const result = identity.augment(
        log({
          family: 'Reflectionbot',
          address: '8.8.8.8',
          hostname: 'reflectionbot-88-112.reflection.ai',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify without a hostname', () => {
      const result = identity.augment(
        log({ family: 'Reflectionbot', address: '8.8.8.8' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('EcoGPT', () => {
    it('should identify HyperSearchBot by its hypersearchbot.ecogpt.com hostname', () => {
      const result = identity.augment(
        log({
          family: 'HyperSearchBot',
          address: '192.0.2.1',
          hostname: 'crawl-192-0-2-1.hypersearchbot.ecogpt.com',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'EcoGPT');
    });

    it('should not identify an unconfirmed hostname', () => {
      const result = identity.augment(
        log({
          family: 'HyperSearchBot',
          address: '192.0.2.1',
          hostname: 'crawl-192-0-2-1.hypersearchbot.ecogpt.com',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('CMU', () => {
    it('should identify ClueWeb-Crawler by its lti.cs.cmu.edu hostname', () => {
      const result = identity.augment(
        log({
          family: 'ClueWeb-Crawler',
          address: '192.0.2.1',
          hostname: 'crawl-b322-p06.lti.cs.cmu.edu',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'CMU');
    });

    it('should not identify an unconfirmed hostname', () => {
      const result = identity.augment(
        log({
          family: 'ClueWeb-Crawler',
          address: '192.0.2.1',
          hostname: 'crawl-b322-p06.lti.cs.cmu.edu',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify without a hostname', () => {
      const result = identity.augment(
        log({ family: 'ClueWeb-Crawler', address: '192.0.2.1' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('SEOkicks', () => {
    it('should identify a seokicks.de hostname', () => {
      const result = identity.augment(
        log({
          family: 'SEOkicks',
          address: '135.181.210.147',
          hostname: 'c10.seokicks.de',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'SEOkicks');
    });

    it('should not identify an unconfirmed hostname', () => {
      const result = identity.augment(
        log({
          family: 'SEOkicks',
          address: '8.8.8.8',
          hostname: 'c10.seokicks.de',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify without a hostname', () => {
      const result = identity.augment(
        log({ family: 'SEOkicks', address: '8.8.8.8' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Semrush', () => {
    it('should identify SiteAuditBot by its semrush.com hostname', () => {
      const result = identity.augment(
        log({
          family: 'SiteAuditBot',
          address: '85.208.98.194',
          hostname: '66.siteaudit.bot.semrush.com',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'Semrush');
    });

    it('should not identify an unconfirmed hostname', () => {
      const result = identity.augment(
        log({
          family: 'SiteAuditBot',
          address: '8.8.8.8',
          hostname: '66.siteaudit.bot.semrush.com',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify SiteAuditBot without a semrush.com hostname', () => {
      const result = identity.augment(
        log({ family: 'SiteAuditBot', address: '8.8.8.8' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should identify SemrushBot from the Semrush range without a hostname', () => {
      const result = identity.augment(
        log({ family: 'SemrushBot', address: '85.208.98.18' })
      );
      assert.strictEqual(result.get('identity'), 'Semrush');
    });

    it('should not identify SemrushBot outside the Semrush range', () => {
      const result = identity.augment(
        log({ family: 'SemrushBot', address: '85.208.99.18' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should identify an unlisted crawler by its semrush.com hostname', () => {
      const result = identity.augment(
        log({
          family: 'SemrushBot-XYZ',
          address: '85.208.98.194',
          hostname: '1.bot.semrush.com',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'Semrush');
    });

    it('should not identify an unlisted crawler with an unconfirmed hostname', () => {
      const result = identity.augment(
        log({
          family: 'SemrushBot-XYZ',
          address: '8.8.8.8',
          hostname: '1.bot.semrush.com',
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Amazon Quick', () => {
    it('should identify Amazon Quick from a published range', () => {
      const result = identity.augment(
        log({ family: 'amazon-Quick-on-behalf-of', address: '52.23.63.230' })
      );
      assert.strictEqual(result.get('identity'), 'Amazon Quick');
    });

    it('should identify Amazon Quick in another region', () => {
      const result = identity.augment(
        log({ family: 'amazon-Quick-on-behalf-of', address: '52.210.255.244' })
      );
      assert.strictEqual(result.get('identity'), 'Amazon Quick');
    });

    it('should not identify Amazon Quick outside the published ranges', () => {
      // Elsewhere in AWS us-east-1
      const result = identity.augment(
        log({ family: 'amazon-Quick-on-behalf-of', address: '52.23.63.200' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify another agent from an Amazon Quick range', () => {
      const result = identity.augment(
        log({ family: 'curl', address: '52.23.63.230' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('GitHub Camo', () => {
    it('should identify github-camo from a GitHub service range', () => {
      const result = identity.augment(
        log({ family: 'github-camo', address: '140.82.115.88' })
      );
      assert.strictEqual(result.get('identity'), 'GitHub Camo');
    });

    it('should identify github-camo from 9.234.0.0/17', () => {
      const result = identity.augment(
        log({ family: 'github-camo', address: '9.234.106.63' })
      );
      assert.strictEqual(result.get('identity'), 'GitHub Camo');
    });

    it('should not identify github-camo from another Actions range', () => {
      const result = identity.augment(
        log({ family: 'github-camo', address: '4.148.0.1' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify github-camo outside the published ranges', () => {
      const result = identity.augment(
        log({ family: 'github-camo', address: '203.0.113.7' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify another agent from a GitHub range', () => {
      const result = identity.augment(
        log({ family: 'Chrome', address: '9.234.106.63' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Google', () => {
    it('should identify the Google Docs proxy by its parsed family', () => {
      const result = identity.augment(
        log({
          family: 'docs.google.com',
          address: '74.125.208.67',
          hostname: 'google-proxy-74-125-208-67.google.com',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'Google Proxy');
    });

    it('should not identify the Google Docs proxy without a google.com hostname', () => {
      const result = identity.augment(
        log({ family: 'docs.google.com', address: '203.0.113.7' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Exa', () => {
    const exa = (family, signatureAgent) =>
      identity.augment(
        fromJS({
          request: {
            address: '192.0.2.1',
            headers: signatureAgent
              ? { 'signature-agent': signatureAgent }
              : {},
          },
          address: { value: '192.0.2.1' },
          agent: { family },
        })
      );

    it('should identify each crawler from its own Signature-Agent', () => {
      assert.strictEqual(
        exa('ExaSearchBot', '"https://crawler.exa.ai"').get('identity'),
        'Exa'
      );
      assert.strictEqual(
        exa('ExaSearchBot-Images', '"https://images.crawler.exa.ai"').get(
          'identity'
        ),
        'Exa'
      );
    });

    it('should parse the image crawler documented user agent', () => {
      assert.strictEqual(
        useragent.parse('ExaSearchBot-Images').family,
        'ExaSearchBot-Images'
      );
    });

    it('should not identify a crawler without its Signature-Agent', () => {
      assert.strictEqual(exa('ExaSearchBot-Images').get('identity'), undefined);
      assert.strictEqual(
        exa('ExaSearchBot-Images', '"https://crawler.exa.ai"').get('identity'),
        undefined
      );
      assert.strictEqual(
        exa('ExaSearchBot', '"https://images.crawler.exa.ai"').get('identity'),
        undefined
      );
      assert.strictEqual(
        exa('ExaSearchBot', '"https://crawler.exa.ai.example.com"').get(
          'identity'
        ),
        undefined
      );
    });
  });

  describe('Linkup', () => {
    it('should identify an address in the published list', () => {
      const result = identity.augment(
        log({ family: 'LinkupBot', address: '35.198.113.100' })
      );
      assert.strictEqual(result.get('identity'), 'Linkup');
    });

    it('should not identify an address outside the published list', () => {
      const result = identity.augment(
        log({ family: 'LinkupBot', address: '35.198.113.101' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  // Published lists, checked next to the hostname rules
  describe('published lists', () => {
    const cases = [
      ['AhrefsBot', 'ahrefs-ips', 'Ahrefs'],
      ['AhrefsSiteAudit', 'ahrefs-ips', 'Ahrefs'],
      ['YepBot', 'ahrefs-ips', 'Ahrefs'],
      ['Applebot', 'applebot-ips', 'Applebot'],
      ['Barkrowler', 'barkrowler-ips', 'Babbar'],
      ['BingBot', 'bingbot-ips', 'Bing'],
      ['Discordbot', 'discord-ips', 'Discord'],
      ['DuckDuckBot', 'duckduckbot-ips', 'DuckDuckGo'],
      ['DuckAssistBot', 'duckassistbot-ips', 'DuckDuckGo'],
      ['Googlebot', 'googlebot-ips', 'Googlebot'],
      ['SkypeUriPreview', 'microsoft-teams-ips', 'Microsoft Teams'],
      ['AIWebIndex', 'lyrenth-ips', 'Lyrenth'],
      ['MistralAI-Index', 'mistralai-index-ips', 'Mistral'],
      ['MistralAI-User', 'mistralai-user-ips', 'Mistral'],
      ['MojeekBot', 'mojeekbot-ips', 'Mojeek'],
      ['ImageFetcher', 'wsrv-ips', 'wsrv.nl'],
      ['Yeti', 'naverbot-ips', 'Naver'],
      ['PingdomBot', 'pingdom-ips', 'Pingdom'],
      ['Qwantify', 'qwantbot-ips', 'Qwant'],
      ['SeekportBot', 'seekportbot-ips', 'Seekport'],
      ['SentryUptimeBot', 'sentry-uptime-ips', 'Sentry'],
      ['SERankingBacklinksBot', 'seranking-ips', 'SE Ranking'],
      ['SeznamBot', 'seznambot-ips', 'Seznam'],
      ['ShapBot', 'shapbot-ips', 'Parallel'],
      ['SofyaBot', 'sofyabot-ips', 'Sofya'],
      ['UptimeRobot', 'uptimerobot-ips', 'Uptime Robot'],
      ['Googlebot-Image', 'googlebot-ips', 'Googlebot'],
      ['Googlebot-Video', 'googlebot-ips', 'Googlebot'],
      ['Arquivo-web-crawler', 'arquivo-ips', 'Arquivo'],
      ['Reflectionbot', 'reflectionbot-ips', 'Reflection'],
      ['RootCrawl', 'rootcrawl-ips', 'RootCrawl'],
      ['HaloBot', 'halobot-ips', 'HaloScan'],
      ['HubSpot Crawler', 'hubspot-ips', 'HubSpot'],
      ['ibou-search', 'ibou-ips', 'ibou'],
      ['ibou-discovery', 'iboumedia-ips', 'ibou'],
      ['ibou-news', 'iboumedia-ips', 'ibou'],
      ['RiverBot', 'riverbot-ips', 'River'],
      ['KakaoBot', 'kakaobot-ips', 'Kakao'],
      ['LinkCheckerBot', 'linkcheckerbot-ips', 'LinkChecker'],
      ['HyperSearchBot', 'hypersearchbot-ips', 'EcoGPT'],
      ['search.marginalia.nu', 'marginalia-ips', 'Marginalia'],
      ['PoliasBot', 'poliasbot-ips', 'Polias'],
      ['CensysInspect', 'censys-ips', 'Censys'],
      ['GenomeCrawlerd', 'deepfield-ips', 'Deepfield'],
      ['DataForSeoBot', 'dataforseo-ips', 'DataForSeo'],
      ['LinkupBot', 'linkupbot-ips', 'Linkup'],
      ['TransferWise-Webhook', 'wise-ips', 'Wise'],
      [
        'GoogleImageProxy',
        'google-user-triggered-fetchers-google-ips',
        'Google Proxy',
      ],
      ['GoogleDocs', 'google-special-crawlers-ips', 'Google Special Crawlers'],
      // Google's other pools: any user agent
      [
        'AdsBot-Google',
        'google-special-crawlers-ips',
        'Google Special Crawlers',
      ],
      ['Chrome', 'google-user-triggered-fetchers-google-ips', 'Google Proxy'],
      ['Google-Agent', 'google-user-triggered-agents-ips', 'Google Agent'],
      ['Chrome', 'google-user-triggered-agents-ips', 'Google Agent'],
    ];

    for (const [family, list, expected] of cases) {
      const cidrs = require(`../../src/data/${list}.json`);

      it(`should identify ${family} from ${list} without a hostname`, () => {
        const address = cidrs[0].split('/')[0];
        const result = identity.augment(log({ family, address }));
        assert.strictEqual(result.get('identity'), expected);
      });

      it(`should not identify ${family} outside ${list} without a hostname`, () => {
        const result = identity.augment(log({ family, address: '192.0.2.1' }));
        assert.strictEqual(result.get('identity'), undefined);
      });
    }
  });

  // Ranges operators document on their pages, without a list file
  describe('documented ranges', () => {
    const cases = [
      ['Pinterestbot', '54.236.1.10', '54.236.2.10', 'Pinterest'],
      ['YouBot', '68.67.112.106', '68.67.113.106', 'You.com'],
      ['IdarusBot', '141.94.42.166', '141.94.42.167', 'Idarus'],
      ['ForestEngine', '151.245.151.9', '151.245.152.9', 'Forest'],
      ['ICC-Crawler', '202.180.34.186', '202.180.34.187', 'NICT'],
      ['ICC-Crawler', '61.86.246.72', '61.86.246.73', 'NICT'],
      ['UmaiSecurityResearch', '192.158.140.24', '192.158.142.24', 'Entelijan'],
      ['UmaiBot', '192.158.141.24', '192.158.139.24', 'Entelijan'],
    ];

    for (const [family, inside, outside, expected] of cases) {
      it(`should identify ${family} from its documented range`, () => {
        const result = identity.augment(log({ family, address: inside }));
        assert.strictEqual(result.get('identity'), expected);
      });

      it(`should not identify ${family} outside its documented range`, () => {
        const result = identity.augment(log({ family, address: outside }));
        assert.strictEqual(result.get('identity'), undefined);
      });
    }
  });

  describe('ibou', () => {
    for (const family of ['ibou-search', 'IbouBot']) {
      it(`should identify ${family} from a forward-confirmed ibou.io hostname`, () => {
        const result = identity.augment(
          log({
            family,
            address: '203.0.113.7',
            hostname: 'c40037.ibou.io',
            verified: true,
          })
        );
        assert.strictEqual(result.get('identity'), 'ibou');
      });

      it(`should not identify ${family} from an unconfirmed ibou.io hostname`, () => {
        const result = identity.augment(
          log({
            family,
            address: '203.0.113.7',
            hostname: 'c40037.ibou.io',
            verified: false,
          })
        );
        assert.strictEqual(result.get('identity'), undefined);
      });
    }
  });

  describe('ibou without a documented hostname check', () => {
    for (const family of ['ibou-discovery', 'ibou-news', 'ibou-images']) {
      it(`should not identify ${family} from an ibou.io hostname`, () => {
        const result = identity.augment(
          log({
            family,
            address: '203.0.113.7',
            hostname: 'c40037.ibou.io',
            verified: true,
          })
        );
        assert.strictEqual(result.get('identity'), undefined);
      });
    }

    it('should not identify ibou-images from the iboumedia list', () => {
      const result = identity.augment(
        log({ family: 'ibou-images', address: '163.172.235.33' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });

    it('should not identify IbouBot from the iboumedia list', () => {
      const result = identity.augment(
        log({ family: 'IbouBot', address: '163.172.235.33' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  // Forward-confirmed hostnames: the identity, but not from an unconfirmed
  // hostname
  describe('verified hostnames', () => {
    const cases = [
      ['RiverBot', 'crawl-203-0-113-7.bot.river.ai', 'River'],
      ['PayPal', 'notify.paypal.com', 'PayPal'],
      ['PayPal IPN', 'notify.paypal.com', 'PayPal'],
      // Robots with a published list too: the list or a forward-confirmed
      // hostname
      ['Applebot', '17-58-101-179.applebot.apple.com', 'Applebot'],
      ['Googlebot', 'crawl-66-249-66-1.googlebot.com', 'Googlebot'],
      ['Googlebot', 'geo-crawl-35-247-243-240.geo.googlebot.com', 'Googlebot'],
      ['BingBot', 'msnbot-157-55-39-1.search.msn.com', 'Bing'],
      ['PingdomBot', 's4211.pingdom.com', 'Pingdom'],
      ['MojeekBot', 'crawl-5-102-173-71.mojeek.com', 'Mojeek'],
      ['AhrefsBot', 'ip-203-0-113-7.a.ahrefs.com', 'Ahrefs'],
      ['Yeti', 'crawl.125-209-235-169.web.naver.com', 'Naver'],
      ['UptimeRobot', 'checker-fsn1.uptimerobot.com', 'Uptime Robot'],
      ['DuckDuckBot', 'use-1.crawl.duckduckgo.com', 'DuckDuckGo'],
      ['Barkrowler', 'crawl.babbar.eu', 'Babbar'],
      ['Arquivo-web-crawler', 'p97.arquivo.pt', 'Arquivo'],
      ['SeekportBot', 'a.links.ls.007ac9.net', 'Seekport'],
      ['RootCrawl', 'crawl.rootcrawl.org', 'RootCrawl'],
      ['Qwantbot', 'qwantbot-1-162-242-91.qwant.com', 'Qwant'],
      ['Amazonbot', 'a.crawl.amazonbot.amazon', 'Amazonbot'],
      ['Amzn-SearchBot', 'a.crawl.amazonbot.amazon', 'Amazon SearchBot'],
      ['Amzn-User', 'a.crawl.amazonbot.amazon', 'Amazon User'],
      [
        'SERankingBacklinksBot',
        'discovery-crawler1.blex.seranking.com',
        'SE Ranking',
      ],
      ['SofyaBot', 'crawl-1.sofya.co', 'Sofya'],
      ['AIWebIndex', 'crawler-17.lyrenth.com', 'Lyrenth'],
      ['SeznamBot', 'fulltextrobot-77-75-77-1.seznam.cz', 'Seznam'],
      ['FacebookBot', 'fwdproxy-dkl-029.fbsv.net', 'Facebook'],
      // Robots whose reverse DNS names resolve back
      ['archive.org bot', 'k8s-worker-1.ca.archive.org', 'Archive.org'],
      ['bnf.fr bot', 'robot3-depot-legal-web.bnf.fr', 'BnF.fr'],
      ['coccocbot-fast', 'bot-203-0-113-7.coccoc.com', 'Coc Coc'],
      [
        'DataForSeoBot',
        'crawling-gateway-203-0-113-7.dataforseo.com',
        'DataForSeo',
      ],
      ['FlipboardProxy', 'flap14-web.proxy.flipboard.com', 'Flipboard'],
      ['Bravebot', 'host-203.0.113.7.searchbot.brave.app', 'Brave'],
      ['TelegramBot', 'ip-203-0-113-7.ptr.telegram.org', 'Telegram'],
      ['GoogleDocs', 'google-proxy-203-0-113-7.google.com', 'Google Proxy'],
      ['ev-crawler', 'selfoss.core.headline.com', 'Headline'],
      ['LinkedInBot', '203-0-113-7.fwd.linkedin.com', 'LinkedIn'],
      ['MJ12bot', 'crawl-abcdef.mj12bot.com', 'Majestic'],
      ['PetalBot', 'petalbot-203-0-113-7.petalsearch.com', 'PetalBot'],
      ['Pinterestbot', 'crawl-203-0-113-7.pinterest.com', 'Pinterest'],
      ['Sogou web spider', 'sogouspider-203-0-113-7.crawl.sogou.com', 'Sogou'],
      ['Stripebot', 'ip-203-0-113-7.stripe.com', 'Stripe'],
      ['Twitterbot', 'r-203-0-113-7.twttr.com', 'Twitter'],
      ['BLEXBot', 'pot37.webmeup.com', 'WebMeUp'],
      ['YandexBot', '203-0-113-7.spider.yandex.com', 'Yandex'],
      ['YouBot', 'youbot-203-0-113-7.search.you.com', 'You.com'],
      // "Hostname only": any user agent
      ['Chrome', 'crawl-203-0-113-7.googlebot.com', 'Googlebot'],
      ['Chrome', 'msnbot-203-0-113-7.search.msn.com', 'Bing'],
      ['Chrome', 'sogouspider-203-0-113-7.crawl.sogou.com', 'Sogou'],
      ['Chrome', 'crawl-1.us.archive.org', 'Archive.org'],
      ['Chrome', 'qwantbot-203-0-113-7.qwant.com', 'Qwant'],
    ];

    for (const [family, hostname, expected] of cases) {
      it(`should identify ${family} from a forward-confirmed ${hostname}`, () => {
        const result = identity.augment(
          log({ family, address: '203.0.113.7', hostname, verified: true })
        );
        assert.strictEqual(result.get('identity'), expected);
      });

      it(`should not identify ${family} from an unconfirmed ${hostname}`, () => {
        const result = identity.augment(
          log({ family, address: '203.0.113.7', hostname, verified: false })
        );
        assert.strictEqual(result.get('identity'), undefined);
      });
    }
  });

  // "Hostname only" by pattern: a robot's own servers, any user agent
  describe('hostname patterns', () => {
    const cases = [
      ['google-proxy-66-249-83-73.google.com', 'Google Proxy'],
      ['rate-limited-proxy-72-14-199-34.google.com', 'Google Special Crawlers'],
      ['youbot-68-67-112-203.search.you.com', 'You.com'],
      ['crawl.stripe.com', 'Stripe'],
      ['a.crawl.stripe.com', 'Stripe'],
      ['ip-54-187-216-72.stripe.com', 'Stripe'],
      ['crawler-17.lyrenth.com', 'Lyrenth'],
      ['render-19.lyrenth.com', 'Lyrenth'],
      ['87-250-224-115.spider.yandex.com', 'Yandex'],
      ['bot-103-131-71-52.coccoc.com', 'Coc Coc'],
      ['crawl.211-249-46-35.web.naver.com', 'Naver'],
      ['crawl-149-56-160-138.dataproviderbot.com', 'Dataprovider.com'],
      ['9.0.2.192.censys-scanner.com', 'Censys'],
      ['flower.census.shodan.io', 'Shodan'],
      ['azpdabc123.stretchoid.com', 'Stretchoid'],
      // Any depth under binaryedge.ninja
      ['us-east-1.barium.li.prod.binaryedge.ninja', 'BinaryEdge'],
      ['scanner.binaryedge.ninja', 'BinaryEdge'],
      ['192-0-2-9.infrawat.ch', 'Infrawatch'],
      ['sh-chi-us-gp1-wk101.internet-census.org', 'Internet Census'],
      ['survey07.hackertarget.io', 'HackerTarget'],
      ['scanner-24.entelijan.com', 'Entelijan'],
      ['crawl-07.crawler.estidraft.com', 'tphotobot'],
      ['cerebro-sdc-prod-1.kaspersky-labs.com', 'Kaspersky'],
      ['planetlab1.gino-research.net.in.tum.de', 'TUM'],
    ];

    for (const [hostname, expected] of cases) {
      it(`should identify any user agent from a forward-confirmed ${hostname}`, () => {
        const result = identity.augment(
          log({
            family: 'HeadlessChrome',
            address: '203.0.113.7',
            hostname,
            verified: true,
          })
        );
        assert.strictEqual(result.get('identity'), expected);
      });

      it(`should not identify an unconfirmed ${hostname}`, () => {
        const result = identity.augment(
          log({
            family: 'HeadlessChrome',
            address: '203.0.113.7',
            hostname,
            verified: false,
          })
        );
        assert.strictEqual(result.get('identity'), undefined);
      });
    }

    for (const hostname of [
      'mail.google.com',
      'www.stripe.com',
      'api.lyrenth.com',
      'a.render-19.lyrenth.com',
      'spider.yandex.com',
      'help.coccoc.com',
      'www.naver.com',
      'www.dataproviderbot.com',
      'render-19.lyrenth.com.example.net',
    ]) {
      it(`should not identify another name: ${hostname}`, () => {
        const result = identity.augment(
          log({
            family: 'HeadlessChrome',
            address: '203.0.113.7',
            hostname,
            verified: true,
          })
        );
        assert.strictEqual(result.get('identity'), undefined);
      });
    }

    // Names of the operator's domain outside its robots' naming scheme
    for (const [family, hostname] of [
      ['Googlebot', 'mail.googlebot.com'],
      ['BingBot', 'www.search.msn.com'],
      ['YandexBot', 'mail.yandex.com'],
      ['SeznamBot', 'www.seznam.cz'],
      ['Chrome', 'mail.googlebot.com'],
      // A domain suffix (.binaryedge.ninja) matches names under it only
      ['Chrome', 'binaryedge.ninja'],
      ['Chrome', 'evilbinaryedge.ninja'],
      ['Chrome', 'scanner.binaryedge.ninja.example.com'],
      ['Chrome', 'www.stretchoid.com'],
      ['Chrome', 'mail.kaspersky-labs.com'],
    ]) {
      it(`should not identify ${family} from ${hostname}`, () => {
        const result = identity.augment(
          log({ family, address: '203.0.113.7', hostname, verified: true })
        );
        assert.strictEqual(result.get('identity'), undefined);
      });
    }

    it("should identify Google's named fetchers by their pool", () => {
      const result = identity.augment(
        log({
          family: 'GoogleDocs',
          address: '203.0.113.7',
          hostname: 'rate-limited-proxy-72-14-199-34.google.com',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'Google Special Crawlers');
    });
  });

  // Robots whose verified Web Bot Auth signature is one more proof
  describe('verified signatures', () => {
    const signed = (family, agent, verified = true) =>
      identity.augment(
        fromJS({
          request: { address: '203.0.113.7', headers: {} },
          address: { value: '203.0.113.7' },
          agent: { family },
          webbotauth: {
            agent,
            verified,
            reason: verified ? 'verified' : 'bad signature',
          },
        })
      );

    for (const [family, agent, expected] of [
      ['AhrefsBot', 'https://ahrefs.com', 'Ahrefs'],
      ['AhrefsSiteAudit', 'https://ahrefs.com', 'Ahrefs'],
      ['Yeti', 'https://bot.naver.com', 'Naver'],
      ['ShapBot', 'https://shapbot.parallel.ai', 'Parallel'],
      ['DuckDuckBot', 'https://bot.duckduckgo.com', 'DuckDuckGo'],
      ['Barkrowler', 'https://ibou.io', 'Babbar'],
      ['ibou-search', 'https://ibou.io', 'ibou'],
    ]) {
      it(`should identify ${family} by a verified signature of ${agent}`, () => {
        assert.strictEqual(signed(family, agent).get('identity'), expected);
      });

      it(`should not identify ${family} by an unverified or another agent's signature`, () => {
        assert.strictEqual(
          signed(family, agent, false).get('identity'),
          undefined
        );
        assert.strictEqual(
          signed(family, 'https://crawler.exa.ai').get('identity'),
          undefined
        );
      });
    }
  });

  describe('signed only', () => {
    const signed = (family, agent, verified = true) =>
      identity.augment(
        fromJS({
          request: { address: '203.0.113.7', headers: {} },
          address: { value: '203.0.113.7' },
          agent: { family },
          webbotauth: {
            agent,
            verified,
            reason: verified ? 'verified' : 'bad signature',
          },
        })
      );

    for (const [agent, expected] of [
      ['https://chatgpt.com', 'ChatGPT Agent'],
      ['https://exauser.crawler.exa.ai', 'Exa'],
      ['https://bot.duckduckgo.com', 'DuckDuckGo'],
      ['https://crawler.octen.ai', 'Octen'],
      ['https://search.isonai.com', 'Ison'],
      ['https://us.posthog.com', 'PostHog'],
      ['https://substack.com', 'Substack'],
      ['https://agent.bot.goog', 'Google Agent'],
      ['https://shap-user.parallel.ai', 'Parallel'],
      ['https://www.aidealio.com', 'Aidealio'],
      ['https://truvon.ai', 'Truvon'],
      ['https://threadsearch.app', 'threadsearch'],
      ['https://api.kamata.ai', 'Kamata'],
      ['https://anticlone.de', 'AntiClone'],
      ['https://domainsbot.com', 'DomainsBot'],
      ['https://ecp.yusercontent.com', 'Yahoo'],
      ['https://iframely.com', 'Iframely'],
      ['https://crawler-key.proximic.com', 'Comscore'],
      ['https://www.meta.com', 'Meta Agent'],
      ['https://4ort.net', '4ort'],
      ['https://www.fastmailcdn.com', 'Fastmail'],
      ['https://crawler.epochal.com', 'Epochal'],
    ]) {
      it(`should identify any user agent by a verified signature of ${agent}`, () => {
        for (const family of ['Chrome', 'curl', undefined]) {
          assert.strictEqual(signed(family, agent).get('identity'), expected);
        }
      });

      it(`should not identify an unverified signature of ${agent}`, () => {
        assert.strictEqual(
          signed('Chrome', agent, false).get('identity'),
          undefined
        );
      });
    }

    it('should identify a family with its own rule when that rule fails', () => {
      // Outside OpenAI's ChatGPT-User ranges and DuckDuckGo's list
      assert.strictEqual(
        signed('ChatGPT-User', 'https://chatgpt.com').get('identity'),
        'ChatGPT Agent'
      );
      assert.strictEqual(
        signed('DuckDuckBot', 'https://bot.duckduckgo.com').get('identity'),
        'DuckDuckGo'
      );
    });

    it("should leave Meta's signed requests from Meta's network to Meta", () => {
      // meta-webindexer signs with https://www.meta.com from Meta's ranges
      const fromMeta = (family, address) =>
        identity.augment(
          fromJS({
            request: { address, headers: {} },
            address: { value: address },
            agent: { family },
            webbotauth: {
              agent: 'https://www.meta.com',
              verified: true,
              reason: 'verified',
            },
          })
        );
      for (const family of ['meta-webindexer', 'Chrome', undefined]) {
        for (const address of ['2a03:2880:f806:a::', '57.141.2.18']) {
          assert.strictEqual(fromMeta(family, address).get('identity'), 'Meta');
        }
      }
      assert.strictEqual(
        fromMeta('meta-webindexer', '2606:54c1:1::1').get('identity'),
        'Meta Agent'
      );
    });

    it('should not identify a verified signature of another agent', () => {
      assert.strictEqual(
        signed('Chrome', 'https://example.com').get('identity'),
        undefined
      );
    });
  });

  describe('Google Agent', () => {
    it("should identify Google's agents by their list, before their google-proxy name", () => {
      const cidrs = require('../../src/data/google-user-triggered-agents-ips.json');
      const address = cidrs.find((cidr) => !cidr.includes(':')).split('/')[0];
      const result = identity.augment(
        log({
          family: 'Google-Agent',
          address,
          hostname: `google-proxy-${address.replace(/\./g, '-')}.google.com`,
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'Google Agent');
    });

    it('should leave Google-Agent from the Google Proxy pool to Google Proxy', () => {
      const result = identity.augment(
        log({
          family: 'Google-Agent',
          address: '203.0.113.7',
          hostname: 'google-proxy-203-0-113-7.google.com',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), 'Google Proxy');
    });
  });

  describe('Google user-owned fetchers', () => {
    it('should not identify an address of the user-owned list', () => {
      const cidrs = require('../../src/data/google-user-triggered-fetchers-ips.json');
      const result = identity.augment(
        log({ family: 'Chrome', address: cidrs[0].split('/')[0] })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Applebot', () => {
    it('should not identify another apple.com hostname', () => {
      const result = identity.augment(
        log({
          family: 'Applebot',
          address: '203.0.113.7',
          hostname: 'mail.apple.com',
          verified: true,
        })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Twitter', () => {
    it('should identify every published range without a hostname', () => {
      for (const address of [
        '199.16.156.10',
        '199.59.150.180',
        '192.133.77.20',
      ]) {
        const result = identity.augment(log({ family: 'Twitterbot', address }));
        assert.strictEqual(result.get('identity'), 'Twitter');
      }
    });

    it('should not identify an address outside the published ranges', () => {
      const result = identity.augment(
        log({ family: 'Twitterbot', address: '199.59.152.1' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('Daum', () => {
    it('should identify an address in the published list', () => {
      const address = daumBotIps[0].split('/')[0];
      const result = identity.augment(log({ family: 'Daum', address }));
      assert.strictEqual(result.get('identity'), 'Daum');
    });

    it('should not identify the range it used before', () => {
      const result = identity.augment(
        log({ family: 'Daum', address: '203.133.160.1' })
      );
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  describe('360Spider', () => {
    it('should identify addresses from every published network', () => {
      for (const address of [
        '42.236.10.0',
        '42.236.99.0',
        '180.153.236.0',
        '180.163.220.0',
      ]
        .map((network) =>
          spider360Ips.find((cidr) => cidr.startsWith(network.slice(0, -1)))
        )
        .map((cidr) => cidr.split('/')[0])) {
        const result = identity.augment(log({ family: '360Spider', address }));
        assert.strictEqual(result.get('identity'), '360Spider');
      }
    });

    it('should not identify an unlisted address', () => {
      const address = [...Array(256).keys()]
        .map((n) => `42.236.10.${n}`)
        .find((a) => !spider360Ips.includes(`${a}/32`));
      const result = identity.augment(log({ family: '360Spider', address }));
      assert.strictEqual(result.get('identity'), undefined);
    });
  });

  // The user agents operators document, through the parser, so a rule
  // naming a family the parser doesn't return shows up here
  describe('documented user agents', () => {
    const cases = [
      [
        'DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)',
        'use-1.crawl.duckduckgo.com',
        'DuckDuckGo',
      ],
      [
        'Mozilla/5.0 (compatible; Yahoo! Slurp; http://help.yahoo.com/help/us/ysearch/slurp)',
        'b.crawl.yahoo.net',
        'Yahoo',
      ],
      [
        'Mozilla/5.0 (compatible; RootCrawl/1.0; +https://rootcrawl.org/bot)',
        'crawl.rootcrawl.org',
        'RootCrawl',
      ],
      [
        'Arquivo-web-crawler (compatible; heritrix/3.4.0-20200304 +https://arquivo.pt/faq-crawling)',
        'p97.arquivo.pt',
        'Arquivo',
      ],
      [
        'bl.uk_lddc_bot/3.4.0-20220727 (+https://www.bl.uk/legal-deposit-web-archiving)',
        'crawler.bl.uk',
        'British Library',
      ],
      [
        'Pinterest/0.2 (+https://www.pinterest.com/bot.html)',
        'crawl-54-236-1-69.pinterest.com',
        'Pinterest',
      ],
      [
        'Mozilla/5.0 (compatible; Linux x86_64; Mail.RU_Bot/Robots/2.0; +http://go.mail.ru/help/robots)',
        'fetcher.go.mail.ru',
        'Mail.RU',
      ],
      [
        'Mozilla/5.0 (compatible; coccocbot-fast/1.0; +http://help.coccoc.com/searchengine)',
        'bot-103-131-71-52.coccoc.com',
        'Coc Coc',
      ],
      [
        'Mozilla/5.0 (compatible; coccocbot-ads/1.0; +http://help.coccoc.com/searchengine)',
        'bot-103-131-71-52.coccoc.com',
        'Coc Coc',
      ],
      [
        'Mozilla/5.0 (compatible; coccocbot-shopping/1.0; +http://help.coccoc.com/searchengine)',
        'bot-103-131-71-52.coccoc.com',
        'Coc Coc',
      ],
      [
        'Mozilla/5.0 (compatible; Qwantbot/1.0; +https://help.qwant.com/bot/)',
        'qwantbot-1-162-242-91.qwant.com',
        'Qwant',
      ],
      [
        'Mozilla/5.0 (compatible; Qwantbot-news/2.0; +https://help.qwant.com/bot/)',
        'qwantbot-1-162-242-91.qwant.com',
        'Qwant',
      ],
    ];

    for (const [ua, hostname, expected] of cases) {
      const family = useragent.parse(ua).family;

      it(`should identify ${family} as ${expected}`, () => {
        const result = identity.augment(
          log({ family, address: '203.0.113.7', hostname, verified: true })
        );
        assert.strictEqual(result.get('identity'), expected);
      });

      it(`should not identify ${family} from another hostname`, () => {
        const result = identity.augment(
          log({ family, address: '203.0.113.7', hostname: 'host.example.net' })
        );
        assert.strictEqual(result.get('identity'), undefined);
      });
    }
  });
});

describe('identity aggregator', () => {
  before(() => identity.start());

  it('links identities to their logs in HTML', () => {
    html.registerSection('logs');
    const { aggregator } = identity;
    aggregator.processLog(
      fromJS({
        request: { address: '66.249.66.1' },
        address: { value: '66.249.66.1' },
        identity: 'Googlebot',
        executionTime: 1,
      })
    );

    const entry = aggregator.entries.first();
    const formatted = aggregator.formatter.formatObject(entry, 'html');
    assert.match(
      formatted.identity,
      /<a href="logs\/main\?identity=Googlebot">Googlebot<\/a>/
    );
    const text = aggregator.formatter.formatObject(entry, 'text');
    assert.strictEqual(text.identity, 'Googlebot');
    assert.ok(!('agent' in text));
  });

  it('colors the hostname', () => {
    assert.strictEqual(identity.aggregator.formatter.colors.hostname, 'cyan');
  });

  it('shows and links the key of unnamed identities in HTML', () => {
    const { aggregator } = identity;
    aggregator.reset();
    aggregator.processLog(
      fromJS({
        request: { address: '10.0.0.5' },
        address: { value: '10.0.0.5' },
        executionTime: 1,
      })
    );

    const entry = aggregator.entries.first();
    assert.match(
      aggregator.formatter.formatObject(entry, 'html').identity,
      /<a href="logs\/main\?identity=10\.0\.0\.5" class="grey">10\.0\.0\.5<\/a>/
    );
    assert.strictEqual(
      aggregator.formatter.formatObject(entry, 'text').identity,
      ''
    );
  });
});

describe('category', () => {
  // Identified by a forward-confirmed hostname
  const named = (family, hostname, more = {}) =>
    identity.augment(
      fromJS({
        request: { address: '203.0.113.7', headers: {} },
        address: { value: '203.0.113.7', hostname },
        hostname: { value: hostname, verified: true },
        agent: { family },
        ...more,
      })
    );
  // Identified by a verified Web Bot Auth signature
  const signed = (family, agent) =>
    identity.augment(
      fromJS({
        request: { address: '203.0.113.7', headers: {} },
        address: { value: '203.0.113.7' },
        agent: { family },
        webbotauth: { agent, verified: true, reason: 'verified' },
      })
    );
  const both = (result) => [result.get('identity'), result.get('category')];

  it('is the category of all the robots of an identity', () => {
    assert.deepStrictEqual(both(named('PingdomBot', 's4211.pingdom.com')), [
      'Pingdom',
      'monitoring',
    ]);
    // Whatever the agent family: Googlebot's image crawler, and its renderer
    // identified by hostname only
    for (const family of ['Googlebot', 'Googlebot-Image', 'Chrome']) {
      assert.deepStrictEqual(
        both(named(family, 'crawl-66-249-66-1.googlebot.com')),
        ['Googlebot', 'search-engine']
      );
    }
  });

  it('is the category of the agent family when the robots of an identity differ', () => {
    const hostname = 'ip-203-0-113-7.a.ahrefs.com';
    assert.deepStrictEqual(both(named('AhrefsBot', hostname)), [
      'Ahrefs',
      'seo',
    ]);
    assert.deepStrictEqual(both(named('YepBot', hostname)), [
      'Ahrefs',
      'search-engine',
    ]);
  });

  it('is absent for a family the database does not list under such an identity', () => {
    // Claude-Web is identified like ClaudeBot, and has no robot file
    const address = claudeBotIps[0].split('/')[0];
    const claude = (family) => identity.augment(log({ family, address }));
    assert.deepStrictEqual(both(claude('ClaudeBot')), [
      'Claude',
      'ai-training',
    ]);
    assert.deepStrictEqual(both(claude('Claude-User')), [
      'Claude',
      'ai-assistant',
    ]);
    assert.deepStrictEqual(both(claude('Claude-Web')), ['Claude', undefined]);
  });

  it('never comes from the family of another operator', () => {
    // Signed by Exa's user fetcher, claiming Pingdom's user agent: Exa, and
    // not a monitoring robot
    assert.deepStrictEqual(
      both(signed('PingdomBot', 'https://exauser.crawler.exa.ai')),
      ['Exa', undefined]
    );
    // Same with a browser's
    assert.deepStrictEqual(
      both(signed('Chrome', 'https://exauser.crawler.exa.ai')),
      ['Exa', undefined]
    );
  });

  it('follows the agent family claimed among the operator of a signature', () => {
    assert.deepStrictEqual(
      both(signed('ExaUser', 'https://exauser.crawler.exa.ai')),
      ['Exa', 'ai-assistant']
    );
    // The signer is the user fetcher's, the user agent the search crawler's:
    // the category is the claimed robot's
    assert.deepStrictEqual(
      both(signed('ExaSearchBot', 'https://exauser.crawler.exa.ai')),
      ['Exa', 'ai-search']
    );
  });

  it('is the category of a robot identified by its signature whatever its user agent', () => {
    assert.deepStrictEqual(both(signed('Chrome', 'https://chatgpt.com')), [
      'ChatGPT Agent',
      'ai-assistant',
    ]);
  });

  // Raven has no robot file in the database yet: when it gets one, take
  // another identity without (see scripts/robot-categories.js)
  const raven = (more) =>
    named('Raven', 'ec2-198-51-100-7.compute-1.amazonaws.com', more);

  it('is absent for an identity without robot file', () => {
    assert.deepStrictEqual(both(raven()), ['Raven', undefined]);
  });

  it('is absent without identity, and removed if it came with the log', () => {
    const none = identity.augment(
      log({ family: 'Chrome', address: '203.0.113.7' })
    );
    assert.deepStrictEqual(both(none), [undefined, undefined]);
    assert.ok(!none.has('category'));

    const stale = identity.augment(
      log({ family: 'Chrome', address: '203.0.113.7' }).set('category', 'seo')
    );
    assert.ok(!stale.has('category'));
  });

  it("leaves an application's own identity and category", () => {
    const own = identity.augment(
      log({ family: 'node-fetch', address: '203.0.113.7' })
        .set('identity', 'Our Renderer')
        .set('category', 'internal')
    );
    assert.deepStrictEqual(both(own), ['Our Renderer', 'internal']);
  });

  it('replaces the category that came with the log when it gives the identity', () => {
    // Given another identity, without category: the old category goes
    const uncategorized = raven({ identity: 'Somebody', category: 'seo' });
    assert.deepStrictEqual(both(uncategorized), ['Raven', undefined]);
    assert.ok(!uncategorized.has('category'));
    // Given another identity, with a category
    const pingdom = named('PingdomBot', 's4211.pingdom.com', {
      identity: 'Somebody',
      category: 'seo',
    });
    assert.deepStrictEqual(both(pingdom), ['Pingdom', 'monitoring']);
  });
});

describe('identity filter', () => {
  const named = fromJS({ identity: 'Bing', address: { value: '1.1.1.1' } });
  const unnamed = fromJS({ address: { value: '1.1.1.1' } });

  it('keeps the logs of a named identity', () => {
    assert.ok(logMatches(named, { identity: 'Bing' }));
    assert.ok(!logMatches(unnamed, { identity: 'Bing' }));
  });

  it('keeps the logs of an unnamed identity by its address', () => {
    assert.ok(logMatches(unnamed, { identity: '1.1.1.1' }));
    // Logs with a name belong to that identity, not to the address
    assert.ok(!logMatches(named, { identity: '1.1.1.1' }));
  });
});
