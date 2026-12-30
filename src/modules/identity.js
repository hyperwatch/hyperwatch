const api = require('../app/api');
const html = require('../app/html');
const constants = require('../constants');
// Bot IP lists for identity verification. Run `node scripts/fetch-ips.js` to
// update them (sources in src/data/ip-list-sources.json). Lists published only
// inside a page, a table or a PDF (Amazon, Amazon Quick, DataForSEO, Daum,
// 360Spider) are copied by hand: see RELEASING.md.
const spider360Ips = require('../data/360spider-ips.json');
const ahrefsIps = require('../data/ahrefs-ips.json');
const amazonQuickIps = require('../data/amazon-quick-ips.json');
const amazonSearchBotIps = require('../data/amazon-searchbot-ips.json');
const amazonUserIps = require('../data/amazon-user-ips.json');
const amazonBotIps = require('../data/amazonbot-ips.json');
const applebotIps = require('../data/applebot-ips.json');
const arquivoIps = require('../data/arquivo-ips.json');
const barkrowlerIps = require('../data/barkrowler-ips.json');
const bingbotIps = require('../data/bingbot-ips.json');
const ccbotIps = require('../data/ccbot-ips.json');
const censysIps = require('../data/censys-ips.json');
const chatgptUserIps = require('../data/chatgpt-user-ips.json');
const claudeBotIps = require('../data/claude-bot-ips.json');
const dataforseoIps = require('../data/dataforseo-ips.json');
const daumBotIps = require('../data/daumbot-ips.json');
const deepfieldIps = require('../data/deepfield-ips.json');
const discordIps = require('../data/discord-ips.json');
const duckassistbotIps = require('../data/duckassistbot-ips.json');
const duckduckbotIps = require('../data/duckduckbot-ips.json');
const githubIps = require('../data/github-ips.json');
const googleSpecialCrawlersIps = require('../data/google-special-crawlers-ips.json');
const googleAgentsIps = require('../data/google-user-triggered-agents-ips.json');
const googleFetchersIps = require('../data/google-user-triggered-fetchers-google-ips.json');
const googlebotIps = require('../data/googlebot-ips.json');
const gptbotIps = require('../data/gptbot-ips.json');
const halobotIps = require('../data/halobot-ips.json');
const hubspotIps = require('../data/hubspot-ips.json');
const hypersearchbotIps = require('../data/hypersearchbot-ips.json');
const ibouIps = require('../data/ibou-ips.json');
const ibouMediaIps = require('../data/iboumedia-ips.json');
const kakaobotIps = require('../data/kakaobot-ips.json');
const keenableUserIps = require('../data/keenable-user-ips.json');
const keenableBotIps = require('../data/keenablebot-ips.json');
const linkcheckerbotIps = require('../data/linkcheckerbot-ips.json');
const linkupbotIps = require('../data/linkupbot-ips.json');
const lyrenthIps = require('../data/lyrenth-ips.json');
const marginaliaIps = require('../data/marginalia-ips.json');
const metaIps = require('../data/meta-ips.json');
const microsoftTeamsIps = require('../data/microsoft-teams-ips.json');
const mistralIndexIps = require('../data/mistralai-index-ips.json');
const mistralUserIps = require('../data/mistralai-user-ips.json');
const mojeekbotIps = require('../data/mojeekbot-ips.json');
const naverbotIps = require('../data/naverbot-ips.json');
const openaiSearchbotIps = require('../data/openai-searchbot-ips.json');
const perplexityUserIps = require('../data/perplexity-user-ips.json');
const perplexityBotIps = require('../data/perplexitybot-ips.json');
const pingdomIps = require('../data/pingdom-ips.json');
const poliasbotIps = require('../data/poliasbot-ips.json');
const qwantbotIps = require('../data/qwantbot-ips.json');
const reflectionbotIps = require('../data/reflectionbot-ips.json');
const riverbotIps = require('../data/riverbot-ips.json');
// The category of each identity's robots. Run
// `node scripts/robot-categories.js <database checkout>` to update it from
// https://github.com/hyperwatch/database.
const robotCategories = require('../data/robot-categories.json');
const rootcrawlIps = require('../data/rootcrawl-ips.json');
const seekportbotIps = require('../data/seekportbot-ips.json');
const sentryUptimeIps = require('../data/sentry-uptime-ips.json');
const serankingIps = require('../data/seranking-ips.json');
const seznambotIps = require('../data/seznambot-ips.json');
const shapbotIps = require('../data/shapbot-ips.json');
const sofyabotIps = require('../data/sofyabot-ips.json');
const uptimerobotIps = require('../data/uptimerobot-ips.json');
const wiseIps = require('../data/wise-ips.json');
const wsrvIps = require('../data/wsrv-ips.json');
const { Aggregator } = require('../lib/aggregator');
const { compileRanges, parseAddress } = require('../lib/cidr');
const pipeline = require('../lib/pipeline');
const { lookup: lookupCategory } = require('../lib/robot-category');
const { identityKey, safeHtml } = require('../lib/util');

// Anthropic publishes one list of ranges covering all Claude crawlers.
// Reverse DNS is not usable here: Claude crawlers run on shared cloud
// infrastructure, so their PTR records are not Anthropic-controlled.
const claudeBotCidrs = compileRanges(claudeBotIps);

// github-camo (the proxy behind README images) is identified from the ranges
// GitHub runs its own services from, and from 9.234.0.0/17, where it fetches
// from in production (October 2026). https://api.github.com/meta lists that
// range under `actions`: Actions runners there run any GitHub user's
// workflows, which can send the same user agent.
const githubCamoCidrs = compileRanges([...githubIps, '9.234.0.0/17']);

// Meta's network (AS32934), as its crawler documentation says to check it.
const metaCidrs = compileRanges(metaIps);

// Common Crawl's CCBot, from the ranges it publishes
// (https://index.commoncrawl.org/ccbot.json). It crawls from AWS, so a
// *.compute-1.amazonaws.com hostname (any EC2 instance) proves nothing.
const ccbotCidrs = compileRanges(ccbotIps);

// Perplexity's ranges, one list per agent
// (https://www.perplexity.com/perplexitybot.json, /perplexity-user.json).
// Its crawlers run on AWS, so a *.compute-1.amazonaws.com hostname (any EC2
// instance) proves nothing.
const perplexityBotCidrs = compileRanges(perplexityBotIps);
const perplexityUserCidrs = compileRanges(perplexityUserIps);

// Keenable's addresses, one list per agent
// (https://app.keenable.ai/bot/keenablebot.json, /keenable-user.json).
// Its crawlers run on Google Cloud, so a *.googleusercontent.com hostname
// (any Compute Engine instance) proves nothing.
const keenableBotCidrs = compileRanges(keenableBotIps);
const keenableUserCidrs = compileRanges(keenableUserIps);

