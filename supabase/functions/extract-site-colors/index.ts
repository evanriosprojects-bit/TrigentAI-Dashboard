// Supabase Edge Function: Extract Colors from Website
// Deploys to: supabase functions deploy extract-site-colors
// 
// This function extracts the primary brand colors from a website by:
// 1. Fetching the HTML and CSS
// 2. Parsing color values from stylesheets
// 3. Analyzing meta tags and theme-color
// 4. Returning a color palette

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { DOMParser } from 'https://deno.land/x/deno_dom@v0.1.38/deno-dom-wasm.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ColorResult {
  success: boolean;
  primaryColor: string | null;
  palette: string[];
  source: string;
  error?: string;
}

// Convert RGB to HEX
function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => {
    const hex = Math.max(0, Math.min(255, Math.round(x))).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('').toUpperCase();
}

// Parse color string to RGB
function parseColor(color: string): { r: number; g: number; b: number } | null {
  color = color.trim().toLowerCase();
  
  // HEX format
  const hexMatch = color.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (hexMatch) {
    return {
      r: parseInt(hexMatch[1], 16),
      g: parseInt(hexMatch[2], 16),
      b: parseInt(hexMatch[3], 16),
    };
  }
  
  // Short HEX format
  const shortHexMatch = color.match(/^#?([a-f\d])([a-f\d])([a-f\d])$/i);
  if (shortHexMatch) {
    return {
      r: parseInt(shortHexMatch[1] + shortHexMatch[1], 16),
      g: parseInt(shortHexMatch[2] + shortHexMatch[2], 16),
      b: parseInt(shortHexMatch[3] + shortHexMatch[3], 16),
    };
  }
  
  // RGB format
  const rgbMatch = color.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/);
  if (rgbMatch) {
    return {
      r: parseInt(rgbMatch[1]),
      g: parseInt(rgbMatch[2]),
      b: parseInt(rgbMatch[3]),
    };
  }
  
  // RGBA format
  const rgbaMatch = color.match(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*[\d.]+\s*\)/);
  if (rgbaMatch) {
    return {
      r: parseInt(rgbaMatch[1]),
      g: parseInt(rgbaMatch[2]),
      b: parseInt(rgbaMatch[3]),
    };
  }
  
  // HSL format (simplified conversion)
  const hslMatch = color.match(/hsl\(\s*(\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%\s*\)/);
  if (hslMatch) {
    const h = parseInt(hslMatch[1]) / 360;
    const s = parseInt(hslMatch[2]) / 100;
    const l = parseInt(hslMatch[3]) / 100;
    
    let r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1/3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1/3);
    }
    
    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255),
    };
  }
  
  return null;
}

// Check if color is too light, dark, or grayscale
function isValidBrandColor(rgb: { r: number; g: number; b: number }): boolean {
  const { r, g, b } = rgb;
  
  // Skip near-white
  if (r > 240 && g > 240 && b > 240) return false;
  
  // Skip near-black
  if (r < 20 && g < 20 && b < 20) return false;
  
  // Skip grayscale (low saturation)
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const saturation = max === 0 ? 0 : (max - min) / max;
  if (saturation < 0.15) return false;
  
  return true;
}

// Extract colors from CSS text
function extractColorsFromCSS(css: string): string[] {
  const colors: string[] = [];
  
  // Match various color formats
  const colorPatterns = [
    /#[a-fA-F0-9]{6}\b/g,
    /#[a-fA-F0-9]{3}\b/g,
    /rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)/gi,
    /rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*[\d.]+\s*\)/gi,
    /hsl\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%\s*\)/gi,
  ];
  
  for (const pattern of colorPatterns) {
    const matches = css.match(pattern);
    if (matches) {
      colors.push(...matches);
    }
  }
  
  return colors;
}

