import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';

// Google OAuth configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';

// Supabase client for server-side operations
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Scopes for different Google services
const SERVICE_SCOPES: Record<string, string[]> = {
  gmail: [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.labels',
    'https://www.googleapis.com/auth/gmail.modify',
  ],
  drive: [
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/drive.metadata.readonly',
  ],
  sheets: [
    'https://www.googleapis.com/auth/spreadsheets.readonly',
    'https://www.googleapis.com/auth/spreadsheets',
  ],
  docs: [
    'https://www.googleapis.com/auth/documents.readonly',
    'https://www.googleapis.com/auth/documents',
  ],
  calendar: [
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/calendar.events',
  ],
  photos: [
    'https://www.googleapis.com/auth/photoslibrary.readonly',
  ],
};

/**
 * GET /api/auth/google?service=gmail&userId=xxx
 * Initiates OAuth flow for a specific Google service
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const service = searchParams.get('service') || 'gmail';
  let userId = searchParams.get('userId');
  
  if (!GOOGLE_CLIENT_ID) {
    return NextResponse.json(
      { error: 'Google OAuth not configured. Please set GOOGLE_CLIENT_ID.' },
      { status: 500 }
    );
  }

  // Try to get userId from Supabase auth cookie if not provided
  if (!userId) {
    try {
      const cookieStore = await cookies();
      const authCookie = cookieStore.get('sb-emiezzncbvmjiyadogng-auth-token');
      
      if (authCookie?.value) {
        const tokenData = JSON.parse(authCookie.value);
        const { data: { user } } = await supabase.auth.getUser(tokenData.access_token);
        userId = user?.id || null;
      }
    } catch (e) {
      console.warn('Could not get user from auth cookie:', e);
    }
  }

  // Get scopes for the requested service
  const scopes = SERVICE_SCOPES[service] || SERVICE_SCOPES.gmail;
  
  // Build OAuth URL
  const redirectUri = `${request.nextUrl.origin}/api/auth/google/callback`;
  const state = JSON.stringify({ 
    service, 
    returnUrl: searchParams.get('returnUrl') || '/dashboard',
    userId, // Include userId in state for callback
    timestamp: Date.now(),
  });

  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: ['openid', 'email', 'profile', ...scopes].join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state: Buffer.from(state).toString('base64'),
  });

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  
  return NextResponse.redirect(authUrl);
}