// Amazon Quick's Web Crawler, which customers point at their sites to build
// knowledge bases. It sends `amazon-Quick-on-behalf-of-<id>` (one id per
// customer) from one /27 per region. The ranges are only published as a table
// in https://docs.aws.amazon.com/quick/latest/userguide/regions.html (not in
// AWS's ip-ranges.json): copied from there in October 2026.
const amazonQuickCidrs = compileRanges(amazonQuickIps);

// Published lists checked next to the hostname rules: an address in the list
// is enough, and so is a forward-confirmed hostname, which also covers
// addresses added since the list was last fetched.
const applebotCidrs = compileRanges(applebotIps);
const arquivoCidrs = compileRanges(arquivoIps);
const reflectionbotCidrs = compileRanges(reflectionbotIps);
const riverbotCidrs = compileRanges(riverbotIps);
const kakaobotCidrs = compileRanges(kakaobotIps);
const rootcrawlCidrs = compileRanges(rootcrawlIps);
const googlebotCidrs = compileRanges(googlebotIps);
const googleSpecialCrawlersCidrs = compileRanges(googleSpecialCrawlersIps);
const googleAgentsCidrs = compileRanges(googleAgentsIps);
const googleFetchersCidrs = compileRanges(googleFetchersIps);
const bingbotCidrs = compileRanges(bingbotIps);
const pingdomCidrs = compileRanges(pingdomIps);
const mojeekbotCidrs = compileRanges(mojeekbotIps);
const ahrefsCidrs = compileRanges(ahrefsIps);
const naverbotCidrs = compileRanges(naverbotIps);
const uptimerobotCidrs = compileRanges(uptimerobotIps);
const barkrowlerCidrs = compileRanges(barkrowlerIps);
const qwantbotCidrs = compileRanges(qwantbotIps);
const seekportbotCidrs = compileRanges(seekportbotIps);
const serankingCidrs = compileRanges(serankingIps);
const sofyabotCidrs = compileRanges(sofyabotIps);
const lyrenthCidrs = compileRanges(lyrenthIps);
const discordCidrs = compileRanges(discordIps);
const shapbotCidrs = compileRanges(shapbotIps);
const sentryUptimeCidrs = compileRanges(sentryUptimeIps);
const microsoftTeamsCidrs = compileRanges(microsoftTeamsIps);
const seznambotCidrs = compileRanges(seznambotIps);
const duckduckgoCidrs = compileRanges([...duckduckbotIps, ...duckassistbotIps]);

// Daum's crawler and Daum Preview, from
// https://webmaster.daum.net/crawler/daumbot.json. The server doesn't send its
// intermediate certificate, so Node can't fetch it: copied with curl in
// October 2026.
const daumBotCidrs = compileRanges(daumBotIps);

// DataForSEO's subnets, written in https://dataforseo.com/dataforseo-bot
const dataforseoCidrs = compileRanges(dataforseoIps);
const linkupbotCidrs = compileRanges(linkupbotIps);

// 360 Search's crawler. 360 says reverse DNS doesn't work for it and
// publishes its addresses as a PDF
// (https://www.so.com/help/spider_ip.html): copied in October 2026.
const spider360Cidrs = compileRanges(spider360Ips);

// X's outbound ranges (AS13414), from its Cards troubleshooting guide, whose
// URL now redirects: read from the archived copy of December 2025.
const twitterCidrs = compileRanges([
  '199.16.156.0/22',
  '199.59.148.0/22',
  '192.133.76.0/22',
]);

// The two addresses NICT lists for ICC-Crawler
// https://ucri.nict.go.jp/en/icccrawler.html
const iccCrawlerCidrs = compileRanges(['202.180.34.186/32', '61.86.246.72/32']);

// Robots identified from their published list only
const linkcheckerbotCidrs = compileRanges(linkcheckerbotIps);
const halobotCidrs = compileRanges(halobotIps);
const hubspotCidrs = compileRanges(hubspotIps);
const hypersearchbotCidrs = compileRanges(hypersearchbotIps);
const marginaliaCidrs = compileRanges(marginaliaIps);
// Wise's webhook senders, production and sandbox: published only in its
// webhook documentation, copied by hand (RELEASING.md)
const wiseCidrs = compileRanges(wiseIps);
const poliasbotCidrs = compileRanges(poliasbotIps);
const censysCidrs = compileRanges(censysIps);
const deepfieldCidrs = compileRanges(deepfieldIps);
const ibouCidrs = compileRanges(ibouIps);
const ibouMediaCidrs = compileRanges(ibouMediaIps);

// Lists that were parsed again on every request
const amazonBotCidrs = compileRanges(amazonBotIps);
const amazonSearchBotCidrs = compileRanges(amazonSearchBotIps);
const amazonUserCidrs = compileRanges(amazonUserIps);
const openaiSearchbotCidrs = compileRanges(openaiSearchbotIps);
const gptbotCidrs = compileRanges(gptbotIps);
const chatgptUserCidrs = compileRanges(chatgptUserIps);
const mistralIndexCidrs = compileRanges(mistralIndexIps);
const mistralUserCidrs = compileRanges(mistralUserIps);
const wsrvCidrs = compileRanges(wsrvIps);

// The Signature-Agent each of Exa's crawlers signs with
// https://crawler.exa.ai/
/** @type {Record<string, string>} */
const exaSignatureAgents = {
  ExaSearchBot: 'https://crawler.exa.ai',
  'ExaSearchBot-Images': 'https://images.crawler.exa.ai',
};

// Agents whose verified Web Bot Auth signature identifies a request whatever
// its user agent, checked before the rules per family: each agent signs for
// one operator's robots only. ChatGPT
// Agent browses with a desktop Chrome user agent, and its tools with others.
const signedOnly = new Map([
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
]);

// A Web Bot Auth signature of `agent` verified by the webbotauth module
/**
 * @param {Log} log
 * @param {string} agent
 */
function signedBy(log, agent) {
  return (
    log.getIn(['webbotauth', 'verified']) === true &&
    log.getIn(['webbotauth', 'agent']) === agent
  );
}

function webbotauthActive() {
  const module = constants.modules.webbotauth;
  return !!(module && module.active);
}

// Hostname patterns: `*` matches within a single label of the name, so
// 'render-*.lyrenth.com' matches render-12.lyrenth.com but not
// a.render-12.lyrenth.com
/**
 * @param {string} pattern
 * @returns {(hostname: string) => boolean}
 */