// Score color by importance (appears in important CSS properties)
function getColorScore(css: string, color: string): number {
  let score = 1;
  
  // Higher score for colors in important properties
  const importantProps = [
    'background-color',
    'background:',
    'color:',
    'border-color',
    'fill:',
    'stroke:',
  ];
  
  for (const prop of importantProps) {
    const regex = new RegExp(`${prop}[^;]*${color.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi');
    if (regex.test(css)) {
      score += 2;
    }
  }
  
  // Higher score for colors in class names with brand/primary/accent
  const brandClasses = ['brand', 'primary', 'accent', 'main', 'logo', 'header', 'nav'];
  for (const cls of brandClasses) {
    const regex = new RegExp(`\\.${cls}[^}]*${color.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi');
    if (regex.test(css)) {
      score += 5;
    }
  }
  
  return score;
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();
    
    if (!url) {
      return new Response(
        JSON.stringify({ success: false, error: 'URL is required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    // Normalize URL
    let targetUrl = url;
    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      targetUrl = 'https://' + targetUrl;
    }

    console.log(`Extracting colors from: ${targetUrl}`);

    // Fetch the webpage
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TrigentAI/1.0; +https://trigentai.com)',
        'Accept': 'text/html,application/xhtml+xml',
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Failed to fetch URL: ${response.status}`);
    }

    const html = await response.text();
    const colorCounts: Map<string, number> = new Map();
    const colorScores: Map<string, number> = new Map();

    // 1. Check meta tags for theme-color
    const themeColorMatch = html.match(/<meta[^>]*name=["']theme-color["'][^>]*content=["']([^"']+)["']/i) ||
                            html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']theme-color["']/i);
    
    if (themeColorMatch) {
      const rgb = parseColor(themeColorMatch[1]);
      if (rgb && isValidBrandColor(rgb)) {
        const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
        colorScores.set(hex, 100); // High priority for theme-color
        console.log(`Found theme-color: ${hex}`);
      }
    }

    // 2. Check for Apple touch icon colors (often brand color)
    const appleTouchMatch = html.match(/<link[^>]*rel=["']apple-touch-icon["'][^>]*>/gi);
    
    // 3. Extract inline styles
    const styleMatches = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi);
    let allCSS = '';
    
    if (styleMatches) {
      for (const match of styleMatches) {
        const cssContent = match.replace(/<\/?style[^>]*>/gi, '');
        allCSS += cssContent + '\n';
      }
    }

    // 4. Extract inline style attributes
    const inlineStyleMatches = html.match(/style=["']([^"']+)["']/gi);
    if (inlineStyleMatches) {
      for (const match of inlineStyleMatches) {
        const style = match.replace(/style=["']/gi, '').replace(/["']$/, '');
        allCSS += style + '\n';
      }
    }

    // 5. Fetch external stylesheets
    const linkMatches = html.match(/<link[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/gi);
    if (linkMatches) {
      const baseUrl = new URL(targetUrl);
      
      for (const linkMatch of linkMatches.slice(0, 3)) { // Limit to first 3 stylesheets
        const hrefMatch = linkMatch.match(/href=["']([^"']+)["']/i);
        if (hrefMatch) {
          try {
            let cssUrl = hrefMatch[1];
            if (cssUrl.startsWith('//')) {
              cssUrl = 'https:' + cssUrl;
            } else if (cssUrl.startsWith('/')) {
              cssUrl = baseUrl.origin + cssUrl;
            } else if (!cssUrl.startsWith('http')) {
              cssUrl = new URL(cssUrl, baseUrl).href;
            }
            
            const cssController = new AbortController();
            const cssTimeoutId = setTimeout(() => cssController.abort(), 5000);
            
            const cssResponse = await fetch(cssUrl, {
              signal: cssController.signal,
              headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TrigentAI/1.0)' },
            });
            
            clearTimeout(cssTimeoutId);
            
            if (cssResponse.ok) {
              allCSS += await cssResponse.text() + '\n';
            }
          } catch (e) {
            console.warn(`Failed to fetch stylesheet: ${e}`);
          }
        }
      }
    }

    // Extract all colors from CSS
    const extractedColors = extractColorsFromCSS(allCSS);
    
    for (const colorStr of extractedColors) {
      const rgb = parseColor(colorStr);
      if (rgb && isValidBrandColor(rgb)) {
        const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
        colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
        colorScores.set(hex, (colorScores.get(hex) || 0) + getColorScore(allCSS, colorStr));
      }
    }

    // Sort colors by score
    const sortedColors = Array.from(colorScores.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([color]) => color);

    // Get top colors (deduplicated, similar colors grouped)
    const palette: string[] = [];
    const seenColors: { r: number; g: number; b: number }[] = [];
    
    for (const hex of sortedColors) {
      const rgb = parseColor(hex);
      if (!rgb) continue;
      
      // Check if we already have a similar color
      const isSimilar = seenColors.some(seen => {
        const distance = Math.sqrt(
          Math.pow(rgb.r - seen.r, 2) +
          Math.pow(rgb.g - seen.g, 2) +
          Math.pow(rgb.b - seen.b, 2)
        );
        return distance < 50; // Threshold for similarity
      });
      
      if (!isSimilar) {
        palette.push(hex);
        seenColors.push(rgb);
        if (palette.length >= 5) break;
      }
    }

    const result: ColorResult = {
      success: palette.length > 0,
      primaryColor: palette[0] || null,
      palette,
      source: palette.length > 0 ? 'css' : 'none',
    };

    console.log(`Extracted ${palette.length} colors: ${palette.join(', ')}`);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error extracting colors:', error);
    
    return new Response(
      JSON.stringify({
        success: false,
        primaryColor: null,
        palette: [],
        source: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
