# Microsoft OAuth Setup for Supabase

## The Error: "requested path is invalid"

This error occurs when:
1. The redirect URL in your code doesn't match what's registered in Supabase
2. The Azure OAuth provider isn't properly configured
3. The scopes are incorrectly formatted

## Fix: Configure Microsoft/Azure OAuth in Supabase Dashboard

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project: **emiezzncbvmjiyadogng**
3. Go to **Authentication > Providers**
4. Click on **Azure** (for Microsoft OAuth)
5. Enable the provider and configure:

### Required Settings:

**Redirect URLs to add:**
```
http://localhost:3000/auth/callback
https://trigentai.cloud/auth/callback
https://api.trigentai.com/auth/callback
```

**If using custom domain (api.trigentai.com):**
Also add:
```
https://api.trigentai.com/auth/callback
```

### To get Azure credentials:

1. Go to [Azure Portal](https://portal.azure.com)
2. Search for "App registrations"
3. Click "New registration"
4. Set:
   - **Name:** TrigentAI
   - **Supported account types:** Accounts in any organizational directory (Multi-tenant)
   - **Redirect URI:** Select "Web" and enter: `https://emiezzncbvmjiyadogng.supabase.co/auth/v1/callback`
5. Copy the **Client ID** and **Client Secret**
6. Paste into Supabase Azure provider settings

### In Supabase, set:
- **Client ID:** (from Azure)
- **Client Secret:** (from Azure)
- **Tenant:** (leave empty for multi-tenant or enter your specific tenant ID)

## Testing

After configuration:
1. Reload the page at http://localhost:3000
2. Click "Continue with Microsoft"
3. You should be redirected to Microsoft login
4. After authentication, you should return to `/auth/callback` and then to the dashboard

## Common Issues

| Error | Cause | Solution |
|-------|-------|----------|
| "requested path is invalid" | Redirect URL mismatch | Check all 3 redirect URLs are registered |
| "AADSTS700016" | Invalid redirect URI at Azure | Use the exact URL from Supabase |
| "AADSTS50058" | Silent sign-in request failed | Add the redirect URL to Azure app |

## Quick Debug Steps

1. Check browser console for the full error
2. Look at Network tab → check the redirect URL in the OAuth request
3. Compare with what's in Supabase settings
4. Ensure both Google and Microsoft OAuth are properly configured for development + production URLs