function hostnamePattern(pattern) {
  // A leading dot: any name under that domain, whatever its depth
  if (pattern.startsWith('.')) {
    const suffix = pattern.toLowerCase();
    return (hostname) => hostname.toLowerCase().endsWith(suffix);
  }
  const source = pattern
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^.]+');
  const regexp = new RegExp(`^${source}$`, 'i');
  return (hostname) => regexp.test(hostname);
}

/** @type {Map<string, (hostname: string) => boolean>} */
const compiledPatterns = new Map();
/**
 * @param {string | undefined} hostname
 * @param {...string} patterns
 */
function hostnameMatches(hostname, ...patterns) {
  if (!hostname) {
    return false;
  }
  return patterns.some((pattern) => {
    if (!compiledPatterns.has(pattern)) {
      compiledPatterns.set(pattern, hostnamePattern(pattern));
    }
    return /** @type {(hostname: string) => boolean} */ (
      compiledPatterns.get(pattern)
    )(hostname);
  });
}

// Forward-confirmed hostnames identified whatever the user agent: names of a
// robot's own servers, which also send requests under other user agents
// (renderers in headless Chrome, unknown fetchers)
const hostnameOnly = /** @type {Array<[string, string[]]>} */ ([
  ['You.com', ['youbot-*.search.you.com']],
  ['Stripe', ['crawl.stripe.com', '*.crawl.stripe.com', 'ip-*.stripe.com']],
  ['Lyrenth', ['crawler-*.lyrenth.com', 'render-*.lyrenth.com']],
  ['Yandex', ['*.spider.yandex.com']],
  ['Coc Coc', ['bot-*.coccoc.com']],
  ['Naver', ['crawl.*.web.naver.com']],
  // https://www.dataprovider.com/crawler/: reverse DNS under dataproviderbot.com
  ['Dataprovider.com', ['crawl-*.dataproviderbot.com']],
  // https://crawler.estidraft.com/bot: looks for photographs used without
  // permission
  ['tphotobot', ['crawl-*.crawler.estidraft.com']],
  // Internet-wide scanners, from their operators' own zones: they probe with
  // any user agent (zgrab, browsers) or none
  // Censys: its published ranges are checked for CensysInspect; follow-up
  // connections may come from other machines
  ['Censys', ['*.*.*.*.censys-scanner.com']],
  ['Shodan', ['*.census.shodan.io']],
  // https://stretchoid.com/ (opt-out only)
  ['Stretchoid', ['azpd*.stretchoid.com']],
  // BinaryEdge (Coalition): "reverse DNS entries in the binaryedge.ninja domain"
  ['BinaryEdge', ['.binaryedge.ninja']],
  // https://infrawat.ch/
  ['Infrawatch', ['*-*-*-*.infrawat.ch']],
  // https://www.internet-census.org/home.html: reverse DNS under
  // internet-census.org, confirmed by a forward lookup
  ['Internet Census', ['*.internet-census.org']],
  // http://survey07.hackertarget.io/: "survey##.hackertarget.io"
  ['HackerTarget', ['survey*.hackertarget.io']],
  // https://umai.entelijan.com/transparency: "our scanner addresses resolve
  // to scanner-N.entelijan.com"
  ['Entelijan', ['scanner-*.entelijan.com']],
  // Kaspersky's CEREBRO web crawler, with a browser user agent
  ['Kaspersky', ['cerebro-*.kaspersky-labs.com']],
  // https://net.in.tum.de/projects/gino/: TU Munich's research scans
  // (Goscanner, with a Chrome user agent)
  ['TUM', ['planetlab*.gino-research.net.in.tum.de']],
]).map(
  ([identity, patterns]) =>
    /** @type {[string, Array<(hostname: string) => boolean>]} */ ([
      identity,
      patterns.map(hostnamePattern),
    ])
);

// Google's crawlers and fetchers other than its common crawlers (Googlebot),
// by the address pool they come from, whatever the user agent:
// https://developers.google.com/crawling/docs/crawlers-fetchers/overview-google-crawlers
// - special-case crawlers (AdsBot-Google, …): special-crawlers.json,
//   rate-limited-proxy-*.google.com
// - Google-Agent, agents browsing and acting on a user's request:
//   user-triggered-agents.json only, as their names are google-proxy-* too
// - Google's own user-triggered fetchers (Docs, Gmail's image proxy, …):
//   user-triggered-fetchers-google.json, google-proxy-*.google.com
// The user-owned user-triggered fetchers (*.gae.googleusercontent.com, e.g.
// Apps Script) run anyone's code: no identity.
// The cheap hostname test comes before each list.
/**
 * @param {string | undefined} address
 * @param {string | undefined} verifiedHostname
 * @returns {string | undefined}
 */
function googleFetcher(address, verifiedHostname) {
  // Parsed once for the three lists
  const parsed = address ? parseAddress(address) : null;
  if (
    hostnameMatches(verifiedHostname, 'rate-limited-proxy-*.google.com') ||
    (parsed && googleSpecialCrawlersCidrs(parsed))
  ) {
    return 'Google Special Crawlers';
  }
  if (parsed && googleAgentsCidrs(parsed)) {
    return 'Google Agent';
  }
  if (
    hostnameMatches(verifiedHostname, 'google-proxy-*.google.com') ||
    (parsed && googleFetchersCidrs(parsed))
  ) {
    return 'Google Proxy';
  }
  return undefined;
}

// Single ranges written inline below, each compiled once
/** @type {Map<string, (address: unknown) => string | null>} */
const inlineRanges = new Map();
/**
 * @param {string} cidr
 * @param {unknown} address
 */
function inCidr(cidr, address) {
  if (!inlineRanges.has(cidr)) {
    inlineRanges.set(cidr, compileRanges([cidr]));
  }
  return (
    /** @type {(address: unknown) => string | null} */ (inlineRanges.get(cidr))(
      address
    ) !== null
  );
}

