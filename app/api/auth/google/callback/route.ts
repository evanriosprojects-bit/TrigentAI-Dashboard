import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';

// Google OAuth configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';

// Supabase client for server-side operations
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.NEXT_SECRET_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  scope: string;
  id_token?: string;
}

interface GoogleUserInfo {
  id: string;
  email: string;
  name?: string;
  picture?: string;
}

/**
 * GET /api/auth/google/callback
 * Handles OAuth callback from Google
 * - Exchanges auth code for tokens
 * - Stores tokens in Supabase user_integrations table
 * - Sets cookies for client-side connection status
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  // Handle OAuth errors
  if (error) {
    console.error('Google OAuth error:', error);
    return NextResponse.redirect(
      `${request.nextUrl.origin}/?error=${encodeURIComponent(error)}&tab=connections`
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(
      `${request.nextUrl.origin}/?error=missing_params&tab=connections`
    );
  }

  try {
    // Decode state
    const decodedState = JSON.parse(Buffer.from(state, 'base64').toString());
    const { service, returnUrl, userId } = decodedState;

    // Exchange code for tokens
    const redirectUri = `${request.nextUrl.origin}/api/auth/google/callback`;
    
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error('Token exchange failed:', errorData);
      return NextResponse.redirect(
        `${request.nextUrl.origin}/?error=token_exchange_failed&tab=connections`
      );
    }

    const tokens: GoogleTokenResponse = await tokenResponse.json();
    
    // Calculate token expiry timestamp
    const tokenExpiry = new Date(Date.now() + tokens.expires_in * 1000).toISOString();
    
    // Parse scopes from the response
    const grantedScopes = tokens.scope.split(' ');

    // Try to get user info from Google to confirm identity
    let googleUserInfo: GoogleUserInfo | null = null;
    try {
      const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
          'Authorization': `Bearer ${tokens.access_token}`,
        },
      });
      if (userInfoResponse.ok) {
        googleUserInfo = await userInfoResponse.json();
      }
    } catch (e) {
      console.warn('Could not fetch Google user info:', e);
    }

    // Get the current user from Supabase auth cookie
    // The userId might be passed in state, or we get it from the session
    let currentUserId = userId;
    
    if (!currentUserId) {
      // Try to get user from Supabase auth cookie
      const cookieStore = await cookies();
      const authCookie = cookieStore.get('sb-emiezzncbvmjiyadogng-auth-token');
      
      if (authCookie?.value) {
        try {
          const tokenData = JSON.parse(authCookie.value);
          const { data: { user } } = await supabase.auth.getUser(tokenData.access_token);
          currentUserId = user?.id;
        } catch (e) {
          console.warn('Could not get user from auth cookie:', e);
        }
      }
    }

    // Store tokens in Supabase if we have a user ID
    if (currentUserId) {
      try {
        // Use the upsert function we created in the migration
        const { data, error: upsertError } = await supabase.rpc('upsert_user_integration', {
          p_user_id: currentUserId,
          p_integration_type: `google_${service}`,
          p_access_token: tokens.access_token,
          p_refresh_token: tokens.refresh_token || null,
          p_token_expiry: tokenExpiry,
          p_scopes: grantedScopes,
        });

        if (upsertError) {
          console.error('Failed to store integration in Supabase:', upsertError);
          // Don't fail the flow - cookies will still work as fallback
        } else {
          console.log(`Successfully stored ${service} integration for user ${currentUserId}`);
        }
        
        // Also update metadata with Google user info if available
        if (googleUserInfo) {
          await supabase
            .from('user_integrations')
            .update({
              metadata: {
                google_id: googleUserInfo.id,
                email: googleUserInfo.email,
                name: googleUserInfo.name,
                picture: googleUserInfo.picture,
              }
            })
            .eq('user_id', currentUserId)
            .eq('integration_type', `google_${service}`);
        }
      } catch (dbError) {
        console.error('Database error storing integration:', dbError);
        // Continue - cookies will work as fallback
      }
    } else {
      console.warn('No user ID available - tokens stored in cookies only');
    }

    // Store tokens in cookies as fallback/cache
    const cookieStore = await cookies();
    
    // Store access token for the specific service
    cookieStore.set(`google_${service}_token`, tokens.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: tokens.expires_in,
      path: '/',
    });

    // Store refresh token if provided
    if (tokens.refresh_token) {
      cookieStore.set(`google_${service}_refresh`, tokens.refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 365, // 1 year
        path: '/',
      });
    }

    // Mark service as connected (client-side will read this)
    cookieStore.set(`google_${service}_connected`, 'true', {
      httpOnly: false, // Allow client-side access
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 365, // 1 year
      path: '/',
    });

    // Notify client-side that OAuth completed (for ConnectorDropdown to refresh)
    cookieStore.set('oauth_completed', service, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60, // Short-lived, just for notification
      path: '/',
    });

    // Redirect back to the return URL or home page with success
    const redirectTo = returnUrl && returnUrl !== '/' ? returnUrl : '/';
    return NextResponse.redirect(
      `${request.nextUrl.origin}${redirectTo}?connected=${service}`
    );

  } catch (error) {
    console.error('OAuth callback error:', error);
    return NextResponse.redirect(
      `${request.nextUrl.origin}/?error=callback_failed`
    );
  }
}
