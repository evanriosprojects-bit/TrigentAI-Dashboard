import { NextResponse } from 'next/server';

// Enhanced color extraction from website meta tags, CSS, and stylesheets
export async function POST(request: Request) {
  try {
    const { url } = await request.json();
    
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
    
    console.log(`[extract-colors] Fetching: ${normalizedUrl}`);
    
    try {
      // Fetch the website HTML to extract meta colors
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // Increased timeout
      
      const pageResponse = await fetch(normalizedUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Cache-Control': 'no-cache',
        },
        redirect: 'follow',
      });
      
      clearTimeout(timeoutId);
      
      if (!pageResponse.ok) {
        console.log(`[extract-colors] HTTP ${pageResponse.status} from ${normalizedUrl}`);
        throw new Error(`HTTP ${pageResponse.status}`);
      }
      
      const html = await pageResponse.text();
      console.log(`[extract-colors] Got ${html.length} bytes of HTML`);
      
      const extractedColors: { color: string; priority: number; source: string }[] = [];
      
      // Helper to add color with priority (higher = more important)
      const addColor = (color: string, priority: number, source: string) => {
        const normalized = normalizeColor(color);
        if (normalized && isValidBrandColor(normalized)) {
          extractedColors.push({ color: normalized, priority, source });
        }
      };
      
      // 1. Extract theme-color meta tag (highest priority)
      const themeColorMatch = html.match(/<meta[^>]*name=["']theme-color["'][^>]*content=["']([^"']+)["']/i)
        || html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']theme-color["']/i);
      if (themeColorMatch) {
        console.log(`[extract-colors] Found theme-color: ${themeColorMatch[1]}`);
        addColor(themeColorMatch[1], 100, 'theme-color');
      }
      
      // 2. Extract msapplication-TileColor
      const tileColorMatch = html.match(/<meta[^>]*name=["']msapplication-TileColor["'][^>]*content=["']([^"']+)["']/i);
      if (tileColorMatch) {
        addColor(tileColorMatch[1], 90, 'tile-color');
      }
      
      // 3. Extract Open Graph color
      const ogColorMatch = html.match(/<meta[^>]*property=["']og:theme_color["'][^>]*content=["']([^"']+)["']/i);
      if (ogColorMatch) {
        addColor(ogColorMatch[1], 85, 'og-theme');
      }
      
      // 4. Extract ALL hex colors from page (broader search)
      const allHexColors = html.match(/#[a-fA-F0-9]{6}\b/g) || [];
      const allShortHexColors = html.match(/#[a-fA-F0-9]{3}\b/g) || [];
      const allColors = [...allHexColors, ...allShortHexColors];
      
      // Count color occurrences
      const colorCounts: Record<string, number> = {};
      for (const color of allColors) {
        const normalized = normalizeColor(color);
        if (normalized && isValidBrandColor(normalized)) {
          colorCounts[normalized] = (colorCounts[normalized] || 0) + 1;
        }
      }
      
      // Add frequently used colors (appear 3+ times)
      Object.entries(colorCounts)
        .filter(([_, count]) => count >= 3)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .forEach(([color, count], index) => {
          addColor(color, 40 - index, `frequent-${count}x`);
        });

      // 5. Extract CSS custom properties (variables)
      const cssVarPatterns = [
        /--(?:primary|brand|main|accent|theme|highlight)(?:-color)?:\s*([#][a-fA-F0-9]{3,6})/gi,
        /--(?:color-)?(?:primary|brand|accent|theme)(?:-\d+)?:\s*([#][a-fA-F0-9]{3,6})/gi,
        /--(?:btn|button|cta)(?:-primary)?(?:-bg)?(?:-color)?:\s*([#][a-fA-F0-9]{3,6})/gi,
      ];
      
      cssVarPatterns.forEach((pattern, index) => {
        const matches = html.matchAll(pattern);
        for (const match of matches) {
          addColor(match[1], 80 - index * 5, 'css-variable');
        }
      });
      
      // 6. Look for colors in style blocks
      const styleBlockMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi);
      if (styleBlockMatch) {
        const allStyles = styleBlockMatch.join(' ');
        
        const brandSelectorPatterns = [
          /\.(?:primary|brand|accent|theme|highlight)[^{]*\{[^}]*(?:background(?:-color)?|color):\s*([#][a-fA-F0-9]{3,6})/gi,
          /(?:\.btn-primary|\.button-primary|\.cta-button)[^{]*\{[^}]*background(?:-color)?:\s*([#][a-fA-F0-9]{3,6})/gi,
          /a[^{]*\{[^}]*color:\s*([#][a-fA-F0-9]{3,6})/gi,
          /(?:header|nav|\.header|\.navbar)[^{]*\{[^}]*background(?:-color)?:\s*([#][a-fA-F0-9]{3,6})/gi,
        ];
        
        brandSelectorPatterns.forEach((pattern, index) => {
          const matches = allStyles.matchAll(pattern);
          for (const match of matches) {
            addColor(match[1], 60 - index * 5, 'style-block');
          }
        });
      }
      
      // Sort by priority and get unique colors
      const sortedColors = extractedColors
        .sort((a, b) => b.priority - a.priority)
        .reduce((acc: string[], item) => {
          if (!acc.includes(item.color)) {
            acc.push(item.color);
          }
          return acc;
        }, [])
        .slice(0, 6);
      
      console.log(`[extract-colors] Found ${sortedColors.length} colors: ${sortedColors.join(', ')}`);
      
      if (sortedColors.length > 0) {
        return NextResponse.json({
          success: true,
          primaryColor: sortedColors[0],
          palette: sortedColors,
          source: extractedColors.find(c => c.color === sortedColors[0])?.source || 'extracted'
        });
      }
      
      // Fallback: Try less strict validation for ANY hex color found
      const anyHexColors = html.match(/#[a-fA-F0-9]{6}\b/g) || [];
      const fallbackColors = anyHexColors
        .map(c => normalizeColor(c))
        .filter((c): c is string => c !== null && isUsableColor(c))
        .filter((c, i, arr) => arr.indexOf(c) === i) // Unique
        .slice(0, 6);
      
      if (fallbackColors.length > 0) {
        console.log(`[extract-colors] Using fallback colors: ${fallbackColors.join(', ')}`);
        return NextResponse.json({
          success: true,
          primaryColor: fallbackColors[0],
          palette: fallbackColors,
          source: 'fallback-any-hex'
        });
      }
      
      // Last resort: return a default color
      console.log(`[extract-colors] No colors found, returning default`);
      return NextResponse.json({
        success: false,
        message: 'Could not extract brand color from website. Try selecting manually.',
        primaryColor: null,
        palette: [],
        source: 'not-found'
      });
      
    } catch (fetchError) {
      console.error('Page fetch failed:', fetchError);
      return NextResponse.json({
        success: false,
        message: 'Could not access website. Make sure the URL is correct and accessible.',
        primaryColor: null,
        palette: [],
        source: 'fetch-error'
      });
    }
    
  } catch (error) {
    console.error('Color extraction error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to extract colors',
        primaryColor: null,
        palette: [],
        source: 'error'
      },
      { status: 500 }
    );
  }
}

// Normalize color to hex format
function normalizeColor(color: string): string | null {
  if (!color) return null;
  
  let trimmed = color.trim().toLowerCase();
  
  // Already hex
  if (/^#[a-f0-9]{6}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  
  // Short hex (#fff -> #FFFFFF)
  if (/^#[a-f0-9]{3}$/i.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`.toUpperCase();
  }
  
  // RGB/RGBA
  const rgbMatch = trimmed.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgbMatch) {
    const r = parseInt(rgbMatch[1]).toString(16).padStart(2, '0');
    const g = parseInt(rgbMatch[2]).toString(16).padStart(2, '0');
    const b = parseInt(rgbMatch[3]).toString(16).padStart(2, '0');
    return `#${r}${g}${b}`.toUpperCase();
  }
  
  return null;
}

// Check if a color is suitable as a brand color (not too dark, not too light, not grayscale)
function isValidBrandColor(hex: string): boolean {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return false;
  
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  
  // Calculate luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b);
  
  // Skip VERY dark colors (near black) - more permissive threshold
  if (luminance < 20) return false;
  
  // Skip VERY light colors (near white) - more permissive threshold
  if (luminance > 250) return false;
  
  // Skip pure grayscale colors (where r, g, b are very similar)
  // More permissive: allow slight color variations
  const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
  if (maxDiff < 10) return false;
  
  return true;
}

// Less strict validation for fallback colors
function isUsableColor(hex: string): boolean {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return false;
  
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  
  // Only skip pure black and pure white
  if (r === 0 && g === 0 && b === 0) return false;
  if (r === 255 && g === 255 && b === 255) return false;
  
  return true;
}