// Sets `identity` when the request is verified to come from a known operator
/** @param {Log} log */
function identify(log) {
  const family = /** @type {string | null | undefined} */ (
    log.getIn(['agent', 'family'])
  );
  const hostname = /** @type {string | undefined} */ (
    log.getIn(['address', 'hostname'])
  );
  // Reverse DNS confirmed by a forward lookup back to the same address. Used
  // wherever the operator's names were seen to resolve back. The others still
  // use the unconfirmed hostname, which whoever controls the address's reverse
  // DNS can set: names without a forward record (Baidu, ByteDance, British
  // Library) or not seen yet.
  const verifiedHostname = log.getIn(['hostname', 'verified'])
    ? hostname
    : undefined;
  const address = /** @type {string | undefined} */ (
    log.getIn(['address', 'value']) || log.getIn(['request', 'address'])
  );
  const signature = /** @type {string | undefined} */ (
    log.getIn(['signature', 'id'])
  );
  const signatureAgent = /** @type {string | undefined} */ (
    log.getIn(['request', 'headers', 'signature-agent'])
  );

  // Signed only: a verified signature of one of the signedOnly agents gives
  // the identity whatever the user agent, before the rules per family (whose
  // other checks may fail, e.g. ChatGPT-User outside OpenAI's ranges)
  if (log.getIn(['webbotauth', 'verified']) === true) {
    const signer = signedOnly.get(
      /** @type {string} */ (log.getIn(['webbotauth', 'agent']))
    );
    if (signer) {
      // Meta's crawler signs with Meta's agent key too: from Meta's network,
      // it stays Meta
      if (signer === 'Meta Agent' && address && metaCidrs(address)) {
        return log.set('identity', 'Meta');
      }
      return log.set('identity', signer);
    }
  }

  switch (family) {
    // Per hostname
    case 'Applebot':
      return hostnameMatches(verifiedHostname, '*.applebot.apple.com') ||
        (address && applebotCidrs(address))
        ? log.set('identity', family)
        : log;
    case 'Googlebot':
    case 'Googlebot-Image':
    case 'Googlebot-Video':
      return hostnameMatches(
        verifiedHostname,
        'crawl-*.googlebot.com',
        'geo-crawl-*.geo.googlebot.com'
      ) ||
        (address && googlebotCidrs(address))
        ? log.set('identity', 'Googlebot')
        : log;
    case 'Google':
    case 'GoogleDocs':
    case 'docs.google.com': // how the parser reads the GoogleDocs agent
    case 'Google Favicon':
    case 'GoogleImageProxy': {
      const google = googleFetcher(address, verifiedHostname);
      return google ? log.set('identity', google) : log;
    }
    case 'Baiduspider':
    case 'Baiduspider-render':
    case 'Baiduspider-image':
      return hostnameMatches(hostname, 'baiduspider-*.crawl.baidu.com')
        ? log.set('identity', 'Baidu')
        : log;
    case 'BingBot':
    case 'BingPreview':
      return hostnameMatches(verifiedHostname, 'msnbot-*.search.msn.com') ||
        (address && bingbotCidrs(address))
        ? log.set('identity', 'Bing')
        : log;
    case 'YandexBot':
    case 'YandexImages':
    case 'YandexMobileBot':
    case 'YandexAccessibilityBot':
      return hostnameMatches(verifiedHostname, '*.spider.yandex.com')
        ? log.set('identity', 'Yandex')
        : log;
    // https://www.semrush.com/bot/ (SemrushBot-BA and SemrushBot-SI parse
    // as SemrushBot)
    case 'SemrushBot':
    case 'SemrushBot-SWA':
    case 'SemrushBot-OCOB':
    case 'SemrushBot-FT':
    case 'SemrushBot-ESI':
    case 'SiteAuditBot':
    case 'SplitSignalBot':
    case 'RyteBot':
      // Some SemrushBot addresses have the generic PTR bot.semrush.com, which
      // doesn't resolve back to them: accept Semrush's own range too
      // (85.208.98.0/24, announced by AS209366)
      if (
        (verifiedHostname && verifiedHostname.endsWith('.semrush.com')) ||
        (address && inCidr('85.208.98.0/24', address))
      ) {
        return log.set('identity', 'Semrush');
      }
      break;
    case 'PingdomBot':
      return hostnameMatches(verifiedHostname, 's*.pingdom.com') ||
        (address && pingdomCidrs(address))
        ? log.set('identity', 'Pingdom')
        : log;
    case 'archive.org bot':
    case 'special archiver':
      return hostnameMatches(
        verifiedHostname,
        'k8s-worker-*.ca.archive.org',
        'crawl*.us.archive.org',
        'wbgrp-crawl*.us.archive.org'
      )
        ? log.set('identity', 'Archive.org')
        : log;
    case 'Sogou web spider':
    case 'Sogou Pic Spider':
      return hostnameMatches(verifiedHostname, 'sogouspider-*.crawl.sogou.com')
        ? log.set('identity', 'Sogou')
        : log;
    case 'MojeekBot':
      return hostnameMatches(verifiedHostname, 'crawl-*.mojeek.com') ||
        (address && mojeekbotCidrs(address))
        ? log.set('identity', 'Mojeek')
        : log;
    case 'AwarioBot':
    case 'BLEXBot':
      return hostnameMatches(verifiedHostname, 'pot*.webmeup.com')
        ? log.set('identity', 'WebMeUp')
        : log;
    case 'PetalBot':
      return hostnameMatches(verifiedHostname, 'petalbot-*.petalsearch.com')
        ? log.set('identity', family)
        : log;
    // YepBot is Yep's crawler, run by Ahrefs, with the same hostnames and list
    // https://yep.com/yepbot/
    case 'AhrefsBot':
    case 'AhrefsSiteAudit':
    case 'YepBot':
      return (verifiedHostname && verifiedHostname.endsWith('.ahrefs.com')) ||
        signedBy(log, 'https://ahrefs.com') ||
        (address && ahrefsCidrs(address))
        ? log.set('identity', 'Ahrefs')
        : log;
    case 'Pinterest':
    case 'Pinterestbot':
      // https://help.pinterest.com/en/business/article/pinterest-crawler: US
      // crawling comes from 54.236.1.0/24
      return hostnameMatches(verifiedHostname, 'crawl-*.pinterest.com') ||
        (address && inCidr('54.236.1.0/24', address))
        ? log.set('identity', 'Pinterest')
        : log;
    case 'Yeti':
      return hostnameMatches(verifiedHostname, 'crawl.*.web.naver.com') ||
        signedBy(log, 'https://bot.naver.com') ||
        (address && naverbotCidrs(address))
        ? log.set('identity', 'Naver')
        : log;

    case 'Stripe':
    case 'Stripebot':
      return hostnameMatches(
        verifiedHostname,
        'crawl.stripe.com',
        '*.crawl.stripe.com',
        'ip-*.stripe.com'
      )
        ? log.set('identity', 'Stripe')
        : log;
    case 'PayPal':
    case 'PayPal IPN':
      // PayPal's notifications (`PayPal/1.0`, IPN), from hosts such as
      // notify.paypal.com. PayPal publishes no list: a forward-confirmed
      // hostname under paypal.com
      return verifiedHostname && verifiedHostname.endsWith('.paypal.com')
        ? log.set('identity', 'PayPal')
        : log;
    case 'UptimeRobot':
      return hostnameMatches(verifiedHostname, 'checker-*.uptimerobot.com') ||
        (address && uptimerobotCidrs(address))
        ? log.set('identity', 'Uptime Robot')
        : log;
    case 'Coc Coc Bot':
    case 'Coc Coc Bot Web':
    case 'Coc Coc Bot Image':
    case 'coccocbot-fast':
    case 'coccocbot-ads':
    case 'coccocbot-shopping':
      return hostnameMatches(verifiedHostname, 'bot-*.coccoc.com')
        ? log.set('identity', 'Coc Coc')
        : log;
    case 'DuckDuckGo':
    case 'DuckDuckBot':
    case 'DuckDuckBot-Https':
    case 'DuckAssistBot':
    case 'DuckDuckGo-Favicons-Bot':
      return hostnameMatches(verifiedHostname, '*.crawl.duckduckgo.com') ||
        signedBy(log, 'https://assistbot.duckduckgo.com') ||
        (address && duckduckgoCidrs(address))
        ? log.set('identity', 'DuckDuckGo')
        : log;
    case 'MJ12bot':
      if (hostnameMatches(verifiedHostname, 'crawl-*.mj12bot.com')) {
        return log.set('identity', 'Majestic');
      }
      break;
    case 'Yahoo':
    case 'Yahoo! Slurp':
      return hostname && hostname.endsWith('.crawl.yahoo.net')
        ? log.set('identity', 'Yahoo')
        : log;
    case 'Sirportly t.co expander':
      return hostname && hostname.endsWith('.labs.k.io')
        ? log.set('identity', 'Sirportly')
        : log;
    case 'Bytespider':
      return hostname &&
        (hostname.endsWith('.crawl.bytedance.com') ||
          hostname.endsWith('.ap-southeast-1.compute.amazonaws.com'))
        ? log.set('identity', family)
        : log;
    case 'TikTokSpider':
      return hostname &&
        (hostname.endsWith('.crawl.bytedance.com') ||
          hostname.endsWith('.ap-southeast-1.compute.amazonaws.com'))
        ? log.set('identity', 'TikTok')
        : log;
    case 'Mail.RU Bot':
    case 'Mail.RU Bot Img':
    case 'Mail.RU Bot Fast':
    case 'Mail.RU Bot Robots':
      return hostname && hostname.endsWith('.go.mail.ru')
        ? log.set('identity', 'Mail.RU')
        : log;
    case 'alexa site audit':
      return hostname && hostname.endsWith('.alexa.com')
        ? log.set('identity', 'Alexa')
        : log;
    case 'LinkedInBot':
      return hostnameMatches(verifiedHostname, '*.fwd.linkedin.com')
        ? log.set('identity', 'LinkedIn')
        : log;
    case 'Linespider':
      // https://en.wikipedia.org/wiki/Line_(software)
      return hostname && hostname.endsWith('.search.line-apps.com')
        ? log.set('identity', 'Line')
        : log;
    case 'YahooMailProxy':
      return hostname && hostname.endsWith('.yahoo.net')
        ? log.set('identity', 'Yahoo')
        : log;
    case 'YisouSpider':
      return hostname && hostname.endsWith('.crawl.sm.cn')
        ? log.set('identity', 'Shenma')
        : log;
    case 'Barkrowler':
      // https://babbar.tech/, signing as https://ibou.io
      return hostnameMatches(verifiedHostname, 'c*.babbar.eu') ||
        signedBy(log, 'https://ibou.io') ||
        (address && barkrowlerCidrs(address))
        ? log.set('identity', 'Babbar')
        : log;
    case 'Reflectionbot':
      // https://reflection.ai/bot
      return (verifiedHostname &&
        verifiedHostname.endsWith('.reflection.ai')) ||
        (address && reflectionbotCidrs(address))
        ? log.set('identity', 'Reflection')
        : log;
    case 'RiverBot':
      // https://river.ai/bot: its list, or a forward-confirmed hostname under
      // bot.river.ai
      return (verifiedHostname && verifiedHostname.endsWith('.bot.river.ai')) ||
        signedBy(log, 'https://river.ai') ||
        (address && riverbotCidrs(address))
        ? log.set('identity', 'River')
        : log;
    case 'SEOkicks':
      // https://www.seokicks.de/robot.html
      return verifiedHostname && verifiedHostname.endsWith('.seokicks.de')
        ? log.set('identity', 'SEOkicks')
        : log;
    case 'bnf.fr bot':
      return hostnameMatches(verifiedHostname, 'robot*-depot-legal-web.bnf.fr')
        ? log.set('identity', 'BnF.fr')
        : log;
    case 'BluechipBacklinks':
      return hostname && hostname.endsWith('.bluechipbacklinks.com')
        ? log.set('identity', 'Bluechip Backlinks')
        : log;
    case 'arquivo-web-crawler':
    case 'Arquivo-web-crawler':
      return hostnameMatches(verifiedHostname, 'p*.arquivo.pt') ||
        (address && arquivoCidrs(address))
        ? log.set('identity', 'Arquivo')
        : log;
    case 'SeekportBot':
      return (verifiedHostname && verifiedHostname.endsWith('.007ac9.net')) ||
        (address && seekportbotCidrs(address))
        ? log.set('identity', 'Seekport')
        : log;
    case 'Neevabot':
      return hostname && hostname.endsWith('.neevabot.com')
        ? log.set('identity', 'Neevabot')
        : log;
    case 'RootCrawl':
    case 'RootCrawl-Crawler':
      return (verifiedHostname &&
        verifiedHostname.endsWith('.rootcrawl.org')) ||
        signedBy(log, 'https://rootcrawl.org') ||
        (address && rootcrawlCidrs(address))
        ? log.set('identity', 'RootCrawl')
        : log;
    case 'bl.uk ldfc bot':
    case 'bl.uk lddc bot':
      return hostname && hostname.endsWith('.bl.uk')
        ? log.set('identity', 'British Library')
        : log;
    case 'DataForSeoBot':
      return hostnameMatches(
        verifiedHostname,
        'crawling-gateway-*.dataforseo.com'
      ) ||
        (address && dataforseoCidrs(address))
        ? log.set('identity', 'DataForSeo')
        : log;
    case 'Qwantify':
    case 'Qwantify-dev':
    case 'Qwantbot':
    case 'Qwantbot-news':
      return hostnameMatches(verifiedHostname, 'qwantbot-*.qwant.com') ||
        (address && qwantbotCidrs(address))
        ? log.set('identity', 'Qwant')
        : log;
    case 'InfoTigerBot':
      return hostname && hostname.endsWith('.infotiger.com')
        ? log.set('identity', 'InfoTiger')
        : log;
    case 'Amazonbot':
      return hostnameMatches(verifiedHostname, '*.crawl.amazonbot.amazon') ||
        amazonBotCidrs(address)
        ? log.set('identity', 'Amazonbot')
        : log;
    case 'Amzn-SearchBot':
      return hostnameMatches(verifiedHostname, '*.crawl.amazonbot.amazon') ||
        amazonSearchBotCidrs(address)
        ? log.set('identity', 'Amazon SearchBot')
        : log;
    case 'amazon-Quick-on-behalf-of':
      return amazonQuickCidrs(address)
        ? log.set('identity', 'Amazon Quick')
        : log;
    case 'Amzn-User':
      return hostnameMatches(verifiedHostname, '*.crawl.amazonbot.amazon') ||
        amazonUserCidrs(address)
        ? log.set('identity', 'Amazon User')
        : log;
    case 'SERankingBacklinksBot':
      return hostnameMatches(
        verifiedHostname,
        'discovery-crawler*.blex.seranking.com'
      ) ||
        (address && serankingCidrs(address))
        ? log.set('identity', 'SE Ranking')
        : log;
    case 'SofyaBot':
      return hostnameMatches(verifiedHostname, 'crawl-*.sofya.co') ||
        (address && sofyabotCidrs(address))
        ? log.set('identity', 'Sofya')
        : log;
    case 'YouBot':
      // https://docs.you.com/youbot: YouBot crawls from 68.67.112.0/24
      return hostnameMatches(verifiedHostname, 'youbot-*.search.you.com') ||
        signedBy(log, 'https://you.com') ||
        (address && inCidr('68.67.112.0/24', address))
        ? log.set('identity', 'You.com')
        : log;
    case 'AIWebIndex':
    case 'AIWebIndex-Agent':
      // Lyrenth AI-readable web index, forward-confirmed rDNS under lyrenth.com
      // https://lyrenth.com/bot
      return hostnameMatches(
        verifiedHostname,
        'crawler-*.lyrenth.com',
        'render-*.lyrenth.com'
      ) ||
        signedBy(log, 'https://api.lyrenth.com') ||
        (address && lyrenthCidrs(address))
        ? log.set('identity', 'Lyrenth')
        : log;

    // Per hostname + CIDR
    case 'Twitterbot':
      return hostnameMatches(verifiedHostname, 'r-*.twttr.com') ||
        (address && twitterCidrs(address))
        ? log.set('identity', 'Twitter')
        : log;
    case 'SeznamBot':
      return hostnameMatches(verifiedHostname, 'fulltextrobot-*.seznam.cz') ||
        (address && inCidr('2a02:598::/32', address)) ||
        (address && seznambotCidrs(address))
        ? log.set('identity', 'Seznam')
        : log;
    case 'FacebookBot':
      return hostnameMatches(verifiedHostname, 'fwdproxy-*.fbsv.net') ||
        (address && metaCidrs(address))
        ? log.set('identity', 'Facebook')
        : log;

    // Per CIDR
    case 'github-camo':
      // https://api.github.com/meta
      return address && githubCamoCidrs(address)
        ? log.set('identity', 'GitHub Camo')
        : log;
    case 'DotBot':
      return address && inCidr('216.244.64.0/19', address)
        ? log.set('identity', 'Moz')
        : log;
    case 'AliyunSecBot':
      return address && inCidr('8.217.0.0/16', address)
        ? log.set('identity', family)
        : log;
    case '360Spider':
      return address && spider360Cidrs(address)
        ? log.set('identity', family)
        : log;
    case 'Daum':
      return address && daumBotCidrs(address)
        ? log.set('identity', family)
        : log;
    case 'KakaoBot':
      // https://cs.kakao.com/helps_html/1073213012 (no reverse DNS)
      return address && kakaobotCidrs(address)
        ? log.set('identity', 'Kakao')
        : log;
    case 'IdarusBot':
      // https://search.magical.rocks/bot: its only address
      return address && inCidr('141.94.42.166/32', address)
        ? log.set('identity', 'Idarus')
        : log;
    case 'HaloBot':
      return address && halobotCidrs(address)
        ? log.set('identity', 'HaloScan')
        : log;
    case 'HubSpot Crawler':
      return address && hubspotCidrs(address)
        ? log.set('identity', 'HubSpot')
        : log;
    case 'HyperSearchBot':
      // https://hypersearchbot.ecogpt.com/: its list, or a forward-confirmed
      // crawl-*.hypersearchbot.ecogpt.com hostname
      return hostnameMatches(
        verifiedHostname,
        'crawl-*.hypersearchbot.ecogpt.com'
      ) ||
        (address && hypersearchbotCidrs(address))
        ? log.set('identity', 'EcoGPT')
        : log;
    case 'CensysInspect':
      // https://docs.censys.com/docs/opt-out-of-data-collection
      return address && censysCidrs(address)
        ? log.set('identity', 'Censys')
        : log;
    case 'GenomeCrawlerd':
      // https://www.nokia.com/genomecrawler/
      return address && deepfieldCidrs(address)
        ? log.set('identity', 'Deepfield')
        : log;
    case 'ForestEngine':
      // https://forestengine.net/: its only range
      return address && inCidr('151.245.151.0/24', address)
        ? log.set('identity', 'Forest')
        : log;
    case 'search.marginalia.nu':
      // https://www.marginalia.nu/marginalia-search/for-webmasters/
      return address && marginaliaCidrs(address)
        ? log.set('identity', 'Marginalia')
        : log;
    case 'PoliasBot':
      // https://polias.eu/bot: its list (its extra rented servers aren't
      // listed and stay unidentified)
      return address && poliasbotCidrs(address)
        ? log.set('identity', 'Polias')
        : log;
    case 'ClueWeb-Crawler':
      // https://boston.lti.cs.cmu.edu/CMU-ClueWeb-Crawler/ (from "CMU SCS IP
      // range"): a forward-confirmed hostname under lti.cs.cmu.edu
      return hostnameMatches(verifiedHostname, 'crawl-*.lti.cs.cmu.edu')
        ? log.set('identity', 'CMU')
        : log;
    case 'ibou-search':
      // https://www.ibou.com/crawlers.html: its list, or a forward-confirmed
      // hostname under ibou.io, or a verified signature of https://ibou.io
      return (verifiedHostname && verifiedHostname.endsWith('.ibou.io')) ||
        signedBy(log, 'https://ibou.io') ||
        (address && ibouCidrs(address))
        ? log.set('identity', 'ibou')
        : log;
    case 'ibou-discovery':
    case 'ibou-news':
      // https://www.ibou.com/crawlers.html: its list (no hostname check is
      // documented for these two)
      return address && ibouMediaCidrs(address)
        ? log.set('identity', 'ibou')
        : log;
    case 'IbouBot':
      // Its list and page are gone: only a forward-confirmed hostname under
      // ibou.io. ibou-images has no list and no documented check: not identified.
      return verifiedHostname && verifiedHostname.endsWith('.ibou.io')
        ? log.set('identity', 'ibou')
        : log;
    case 'ICC-Crawler':
      return address && iccCrawlerCidrs(address)
        ? log.set('identity', 'NICT')
        : log;
    case 'LinkCheckerBot':
      // https://linkchecker.pro/robot/
      return address && linkcheckerbotCidrs(address)
        ? log.set('identity', 'LinkChecker')
        : log;
    case 'LinkupBot':
      // https://www.linkup.so/linkupbot-ips.txt
      return address && linkupbotCidrs(address)
        ? log.set('identity', 'Linkup')
        : log;
    case 'OAI-SearchBot':
      return openaiSearchbotCidrs(address)
        ? log.set('identity', 'OpenAI SearchBot')
        : log;
    case 'GPTBot':
      return gptbotCidrs(address) ? log.set('identity', 'OpenAI GPTBot') : log;
    case 'ChatGPT-User':
      // https://openai.com/chatgpt-user.json
      return chatgptUserCidrs(address) ? log.set('identity', 'ChatGPT') : log;
    case 'ClaudeBot':
    case 'Claude-User':
    case 'Claude-SearchBot':
    case 'Claude-Web':
    case 'anthropic-ai':
      // https://claude.com/crawling/bots.json
      return address && claudeBotCidrs(address)
        ? log.set('identity', 'Claude')
        : log;
    case 'MistralAI-User':
      // https://docs.mistral.ai/robots: one list per robot
      return address && mistralUserCidrs(address)
        ? log.set('identity', 'Mistral')
        : log;
    case 'MistralAI-Index':
      return address && mistralIndexCidrs(address)
        ? log.set('identity', 'Mistral')
        : log;
    case 'UmaiSecurityResearch':
    case 'UmaiBot':
      // https://umai.entelijan.com/transparency
      return address && inCidr('192.158.140.0/23', address)
        ? log.set('identity', 'Entelijan')
        : log;
    case 'ImageFetcher':
      // wsrv.nl's image proxy: https://wsrv.nl/faq/
      return address && wsrvCidrs(address)
        ? log.set('identity', 'wsrv.nl')
        : log;
    case 'meta-externalads':
    case 'meta-externalagent':
    case 'meta-webindexer':
    case 'Hyperlink':
      return address && metaCidrs(address) ? log.set('identity', 'Meta') : log;

    // EC2
    case 'Raven':
    case 'Shields.io':
      return hostname && hostname.endsWith('.compute-1.amazonaws.com')
        ? log.set('identity', family)
        : log;
    case 'Slackbot-LinkExpanding':
      return hostname && hostname.endsWith('.compute-1.amazonaws.com')
        ? log.set('identity', 'Slack')
        : log;
    // Slack's image proxy, from EC2 in several regions
    case 'Slack-ImgProxy':
      return hostname && /\.compute(-1)?\.amazonaws\.com$/.test(hostname)
        ? log.set('identity', 'Slack')
        : log;
    case 'MBCrawler':
      return hostname && hostname.endsWith('.compute-1.amazonaws.com')
        ? log.set('identity', 'Monitor Backlinks')
        : log;
    case 'HappyApps-WebCheck':
      return hostname && hostname.endsWith('.compute-1.amazonaws.com')
        ? log.set('identity', 'Happy Apps')
        : log;
    case 'Riddler':
      return hostname && hostname.endsWith('.eu-west-1.compute.amazonaws.com')
        ? log.set('identity', 'Riddler')
        : log;
    case 'Cliqzbot':
      return hostname &&
        hostname.endsWith('.eu-central-1.compute.amazonaws.com')
        ? log.set('identity', 'Cliqz')
        : log;
    case 'CCBot':
      return address && ccbotCidrs(address)
        ? log.set('identity', 'Common Crawl')
        : log;
    case 'TransferWise-Webhook':
      return address && wiseCidrs(address) ? log.set('identity', 'Wise') : log;
    case 'PerplexityBot':
      return address && perplexityBotCidrs(address)
        ? log.set('identity', 'Perplexity')
        : log;
    case 'Perplexity-User':
      return address && perplexityUserCidrs(address)
        ? log.set('identity', 'Perplexity')
        : log;

    // GCE
    case 'KeenableBot':
      return signedBy(log, 'https://keenablebot.keenable.ai') ||
        (address && keenableBotCidrs(address))
        ? log.set('identity', 'Keenable')
        : log;
    case 'Keenable-User':
      return signedBy(log, 'https://keenable-user.keenable.ai') ||
        (address && keenableUserCidrs(address))
        ? log.set('identity', 'Keenable')
        : log;
    case 'Aranet-SearchBot':
      return hostname && hostname.endsWith('.googleusercontent.com')
        ? log.set('identity', 'Aranet')
        : log;
    case 'Discordbot':
      return (hostname && hostname.endsWith('.googleusercontent.com')) ||
        (address && discordCidrs(address))
        ? log.set('identity', 'Discord')
        : log;
    case 'VelenPublicWebCrawler':
      return hostname && hostname.endsWith('.googleusercontent.com')
        ? log.set('identity', 'Velen')
        : log;
    case 'SleepBot':
      return hostname && hostname.endsWith('.googleusercontent.com')
        ? log.set('identity', 'SleepBot')
        : log;
    case 'DolfeEngineCrawler':
      return hostname && hostname.endsWith('.googleusercontent.com')
        ? log.set('identity', 'Dolfe')
        : log;
    case 'ShapBot':
      // Parallel Web Systems crawler, runs on GCE
      // https://docs.parallel.ai/resources/crawler
      return (hostname && hostname.endsWith('.googleusercontent.com')) ||
        signedBy(log, 'https://shapbot.parallel.ai') ||
        (address && shapbotCidrs(address))
        ? log.set('identity', 'Parallel')
        : log;

    // Hetzner
    case 'Ubermetrics':
      return hostname && hostname.endsWith('.your-server.de')
        ? log.set('identity', 'Ubermetrics')
        : log;
    case 'Seekport Crawler':
      return (hostname && hostname.endsWith('.clients.your-server.de')) ||
        (address && seekportbotCidrs(address))
        ? log.set('identity', 'Seekport')
        : log;
    case 'MegaIndex.ru':
      return hostname && hostname.endsWith('.clients.your-server.de')
        ? log.set('identity', 'MegaIndex.ru')
        : log;
    case 'ev-crawler':
      return hostnameMatches(verifiedHostname, '*.core.headline.com')
        ? log.set('identity', 'Headline')
        : log;
    case 'SentryUptimeBot':
      return (hostname && hostname.endsWith('.googleusercontent.com')) ||
        (address && sentryUptimeCidrs(address))
        ? log.set('identity', 'Sentry')
        : log;
    case 'FlipboardProxy':
      return hostnameMatches(verifiedHostname, '*.proxy.flipboard.com')
        ? log.set('identity', 'Flipboard')
        : log;
    case 'Bravebot':
      return hostnameMatches(verifiedHostname, '.searchbot.brave.app')
        ? log.set('identity', 'Brave')
        : log;
    case 'TelegramBot':
      return hostnameMatches(verifiedHostname, '*.ptr.telegram.org')
        ? log.set('identity', 'Telegram')
        : log;
    // Link previews in Microsoft Teams (formerly Skype)
    case 'SkypeUriPreview':
      return address && microsoftTeamsCidrs(address)
        ? log.set('identity', 'Microsoft Teams')
        : log;

    // Web Bot Auth
    case 'ExaSearchBot':
    case 'ExaSearchBot-Images':
      // Exa's search crawler, and the crawler of the images on the pages it
      // crawls. No published IP ranges or reverse DNS: requests are signed
      // (RFC 9421) and carry a `Signature-Agent` header, each crawler its own
      // With the webbotauth module, only a verified signature counts. Without
      // it, the header value is all there is to check.
      return (
        webbotauthActive()
          ? signedBy(log, exaSignatureAgents[family])
          : signatureAgent &&
            signatureAgent.includes(`"${exaSignatureAgents[family]}"`)
      )
        ? log.set('identity', 'Exa')
        : log;
  }

  // Hostname only
  if (hostname && !log.has('identity')) {
    // Forward-confirmed, except Shenma and SpiderFoot: none of their names
    // could be checked yet
    if (
      hostnameMatches(
        verifiedHostname,
        'crawl-*.googlebot.com',
        'geo-crawl-*.geo.googlebot.com'
      )
    ) {
      return log.set('identity', 'Googlebot');
    }
    if (hostnameMatches(verifiedHostname, 'msnbot-*.search.msn.com')) {
      return log.set('identity', 'Bing');
    }
    if (hostnameMatches(verifiedHostname, 'sogouspider-*.crawl.sogou.com')) {
      return log.set('identity', 'Sogou');
    }
    if (hostname.endsWith('.crawl.sm.cn')) {
      return log.set('identity', 'Shenma');
    }
    if (hostname.endsWith('.hx.spiderfoot.net')) {
      return log.set('identity', 'SpiderFoot');
    }
    if (
      hostnameMatches(
        verifiedHostname,
        'crawl*.us.archive.org',
        'wbgrp-crawl*.us.archive.org'
      )
    ) {
      return log.set('identity', 'Archive.org');
    }
    if (hostnameMatches(verifiedHostname, 'qwantbot-*.qwant.com')) {
      return log.set('identity', 'Qwant');
    }
    // Semrush crawlers not named above
    if (verifiedHostname && verifiedHostname.endsWith('.semrush.com')) {
      return log.set('identity', 'Semrush');
    }
    if (verifiedHostname) {
      for (const [identity, patterns] of hostnameOnly) {
        if (patterns.some((match) => match(verifiedHostname))) {
          return log.set('identity', identity);
        }
      }
    }
  }

  // Google's special-case crawlers and user-triggered fetchers, any user agent
  if (!log.has('identity')) {
    const google = googleFetcher(address, verifiedHostname);
    if (google) {
      return log.set('identity', google);
    }
  }

  // Signature
  if (signature && !log.has('identity')) {
    if (signature === '6877bffcee5eb4b80f4f974d7697e809') {
      return log.set('identity', 'SpiderFoot');
    }
    if (signature === '3d36aa5118581a33dd2704f3b0c22a0b') {
      return log.set('identity', 'Majestic');
    }
    if (signature === '75e08e387505289898138bab5c6ee557') {
      return log.set('identity', 'Semrush');
    }
  }

  return log;
}

