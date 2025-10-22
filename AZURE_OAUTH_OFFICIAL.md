# Azure/Microsoft OAuth Setup - Official Guide

Based on Supabase official documentation: https://supabase.com/docs/guides/auth/social-login/auth-azure

## Step 1: Create an Azure OAuth Application

1. Go to [Azure Portal](https://portal.azure.com)
2. Select **Microsoft Entra ID** from Azure Services
3. Click **App registrations** → **New registration**
4. Fill in:
   - **Name:** TrigentAI
   - **Supported account types:** Accounts in any organizational directory (Multi-tenant)
   - **Redirect URI:** Select "Web" and enter:
     ```
     https://emiezzncbvmjiyadogng.supabase.co/auth/v1/callback
     ```
5. Click **Register**

## Step 2: Obtain Client Credentials

### Get Client ID:
1. On the app overview page, copy the **Application (client) ID**
2. Keep this handy for Supabase

### Get Client Secret:
1. Click **Certificates & secrets** in the left panel
2. Under **Client secrets**, click **New client secret**
3. Set expiry (e.g., 24 months)
4. Copy the **Value** (not Secret ID) to Supabase
5. **IMPORTANT:** Mark the expiry date in your calendar

## Step 3: Configure Tenant URL (Optional but Recommended)

By default, Supabase uses: `https://login.microsoftonline.com/common`

If you want to restrict to your organization:
1. Get your **Tenant ID** from Azure Portal → Microsoft Entra ID → Overview
2. Use this in Supabase: `https://login.microsoftonline.com/<tenant-id>`

## Step 4: Set Email as Required Claim (Security Best Practice)

1. In Azure Portal, go to your app → **Manifest**
2. Find `"optionalClaims"` and replace with:
```json
"optionalClaims": {
  "idToken": [
    {
      "name": "xms_edov",
      "source": null,
      "essential": false,
      "additionalProperties": []
    },
    {
      "name": "email",
      "source": null,
      "essential": false,
      "additionalProperties": []
    }
  ],
  "accessToken": [
    {
      "name": "xms_edov",
      "source": null,
      "essential": false,
      "additionalProperties": []
    }
  ],
  "saml2Token": []
}
```
3. Click **Save**

## Step 5: Configure in Supabase Dashboard

1. Go to [Supabase Dashboard](https://app.supabase.com/project/emiezzncbvmjiyadogng/auth/providers)
2. Click **Azure** provider
3. Enable it and fill in:
   - **Client ID:** (from Step 2)
   - **Client Secret:** (from Step 2)
   - **Tenant URL:** (Optional: `https://login.microsoftonline.com/<tenant-id>`)

## Step 6: Add Redirect URLs for All Environments

In Supabase, under the Azure provider, add redirect URLs:
```
http://localhost:3000/auth/callback
https://trigentai.cloud/auth/callback
https://www.trigentai.cloud/auth/callback
https://app.trigentai.cloud/auth/callback
```

## Step 7: Test the Flow

1. Go to http://localhost:3000
2. Click **Continue with Microsoft**
3. You should be redirected to Microsoft login
4. After authentication, you'll return to `/auth/callback`
5. Check browser console (F12) for logs

## Troubleshooting

| Error | Cause | Solution |
|-------|-------|----------|
| "requested path is invalid" | Redirect URL not registered | Add `http://localhost:3000/auth/callback` in Azure Portal AND Supabase |
| "AADSTS700016" | Invalid redirect URI | Ensure Azure uses: `https://emiezzncbvmjiyadogng.supabase.co/auth/v1/callback` |
| "AADSTS50058" | Silent sign-in request failed | Check tenant ID is correct; try using `common` tenant first |
| Login page blank after redirect | Missing email claim | Verify email claim is in Azure manifest |
| "No valid tenant" | Tenant URL issue | Remove tenant URL and use default `common` |

## Code Implementation

The app uses:
- **Scopes:** `email` (required by Supabase)
- **Redirect URL:** `http://localhost:3000/auth/callback`
- **Code exchange:** Automatic via `exchangeCodeForSession(code)`

## Environment Variables

Verify these are set in `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://emiezzncbvmjiyadogng.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-key>
```

## Additional Resources

- [Supabase Auth Azure Guide](https://supabase.com/docs/guides/auth/social-login/auth-azure)
- [Azure App Registration](https://portal.azure.com)
- [Next.js Auth Callback Pattern](https://supabase.com/docs/guides/auth/server-side-rendering)
