# Copilot Instructions for TrigentAI Dashboard

## Development Workflow

### Before Deploying or Applying to Source Code
1. **Always test features locally in the browser first**
2. Use Vertex API for AI features testing
3. Verify functionality works correctly before committing
4. Use local storage for data persistence during development (no Supabase until ready)

### Testing Protocol
1. Run `npm run dev` to start local development server
2. Test all new features in the browser
3. Check console for errors
4. Verify UI/UX behaves as expected
5. Only after local testing, apply changes to source code

## Design Guidelines

### Input Fields & Forms
- **NO inner borders** - Use clean, single-line borders only
- Use subtle border colors: `border-gray-800` for dark mode
- Focus states: Single color border change (e.g., `border-[#9CF35B]`), no box-shadow rings
- Placeholder text: `text-gray-500` - subtle but readable
- Background: Transparent or very subtle (`bg-gray-900/30`)
- Labels: Above inputs, small text (`text-sm text-gray-400`)

### Buttons & Cards
- Avoid thick borders on selection - use subtle background changes instead
- Selected state: Background highlight + thin accent border, not thick rings
- Card selection: `bg-[color]/10` + `border-[color]/50` (subtle, not overwhelming)
- Button sizing: Adequate padding, not cramped

### Icons
- Use professional SVG icons (Lucide React preferred)
- NO emoji icons in production UI (except for decorative industry/category labels)
- Micro-animations: Subtle scale/opacity on hover, not bouncy/playful

### Scrolling
- Page containers: `min-h-screen` with `overflow-hidden`
- Form areas only should scroll: `max-h-[calc(100vh-200px)] overflow-y-auto`
- Use `custom-scrollbar` class for styled scrollbars

### Color Palette (TrigentAI Brand)
- Primary: `#9CF35B` (Trigent Green)
- BI Agent: `#E93841` (Red)
- AI Agent: `#25C6F7` (Cyan)  
- GX Agent: `#92DE6D` (Light Green)
- Background: `#060703` (Near Black)
- Text: `#FFFFFF` (White), `#9CA3AF` (Gray-400)

## Project Architecture

### Current Stack
- **Framework**: Next.js 15 with App Router
- **UI Components**: HeroUI React + Tailwind CSS
- **State Management**: Zustand with persist middleware
- **AI Services**: Google Vertex AI (Gemini models)
- **Auth**: Supabase Auth (OAuth + Email + Phone)
- **Storage**: Local Storage (development) → Supabase (production)

### Agent Structure
Each agent (BI, AI, GX) should be:
- Self-contained with clear responsibilities
- Use Google AI Service for AI-powered features
- Store data locally first, then sync to Supabase
- Have proper error handling and fallback mechanisms

### Onboarding Flow
1. Profile Creation (identity)
2. Workspace Creation (business context)
3. Location & Market (geographic context)
4. Business Goals (personalization)
5. Plan Selection (monetization)
6. Summary & Confirmation
7. Setup Animation → Dashboard

### Data Flow Pattern
```
User Input → Local State (Zustand) → Local Storage → [Later: Supabase Sync]
```

## Code Standards

### TypeScript
- Use strict typing
- Define interfaces for all data structures
- Avoid `any` type unless absolutely necessary

### Components
- Use functional components with hooks
- Implement proper loading and error states
- Add motion/animation for better UX
- Follow accessibility guidelines

### State Management
- Use Zustand for global state
- Use persist middleware for local storage
- Keep state slices focused and minimal

## Testing Checklist
- [ ] Feature works in development mode
- [ ] No console errors
- [ ] Responsive design works on mobile
- [ ] Dark mode compatible
- [ ] Error states handled gracefully
- [ ] Loading states implemented
- [ ] Input fields have clean, borderless design
- [ ] No scrolling issues on pages

dont create docs for useless purposes 