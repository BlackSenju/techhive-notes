import * as cheerio from 'cheerio';

/**
 * Scrapes a URL and extracts the main text content.
 * Returns { title, content } or throws on failure.
 */
export async function scrapeUrl(
  url: string,
): Promise<{ title: string; content: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'TechHiveNotes/1.0 (Study Assistant)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // Remove non-content elements
    $('script, style, nav, footer, header, aside, iframe, noscript, svg').remove();
    $('[role="navigation"], [role="banner"], [role="contentinfo"]').remove();

    // Extract title
    const title =
      $('meta[property="og:title"]').attr('content') ??
      $('title').text().trim() ??
      '';

    // Try to extract article/main content first
    let content = '';
    const mainSelectors = ['article', 'main', '[role="main"]', '.post-content', '.entry-content', '.article-body'];

    for (const selector of mainSelectors) {
      const el = $(selector);
      if (el.length > 0) {
        content = el.text().trim();
        break;
      }
    }

    // Fallback: body text
    if (!content) {
      content = $('body').text().trim();
    }

    // Clean up whitespace: collapse multiple newlines/spaces
    content = content
      .replace(/\s+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (!content) {
      throw new Error('No text content could be extracted from the page');
    }

    return { title, content };
  } finally {
    clearTimeout(timeout);
  }
}
