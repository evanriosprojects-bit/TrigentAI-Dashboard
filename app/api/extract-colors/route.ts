import { NextResponse } from 'next/server';
import { extractBrandAssets } from 'openbrand';

// Brand asset extraction using openbrand (self-hosted, no API key)
// Falls back to manual CSS extraction if openbrand fails
export async function POST(request: Request) {
  try {
    const { url, userId, workspaceId } = await request.json();

    if (!url) {
      return NextResponse.json(
        { error: 'URL is required' },
        { status: 400 }
      );
    }

    // Normalize URL
    let normalizedUrl = url;
    if (!normalizedUrl.startsWith('http')) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    console.log(`[extract-colors] Extracting brand assets from: ${normalizedUrl}`);

    // PRIMARY: Use openbrand package (self-hosted, no API key)
    try {
      const result = await extractBrandAssets(normalizedUrl);
      console.log('[extract-colors] openbrand result:', JSON.stringify(result, null, 2).slice(0, 500));

      if (result.ok) {
        const data = result.data;

        // Extract colors
        const colors: string[] = [];
        if (data.colors && Array.isArray(data.colors)) {
          for (const c of data.colors) {
            const hex = typeof c === 'string' ? c : (c as any)?.hex || (c as any)?.value || (c as any)?.color;
            if (hex && typeof hex === 'string' && /^#[a-fA-F0-9]{3,8}$/.test(hex.trim())) {
              colors.push(normalizeColor(hex.trim()) || hex.trim().toUpperCase());
            }
          }
        }

        // Extract logos
        const logos: Array<{ url: string; type: string; width?: number; height?: number }> = [];
        if (data.logos && Array.isArray(data.logos)) {
          for (const logo of data.logos) {
            const logoUrl = typeof logo === 'string' ? logo : (logo as any)?.url || (logo as any)?.src;
            if (logoUrl) {
              logos.push({
                url: logoUrl,
                type: (logo as any)?.type || 'unknown',
                width: (logo as any)?.width,
                height: (logo as any)?.height,
              });
            }
          }
        }

        // Extract backdrop images
        const backdrops: string[] = [];
        if (data.backdrop_images && Array.isArray(data.backdrop_images)) {
          for (const img of data.backdrop_images) {
            const imgUrl = typeof img === 'string' ? img : (img as any)?.url || (img as any)?.src;
            if (imgUrl) backdrops.push(imgUrl);
          }
        }

        // Deduplicate similar colors
        const palette = deduplicateColors(colors.filter((c): c is string => c !== null));

        if (palette.length > 0 || logos.length > 0) {
          const brandResult = {
            success: true,
            brand_name: data.brand_name || null,
            primaryColor: palette[0] || null,
            secondaryColor: palette[1] || null,
            palette,
            logos,
            backdrop_images: backdrops,
            source: 'openbrand',
          };

          console.log(`[extract-colors] OpenBrand success: brand="${brandResult.brand_name}" colors=${palette.length} logos=${logos.length}`);

          // Save to workspace in background if IDs provided
          if (userId && workspaceId) {
            saveBrandToWorkspace(brandResult, userId, workspaceId).catch(() => {});
          }

          return NextResponse.json(brandResult);
        }
      }

      console.log('[extract-colors] openbrand returned no useful data, falling back to CSS extraction');
    } catch (openBrandError) {
      console.warn('[extract-colors] openbrand failed:', openBrandError instanceof Error ? openBrandError.message : openBrandError);
    }

    // FALLBACK: Manual CSS/HTML extraction
    return await extractViaCSS(normalizedUrl);

  } catch (error) {
    console.error('[extract-colors] Error:', error);
    return NextResponse.json(
      {
        success: false,
        brand_name: null,
        primaryColor: null,
        secondaryColor: null,
        palette: [],
        logos: [],
        backdrop_images: [],
        source: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// Fallback: Manual CSS/HTML scraping
// ---------------------------------------------------------------------------

async function extractViaCSS(normalizedUrl: string): Promise<NextResponse> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    const pageResponse = await fetch(normalizedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      redirect: 'follow',
    });

    clearTimeout(timeoutId);

    if (!pageResponse.ok) {
      throw new Error(`HTTP ${pageResponse.status}`);
    }

    const html = await pageResponse.text();
    const extractedColors: { color: string; priority: number; source: string }[] = [];

    const addColor = (color: string, priority: number, source: string) => {
      const normalized = normalizeColor(color);
      if (normalized && isValidBrandColor(normalized)) {
        extractedColors.push({ color: normalized, priority, source });
      }
    };

    // Brand name
    let brandName: string | null = null;
    const ogSiteName = html.match(/<meta[^>]*property=["']og:site_name["'][^>]*content=["']([^"']+)["']/i);
    if (ogSiteName) {
      brandName = ogSiteName[1];
    } else {
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      if (titleMatch) {
        brandName = titleMatch[1].split(/\s*[|\-–—]\s*/)[0].trim() || null;
      }
    }

    // Logos
    const logos: Array<{ url: string; type: string }> = [];
    const faviconMatches = html.matchAll(/<link[^>]*rel=["'](?:icon|shortcut icon)["'][^>]*href=["']([^"']+)["'][^>]*>/gi);
    for (const m of faviconMatches) {
      logos.push({ url: resolveUrl(m[1], normalizedUrl), type: 'favicon' });
    }
    const appleIcon = html.match(/<link[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["']/i);
    if (appleIcon) {
      logos.push({ url: resolveUrl(appleIcon[1], normalizedUrl), type: 'apple-touch-icon' });
    }

    // Backdrop images
    const backdrops: string[] = [];
    const ogImage = html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
    if (ogImage) {
      backdrops.push(resolveUrl(ogImage[1], normalizedUrl));
    }

    // theme-color meta tag
    const themeColor = html.match(/<meta[^>]*name=["']theme-color["'][^>]*content=["']([^"']+)["']/i)
      || html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']theme-color["']/i);
    if (themeColor) addColor(themeColor[1], 100, 'theme-color');

    // msapplication-TileColor
    const tileColor = html.match(/<meta[^>]*name=["']msapplication-TileColor["'][^>]*content=["']([^"']+)["']/i);
    if (tileColor) addColor(tileColor[1], 90, 'tile-color');

    // CSS custom properties
    const cssVarPatterns = [
      /--(?:primary|brand|main|accent|theme|highlight)(?:-color)?:\s*([#][a-fA-F0-9]{3,6})/gi,
      /--(?:color-)?(?:primary|brand|accent|theme)(?:-\d+)?:\s*([#][a-fA-F0-9]{3,6})/gi,
    ];
    cssVarPatterns.forEach((pattern) => {
      for (const match of html.matchAll(pattern)) {
        addColor(match[1], 80, 'css-variable');
      }
    });

    // Frequent hex colors
    const allHex = html.match(/#[a-fA-F0-9]{6}\b/g) || [];
    const colorCounts: Record<string, number> = {};
    for (const color of allHex) {
      const normalized = normalizeColor(color);
      if (normalized && isValidBrandColor(normalized)) {
        colorCounts[normalized] = (colorCounts[normalized] || 0) + 1;
      }
    }
    Object.entries(colorCounts)
      .filter(([, count]) => count >= 3)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .forEach(([color, count], index) => {
        addColor(color, 40 - index, `frequent-${count}x`);
      });

    // Sort, deduplicate
    const sortedColors = extractedColors
      .sort((a, b) => b.priority - a.priority)
      .reduce((acc: string[], item) => {
        if (!acc.includes(item.color)) acc.push(item.color);
        return acc;
      }, [])
      .slice(0, 6);

    const palette = deduplicateColors(sortedColors);

    console.log(`[extract-colors] CSS fallback: brand="${brandName}" colors=${palette.length} logos=${logos.length}`);

    return NextResponse.json({
      success: palette.length > 0,
      brand_name: brandName,
      primaryColor: palette[0] || null,
      secondaryColor: palette[1] || null,
      palette,
      logos,
      backdrop_images: backdrops,
      source: palette.length > 0 ? 'css' : 'none',
    });
  } catch (fetchError) {
    console.error('[extract-colors] CSS fallback failed:', fetchError);
    return NextResponse.json({
      success: false,
      brand_name: null,
      primaryColor: null,
      secondaryColor: null,
      palette: [],
      logos: [],
      backdrop_images: [],
      source: 'fetch-error',
      message: 'Could not access website. Make sure the URL is correct and accessible.',
    });
  }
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

function normalizeColor(color: string): string | null {
  if (!color) return null;
  const trimmed = color.trim().toLowerCase();

  if (/^#[a-f0-9]{6}$/i.test(trimmed)) return trimmed.toUpperCase();

  if (/^#[a-f0-9]{3}$/i.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`.toUpperCase();
  }

  const rgbMatch = trimmed.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbMatch) {
    const r = parseInt(rgbMatch[1]).toString(16).padStart(2, '0');
    const g = parseInt(rgbMatch[2]).toString(16).padStart(2, '0');
    const b = parseInt(rgbMatch[3]).toString(16).padStart(2, '0');
    return `#${r}${g}${b}`.toUpperCase();
  }

  return null;
}

function isValidBrandColor(hex: string): boolean {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  if (luminance < 20) return false;
  if (luminance > 250) return false;
  const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
  if (maxDiff < 10) return false;
  return true;
}

function deduplicateColors(colors: string[], maxCount = 6): string[] {
  const palette: string[] = [];
  const seen: { r: number; g: number; b: number }[] = [];

  for (const hex of colors) {
    if (!hex || !hex.startsWith('#') || hex.length !== 7) continue;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const isSimilar = seen.some(
      (s) => Math.sqrt((r - s.r) ** 2 + (g - s.g) ** 2 + (b - s.b) ** 2) < 50
    );
    if (!isSimilar) {
      palette.push(hex);
      seen.push({ r, g, b });
      if (palette.length >= maxCount) break;
    }
  }
  return palette;
}

// ---------------------------------------------------------------------------
// Save brand data to workspace (fire-and-forget)
// ---------------------------------------------------------------------------

async function saveBrandToWorkspace(
  result: { primaryColor: string | null; secondaryColor: string | null; palette: string[]; logos: any[]; backdrop_images: string[]; brand_name: string | null; source: string },
  userId: string,
  workspaceId: string
) {
  try {
    const { createClient } = await import('@supabase/supabase-js');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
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

    console.log(`[extract-colors] Saved brand data to workspace ${workspaceId}`);
  } catch (err) {
    console.warn('[extract-colors] Failed to save brand data:', err);
  }
}
