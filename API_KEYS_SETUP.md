# API Keys Setup Guide

## Overview

This project requires several API keys to function properly. For security reasons, **all API keys have been removed from the codebase** and must be configured via environment variables.

## Required API Keys

### 1. Google Gemini API Key
Used for AI analysis, content generation, and SWOT analysis.

**Environment Variables:**
- `NEXT_PUBLIC_GEMINI_API_KEY`

**How to obtain:**
1. Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Create a new API key
3. Add it to your `.env.local` file

### 2. Firebase Configuration
Used for authentication, database, and storage.

**Environment Variables:**
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`

**How to obtain:**
1. Visit [Firebase Console](https://console.firebase.google.com/)
2. Select your project (or create a new one)
3. Go to Project Settings > General
4. Scroll down to "Your apps" section
5. Copy the configuration values

### 3. Nano Banana API Key (Optional)
Used for AI image generation.

**Environment Variables:**
- `NEXT_PUBLIC_NANO_BANANA_API_KEY`

**How to obtain:**
1. Visit [Nano Banana](https://nanobanana.ai/)
2. Sign up for an account
3. Get your API key from the dashboard

### 4. NewsData.io API Key (Optional)
Used for fetching news feed data.

**Environment Variables:**
- `NEWSDATA_API_KEY`
- `NEXT_PUBLIC_NEWSDATA_API_KEY`

**How to obtain:**
1. Visit [NewsData.io](https://newsdata.io/)
2. Sign up for an account
3. Get your API key from the dashboard

### 5. Social Media APIs (Optional)
For social media integration features.

**Environment Variables:**
- `INSTAGRAM_ACCESS_TOKEN`
- `FACEBOOK_ACCESS_TOKEN`
- `GMAIL_CLIENT_ID`
- `GMAIL_CLIENT_SECRET`
- `NOTION_API_KEY`
- `TRELLO_API_KEY`
- `TRELLO_TOKEN`

## Setup Instructions

### Step 1: Copy Environment Template

```bash
cp .env.local.example .env.local
```

### Step 2: Edit .env.local

Open `.env.local` in your text editor and replace the placeholder values with your actual API keys:

```env
# AI API Keys
NEXT_PUBLIC_GEMINI_API_KEY=your_actual_gemini_api_key
NEXT_PUBLIC_NANO_BANANA_API_KEY=your_actual_nano_banana_api_key

# News API
NEWSDATA_API_KEY=your_actual_newsdata_api_key
NEXT_PUBLIC_NEWSDATA_API_KEY=your_actual_newsdata_api_key

# Firebase Configuration
NEXT_PUBLIC_FIREBASE_API_KEY=your_actual_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_actual_firebase_auth_domain
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_actual_firebase_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_actual_firebase_storage_bucket
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_actual_firebase_messaging_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_actual_firebase_app_id
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_actual_firebase_measurement_id
```

### Step 3: Verify Configuration

Run the verification script to test your configuration:

```bash
# Test Firebase configuration
node verify-firebase.js

# Test API keys
node test-apis.js
```

## Security Best Practices

1. **Never commit API keys to version control**
   - `.env.local` is already in `.gitignore`
   - Always use `.env.local` for local development

2. **Use different API keys for different environments**
   - Development: `.env.local`
   - Production: Configure in your hosting platform (Vercel, Netlify, etc.)

3. **Rotate API keys regularly**
   - Change your API keys periodically
   - Immediately rotate keys if they are exposed

4. **Use environment-specific configurations**
   - Production environments should use `.env.production.local`
   - Never share API keys via email or messaging apps

5. **Monitor API usage**
   - Regularly check your API usage dashboards
   - Set up alerts for unusual activity

## Deployment

### Vercel Deployment

Add environment variables in Vercel Dashboard:
1. Go to your project settings
2. Navigate to "Environment Variables"
3. Add all required variables
4. Redeploy your application

### Other Platforms

Refer to your hosting platform's documentation for setting environment variables:
- Netlify: Use "Environment Variables" in site settings
- AWS: Use Systems Manager Parameter Store
- Google Cloud: Use Secret Manager
- Azure: Use Key Vault

## Troubleshooting

### API Key Not Working

1. Verify the key is correctly copied (no extra spaces)
2. Check if the key has the required permissions
3. Ensure billing is enabled (for paid APIs)
4. Restart the development server after changing `.env.local`

### Firebase Connection Issues

1. Verify all Firebase configuration values are correct
2. Enable the required Firebase services in the console
3. Check firewall/network restrictions
4. Review Firebase security rules

### Environment Variables Not Loading

1. Ensure the file is named `.env.local` (not `.env.local.txt`)
2. Restart the Next.js development server
3. Check that the variable names are correct (including the `NEXT_PUBLIC_` prefix for client-side variables)

## Support

For additional help:
- Check the [Firebase Documentation](https://firebase.google.com/docs)
- Review [Google AI Documentation](https://ai.google.dev/docs)
- See [Next.js Environment Variables Guide](https://nextjs.org/docs/basic-features/environment-variables)
