import type { MetadataRoute } from 'next';
import { absolute } from '@/business/profile';
import { assertReadyForSearch, siteIsLive } from '@/engine/go-live';

/**
 * Answer engines named explicitly, so the rule for them is never ambiguous.
 * Covers the agents that fetch a page when a person asks an assistant about
 * it (ChatGPT-User, Claude-User, Perplexity-User), the crawlers behind
 * assistant search (OAI-SearchBot, Claude-SearchBot, PerplexityBot,
 * DuckAssistBot), and the control tokens Google-Extended and Applebot-Extended.
 * They all follow the same rule as ordinary search engines: public pages
 * allowed, /hq, /metrics and /api/ blocked, and nothing at all before launch.
 */
const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'Google-Extended',
  'Applebot-Extended',
  'DuckAssistBot',
];

const PRIVATE = ['/hq', '/metrics', '/api/'];

export default function robots(): MetadataRoute.Robots {
  assertReadyForSearch();
  // Before launch the pages carry placeholder phone numbers and prices. Search
  // engines honour the noindex tag; answer-engine crawlers may not, so they are
  // kept out entirely until every fact is real.
  const live = siteIsLive();
  return {
    rules: [
      live ? { userAgent: AI_CRAWLERS, allow: '/', disallow: PRIVATE } : { userAgent: AI_CRAWLERS, disallow: '/' },
      { userAgent: '*', allow: '/', disallow: PRIVATE },
    ],
    sitemap: absolute('/sitemap.xml'),
    host: absolute('/'),
  };
}
