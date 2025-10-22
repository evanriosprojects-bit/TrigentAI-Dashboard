# Microsoft/Azure OAuth Debugging Guide

## Error: "requested path is invalid"

This error happens when the **redirect URL in your code** doesn't match what's **registered in Supabase**.

## Step-by-Step Fix

### 1. Check Your Current Redirect URL

The app currently sends users to: `http://localhost:3000/auth/callback`

### 2. Open Supabase Dashboard

**URL:** https://app.supabase.com/project/emiezzncbvmjiyadogng/auth/providers

### 3. Configure OAuth Providers

#### For Google OAuth:
1. Click **Google** provider
2. Ensure these are enabled:
   - ✅ Client ID from Google Cloud Console
   - ✅ Client Secret from Google Cloud Console
3. Under "Redirect URLs", add:
   ```
   http://localhost:3000/auth/callback
   ```

#### For Microsoft/Azure OAuth:
1. Click **Azure** provider
2. Add:
   - ✅ Tenant ID (from Azure Portal > Azure AD > Overview)
   - ✅ Client ID (from Azure Portal > App Registrations > Your App)
   - ✅ Client Secret (from Azure Portal > App Registrations > Certificates & Secrets)
3. Under "Redirect URLs", add:
   ```
   http://localhost:3000/auth/callback
   ```

### 4. Verify in Azure Portal

Go to: **Azure Portal > App Registrations > TrigentAI > Authentication**

Under **Redirect URIs**, add:
```
https://emiezzncbvmjiyadogng.supabase.co/auth/v1/callback
```

This MUST match what Supabase expects.

### 5. Test the Flow

1. Navigate to http://localhost:3000
2. Click "Continue with Microsoft"
3. Open **Browser Console** (F12 → Console tab)
4. You should see logs like:
   ```
   🔐 Starting OAuth sign-in with: microsoft
   📍 Current origin: http://localhost:3000
   Starting Microsoft Azure OAuth...
   Microsoft OAuth result: {data: {...}}
   ```

### 6. Troubleshooting

| Error Message | Cause | Solution |
|---------------|-------|----------|
| "requested path is invalid" | Redirect URL not in Supabase | Add `http://localhost:3000/auth/callback` in Supabase Providers |
| "AADSTS700016" | Invalid redirect URI | Ensure Azure Redirect URI matches exactly |
| "AADSTS50058" | Silent sign-in failed | Check tenant ID is correct |
| Page redirects but stays blank | Session not set up | Check browser console for errors |

## Quick Checklist

- [ ] Supabase Azure provider is **enabled**
- [ ] Tenant ID is set in Supabase
- [ ] Client ID is set in Supabase
- [ ] Client Secret is set in Supabase
- [ ] `http://localhost:3000/auth/callback` is added as Redirect URL in Supabase
- [ ] Azure App Registration has `https://emiezzncbvmjiyadogng.supabase.co/auth/v1/callback` as Redirect URI
- [ ] Browser console shows successful OAuth result
- [ ] No CORS errors in Network tab

## If Still Not Working

1. **Clear browser cache** (Ctrl+Shift+Delete or Cmd+Shift+Delete)
2. **Check browser console** for the exact error
3. **Verify environment variables** are loaded:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://emiezzncbvmjiyadogng.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-key>
   ```
4. **Test Google OAuth first** - if it works, Microsoft should work too
5. **Look at Network tab** → search for `/auth/v1/` to see the actual redirect happening
