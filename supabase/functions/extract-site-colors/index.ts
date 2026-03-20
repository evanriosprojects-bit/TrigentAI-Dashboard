// Supabase Edge Function: Extract Brand Assets from Website
// Deploys to: supabase functions deploy extract-site-colors
//
// Uses OpenBrand API as primary source for brand extraction:
//   - Brand name, logos, colors, backdrop images
// Falls back to manual CSS/HTML scraping if OpenBrand is unavailable.
//
// The heavy lifting runs here on the edge, not the client.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// OpenBrand API (free tier)
const OPENBRAND_API = 'https://openbrand.sh/api/extract';
const OPENBRAND_API_KEY = Deno.env.get('OPENBRAND_API_KEY') || '';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface BrandResult {
  success: boolean;
  brand_name: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  palette: string[];
  logos: LogoAsset[];
  backdrop_images: string[];
  source: 'openbrand' | 'css' | 'none' | 'error';
  error?: string;
}

interface LogoAsset {
  url: string;
  type: string; // 'favicon' | 'apple-touch-icon' | 'svg' | 'og-image'
  width?: number;
  height?: number;
}

// ---------------------------------------------------------------------------
// OpenBrand API integration
// ---------------------------------------------------------------------------

async function extractViaOpenBrand(targetUrl: string): Promise<BrandResult | null> {
  if (!OPENBRAND_API_KEY) {
    console.log('No OPENBRAND_API_KEY set, skipping OpenBrand');
    return null;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(
      `${OPENBRAND_API}?url=${encodeURIComponent(targetUrl)}`,
      {
        headers: { Authorization: `Bearer ${OPENBRAND_API_KEY}` },
        signal: controller.signal,
      },
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`OpenBrand API returned ${response.status}`);
      return null;
    }

    const data = await response.json();
    console.log('OpenBrand response keys:', Object.keys(data));

    // Extract colors from OpenBrand response
    const colors: string[] = [];
    if (data.colors && Array.isArray(data.colors)) {
      for (const c of data.colors) {
        const hex = typeof c === 'string' ? c : c.hex || c.value || c.color;
        if (hex && typeof hex === 'string' && hex.startsWith('#')) {
          colors.push(hex.toUpperCase());
        }
      }
    }

    // Extract logos
    const logos: LogoAsset[] = [];
    if (data.logos && Array.isArray(data.logos)) {
      for (const logo of data.logos) {
        const url = typeof logo === 'string' ? logo : logo.url || logo.src;
        if (url) {
          logos.push({
            url,
            type: logo.type || 'unknown',
            width: logo.width,
            height: logo.height,
          });
        }
      }
    }

    // Extract backdrop images
    const backdrops: string[] = [];
    if (data.backdrop_images && Array.isArray(data.backdrop_images)) {
      for (const img of data.backdrop_images) {
        const url = typeof img === 'string' ? img : img.url || img.src;
        if (url) backdrops.push(url);
      }
    }

    // Deduplicate similar colors
    const palette = deduplicateColors(colors);

    return {
      success: palette.length > 0 || logos.length > 0,
      brand_name: data.brand_name || null,
      primaryColor: palette[0] || null,
      secondaryColor: palette[1] || null,
      palette,
      logos,
      backdrop_images: backdrops,
      source: 'openbrand',
    };
  } catch (err) {
    console.warn('OpenBrand API error:', err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Fallback: Manual CSS/HTML scraping
// ---------------------------------------------------------------------------

async function extractViaCSS(targetUrl: string): Promise<BrandResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  const response = await fetch(targetUrl, {
    signal: controller.signal,
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; TrigentAI/1.0; +https://trigentai.com)',
      Accept: 'text/html,application/xhtml+xml',
    },
  });

  clearTimeout(timeoutId);

  if (!response.ok) {
    throw new Error(`Failed to fetch URL: ${response.status}`);
  }

  const html = await response.text();
  const colorScores: Map<string, number> = new Map();

  // -- Extract brand name from <title> or og:site_name --
  let brandName: string | null = null;
  const ogSiteNameMatch = html.match(
    /<meta[^>]*property=["']og:site_name["'][^>]*content=["']([^"']+)["']/i,
  );
  if (ogSiteNameMatch) {
    brandName = ogSiteNameMatch[1];
  } else {
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch) {
      // Take first part before separator (|, -, –, —)
      brandName = titleMatch[1].split(/\s*[|\-–—]\s*/)[0].trim() || null;
    }
  }

  // -- Extract logos --
  const logos: LogoAsset[] = [];

  // Favicons
  const faviconMatches = html.matchAll(
    /<link[^>]*rel=["'](?:icon|shortcut icon)["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
  );
  for (const m of faviconMatches) {
    logos.push({ url: resolveUrl(m[1], targetUrl), type: 'favicon' });
  }

  // Apple touch icon
  const appleIconMatch = html.match(
    /<link[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["']/i,
  );
  if (appleIconMatch) {
    logos.push({ url: resolveUrl(appleIconMatch[1], targetUrl), type: 'apple-touch-icon' });
  }

  // og:image as backdrop
  const backdrops: string[] = [];
  const ogImageMatch = html.match(
    /<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i,
  );
  if (ogImageMatch) {
    backdrops.push(resolveUrl(ogImageMatch[1], targetUrl));
  }

  // -- Extract colors --

  // 1. theme-color meta tag (highest priority)
  const themeColorMatch =
    html.match(/<meta[^>]*name=["']theme-color["'][^>]*content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']theme-color["']/i);

  if (themeColorMatch) {
    const rgb = parseColor(themeColorMatch[1]);
    if (rgb && isValidBrandColor(rgb)) {
      colorScores.set(rgbToHex(rgb.r, rgb.g, rgb.b), 100);
    }
  }

  // 2. msapplication-TileColor
  const tileColorMatch = html.match(
    /<meta[^>]*name=["']msapplication-TileColor["'][^>]*content=["']([^"']+)["']/i,
  );
  if (tileColorMatch) {
    const rgb = parseColor(tileColorMatch[1]);
    if (rgb && isValidBrandColor(rgb)) {
      colorScores.set(rgbToHex(rgb.r, rgb.g, rgb.b), 80);
    }
  }

  // 3. Inline <style> blocks
  let allCSS = '';
  const styleMatches = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi);
  if (styleMatches) {
    for (const match of styleMatches) {
      allCSS += match.replace(/<\/?style[^>]*>/gi, '') + '\n';
    }
  }

  // 4. Inline style= attributes
  const inlineStyleMatches = html.match(/style=["']([^"']+)["']/gi);
  if (inlineStyleMatches) {
    for (const match of inlineStyleMatches) {
      allCSS += match.replace(/style=["']/gi, '').replace(/["']$/, '') + '\n';
    }
  }

  // 5. CSS custom properties (--brand-color, --primary, etc.)
  const cssVarMatches = allCSS.matchAll(
    /--(?:brand|primary|accent|main|theme)[^:]*:\s*([^;]+)/gi,
  );
  for (const m of cssVarMatches) {
    const rgb = parseColor(m[1].trim());
    if (rgb && isValidBrandColor(rgb)) {
      colorScores.set(rgbToHex(rgb.r, rgb.g, rgb.b), 90);
    }
  }

  // 6. External stylesheets (first 3 only)
  const linkMatches = html.match(
    /<link[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/gi,
  );
  if (linkMatches) {
    for (const linkMatch of linkMatches.slice(0, 3)) {
      const hrefMatch = linkMatch.match(/href=["']([^"']+)["']/i);
      if (hrefMatch) {
        try {
          const cssUrl = resolveUrl(hrefMatch[1], targetUrl);
          const cssCtrl = new AbortController();
          const tid = setTimeout(() => cssCtrl.abort(), 5000);
          const cssResp = await fetch(cssUrl, {
            signal: cssCtrl.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TrigentAI/1.0)' },
          });
          clearTimeout(tid);
          if (cssResp.ok) allCSS += await cssResp.text() + '\n';
        } catch {
          /* skip failed stylesheet */
        }
      }
    }
  }

  // 7. Extract all color literals from CSS
  const extractedColors = extractColorsFromCSS(allCSS);
  for (const colorStr of extractedColors) {
    const rgb = parseColor(colorStr);
    if (rgb && isValidBrandColor(rgb)) {
      const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
      colorScores.set(hex, (colorScores.get(hex) || 0) + getColorScore(allCSS, colorStr));
    }
  }

  // Sort by score, deduplicate similar
  const sorted = Array.from(colorScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => c);
  const palette = deduplicateColors(sorted);

  return {
    success: palette.length > 0,
    brand_name: brandName,
    primaryColor: palette[0] || null,
    secondaryColor: palette[1] || null,
    palette,
    logos,
    backdrop_images: backdrops,
    source: palette.length > 0 ? 'css' : 'none',
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveUrl(href: string, base: string): string {
  if (href.startsWith('http://') || href.startsWith('https://')) return href;
  if (href.startsWith('//')) return 'https:' + href;
  try {
    return new URL(href, base).href;
  } catch {
    return href;
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => {
        const hex = Math.max(0, Math.min(255, Math.round(x))).toString(16);
        return hex.length === 1 ? '0' + hex : hex;
      })
      .join('')
      .toUpperCase()
  );
}

function parseColor(color: string): { r: number; g: number; b: number } | null {
  color = color.trim().toLowerCase();

  const hex6 = color.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (hex6) return { r: parseInt(hex6[1], 16), g: parseInt(hex6[2], 16), b: parseInt(hex6[3], 16) };

  const hex3 = color.match(/^#?([a-f\d])([a-f\d])([a-f\d])$/i);
  if (hex3) return { r: parseInt(hex3[1] + hex3[1], 16), g: parseInt(hex3[2] + hex3[2], 16), b: parseInt(hex3[3] + hex3[3], 16) };

  const rgb = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgb) return { r: parseInt(rgb[1]), g: parseInt(rgb[2]), b: parseInt(rgb[3]) };

  const hsl = color.match(/hsla?\(\s*(\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%/);
  if (hsl) {
    const h = parseInt(hsl[1]) / 360;
    const s = parseInt(hsl[2]) / 100;
    const l = parseInt(hsl[3]) / 100;
    if (s === 0) {
      const v = Math.round(l * 255);
      return { r: v, g: v, b: v };
    }
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return {
      r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
      g: Math.round(hue2rgb(p, q, h) * 255),
      b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
    };
  }

  return null;
}

function isValidBrandColor(rgb: { r: number; g: number; b: number }): boolean {
  const { r, g, b } = rgb;
  if (r > 240 && g > 240 && b > 240) return false; // near-white
  if (r < 20 && g < 20 && b < 20) return false; // near-black
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === 0 ? 0 : (max - min) / max < 0.15) return false; // grayscale
  return true;
}

function extractColorsFromCSS(css: string): string[] {
  const colors: string[] = [];
  const patterns = [
    /#[a-fA-F0-9]{6}\b/g,
    /#[a-fA-F0-9]{3}\b/g,
    /rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)/gi,
    /hsla?\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%(?:\s*,\s*[\d.]+)?\s*\)/gi,
  ];
  for (const pattern of patterns) {
    const matches = css.match(pattern);
    if (matches) colors.push(...matches);
  }
  return colors;
}

function getColorScore(css: string, color: string): number {
  let score = 1;
  const escaped = color.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  for (const prop of ['background-color', 'background:', 'color:', 'border-color', 'fill:', 'stroke:']) {
    if (new RegExp(`${prop}[^;]*${escaped}`, 'gi').test(css)) score += 2;
  }

  for (const cls of ['brand', 'primary', 'accent', 'main', 'logo', 'header', 'nav', 'cta', 'btn']) {
    if (new RegExp(`\\.${cls}[^}]*${escaped}`, 'gi').test(css)) score += 5;
  }

  return score;
}

function deduplicateColors(colors: string[], maxCount = 6): string[] {
  const palette: string[] = [];
  const seen: { r: number; g: number; b: number }[] = [];

  for (const hex of colors) {
    const rgb = parseColor(hex);
    if (!rgb) continue;
    const isSimilar = seen.some((s) => {
      const d = Math.sqrt((rgb.r - s.r) ** 2 + (rgb.g - s.g) ** 2 + (rgb.b - s.b) ** 2);
      return d < 50;
    });
    if (!isSimilar) {
      palette.push(hex);
      seen.push(rgb);
      if (palette.length >= maxCount) break;
    }
  }
  return palette;
}

// ---------------------------------------------------------------------------
// Optionally persist brand data to workspace
// ---------------------------------------------------------------------------

async function saveBrandToWorkspace(
  result: BrandResult,
  userId: string | null,
  workspaceId: string | null,
) {
  if (!userId || !workspaceId) return;

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    await supabase
      .from('workspaces')
      .update({
        color: result.primaryColor,
        brand_name: result.brand_name,
        brand_data: {
          primaryColor: result.primaryColor,
          secondaryColor: result.secondaryColor,
          palette: result.palette,
          logos: result.logos,
          backdrop_images: result.backdrop_images,
          source: result.source,
          extracted_at: new Date().toISOString(),
        },
        updated_at: new Date().toISOString(),
      })
      .eq('id', workspaceId)
      .eq('owner_id', userId);

    console.log(`Saved brand data to workspace ${workspaceId}`);
  } catch (err) {
    console.warn('Failed to save brand data to workspace:', err);
  }
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { url, userId, workspaceId } = body;

    if (!url) {
      return new Response(
        JSON.stringify({ success: false, error: 'URL is required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      );
    }

    // Normalize URL
    let targetUrl = url;
    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      targetUrl = 'https://' + targetUrl;
    }

    console.log(`Extracting brand assets from: ${targetUrl}`);

    // ---- Strategy 1: OpenBrand API (primary - logos, colors, brand name) ----
    let result = await extractViaOpenBrand(targetUrl);

    // ---- Strategy 2: Manual CSS/HTML scraping (fallback) ----
    if (!result || !result.success) {
      console.log('Falling back to CSS extraction...');
      const cssResult = await extractViaCSS(targetUrl);

      if (result && result.brand_name && !cssResult.brand_name) {
        // Keep brand name from OpenBrand even if colors failed
        cssResult.brand_name = result.brand_name;
      }
      if (result && result.logos.length > 0 && cssResult.logos.length === 0) {
        cssResult.logos = result.logos;
      }

      result = cssResult;
    }

    // ---- Persist to workspace if IDs provided ----
    if (result.success && (userId || workspaceId)) {
      // Fire and forget - don't block the response
      saveBrandToWorkspace(result, userId, workspaceId).catch(() => {});
    }

    console.log(
      `Extracted: brand="${result.brand_name}" colors=${result.palette.length} logos=${result.logos.length} source=${result.source}`,
    );

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error extracting brand:', error);

    return new Response(
      JSON.stringify({
        success: false,
        brand_name: null,
        primaryColor: null,
        secondaryColor: null,
        palette: [],
        logos: [],
        backdrop_images: [],
        source: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
    );
  }
});
