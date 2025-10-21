# Quick Setup Guide - API Keys Configuration

## 🚀 Quick Start (5 minutes)

### Step 1: Copy Environment File
```bash
cp .env.local.example .env.local
```

### Step 2: Add Your API Keys

Edit `.env.local` and add your keys:

```env
# Required for AI features
NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_key_here

# Required for Firebase backend
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

### Step 3: Get Your API Keys

#### Google Gemini API (Required)
1. Go to: https://makersuite.google.com/app/apikey
2. Click "Create API Key"
3. Copy and paste into `.env.local`

#### Firebase Config (Required)
1. Go to: https://console.firebase.google.com/
2. Select your project
3. Go to: Project Settings → General
4. Scroll to "Your apps" section
5. Copy each value into `.env.local`

### Step 4: Restart Dev Server
```bash
npm run dev
```

## 📋 Verification

Run these commands to verify your setup:

```bash
# Test Firebase
node verify-firebase.js

# Test APIs
node test-apis.js
```

## ⚠️ Important Security Notes

1. **Never commit `.env.local`** - It's already in `.gitignore`
2. **Rotate old keys** - If API keys were previously exposed, generate new ones
3. **Use different keys per environment** - Don't share production keys with development

## 🆘 Troubleshooting

### "API key not configured" error
- Check that `.env.local` exists in the root directory
- Verify all required keys are filled in (no "your_xxx_here" placeholders)
- Restart the development server

### Firebase connection issues
- Double-check all Firebase values are correct
- Enable required Firebase services in console
- Check firestore.rules and storage.rules are deployed

## 📚 More Information

- **Detailed Setup**: See [API_KEYS_SETUP.md](./API_KEYS_SETUP.md)
- **Security Info**: See [SECURITY_IMPROVEMENTS.md](./SECURITY_IMPROVEMENTS.md)
- **Environment Variables**: See `.env.example` for all available options

## ✅ Checklist

- [ ] Copied `.env.local.example` to `.env.local`
- [ ] Added Google Gemini API key
- [ ] Added Firebase configuration (all 7 values)
- [ ] Restarted development server
- [ ] Verified with `node verify-firebase.js`
- [ ] Verified with `node test-apis.js`
- [ ] Optional: Added social media API keys
- [ ] Optional: Added NewsData.io API key

---

**Need help?** Check the [API_KEYS_SETUP.md](./API_KEYS_SETUP.md) for detailed instructions.