// Sets `identity`, then `category`: the kind of robot the database knows the
// request as (search-engine, seo, social-preview…), from its identity and,
// where an operator's robots differ, its agent family. The identity is what
// was verified; the family is what the request claims, so the category is the
// kind of robot it claims to be among that operator's. Only identified
// requests get one.
/** @param {Log} log */
function augment(log) {
  const identified = identify(log);
  const identity = /** @type {string | undefined} */ (
    identified.get('identity')
  );
  if (!identity) {
    return identified.delete('category');
  }
  const category = lookupCategory(
    robotCategories.identities,
    identity,
    identified.getIn(['agent', 'family'])
  );
  if (category) {
    return identified.set('category', category);
  }
  // Nothing known: a category that came with the log stays with the identity
  // it came with, and goes when this module gave another identity
  return identity === log.get('identity')
    ? identified
    : identified.delete('category');
}

function init() {
  pipeline.getNode('main').map(augment).registerNode('main');
}

/** @type {Aggregator | undefined} */
let _aggregator;

function start() {
  const aggregator = (_aggregator = new Aggregator());

  aggregator.setIdentifier(identityKey);

  // The agent comes from the latest log with one. Format entries are
  // shared with other formatters: replace, don't mutate.
  const { formatter } = aggregator;
  formatter.formats = formatter.formats.map(([key, fn]) =>
    key === 'agent' ? ['lastAgent', fn] : [key, fn]
  );
  formatter.colors.lastAgent = formatter.colors.agent;

  // In HTML, identities link to their logs
  formatter.replaceFormat('identity', (entry, output) => {
    const identity = entry.get('identity') || '';
    if (output !== 'html') {
      return identity;
    }
    // Unnamed identities show their key (the address) in grey
    return safeHtml(
      identity
        ? html.logsLink('identity', identity)
        : html.logsLink('identity', entry.get('identifier'), 'grey')
    );
  });

  pipeline
    .getNode('main')
    .map((log) => aggregator.processLog(log), 'aggregator');

  // No address column: unnamed identities show theirs, and the hostname
  // column the last one of the others
  api.registerAggregator('identities', aggregator, {
    nav: true,
    identityFilter: true,
    columns: [
      'identity',
      'hostname',
      'country',
      'lastAgent',
      'count',
      'execTime',
      'lastSeen',
    ],
  });
}

module.exports = {
  augment,
  init,
  start,
  get aggregator() {
    return _aggregator;
  },
};

/** @typedef {import('../types').Log} Log */
