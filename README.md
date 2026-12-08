# SwapMate

A clean, modern peer-to-peer platform where community members list products they no longer need and swap, lend, or give them away.

## Tech Stack

- **Framework:** Next.js (App Router) + TypeScript
- **Styling:** Tailwind CSS + shadcn/ui-style Radix UI components (`Inter` font, `#FAFAF9` neutral background, `#0D9488` teal accent, optional dark mode)
- **Forms & Validation:** React Hook Form + Zod
- **Notifications:** Sonner toasts
- **Backend:** Supabase (Auth, Postgres with Row Level Security, Storage)
- **Deployment:** Vercel-ready

## Features

- **Landing page (`/`):** Hero search bar, 3-step *How it works* (`List`, `Match`, `Swap`), and 6 featured community items.
- **Auth (`/login`, `/signup`, `/auth/callback`):** Split-layout email/password auth with show-password toggle, password strength meter, forgot-password flow, email verification, and Google OAuth.
- **Protected routes (`src/proxy.ts`):** `/dashboard`, `/items/new`, and `/items/[id]/edit` redirect unauthenticated users to `/login` and send them back after login.
- **Browse (`/browse`):** Search, category filter chips, condition filter, location filter, sorting, skeleton loading states, and empty state.
- **Item details (`/items/[id]`):** Image gallery, condition/location/looking-for details, owner card, swap request modal, save toggle, owner edit/delete controls, and dynamic Open Graph / Twitter metadata.
- **Share anywhere:** Web Share API integration plus Copy Link, WhatsApp, X/Twitter, Facebook, and Email options on every item.
- **Listing creation & editing (`/items/new`, `/items/[id]/edit`):** Up to 5 drag-and-drop photo uploads with previews, category/condition/location, and `Swap` / `Give away` / `Lend` types.
- **Dashboard (`/dashboard`):** My listings, incoming & outgoing swap requests (accept, decline, cancel, mark completed), saved items, and profile settings.

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase project credentials:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (only needed to run the seed script)
   - `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` locally, or your Vercel URL in production)

   > **Note:** If Supabase environment variables are not configured, SwapMate automatically runs in a local preview mode (using an HMAC-signed HTTP-only cookie and a temporary local JSON store pre-loaded with the 12 sample items) so you can explore and test all flows immediately.

3. **Set up the Supabase database & storage:**
   - Open your Supabase project's **SQL Editor**.
   - Paste and run the contents of [`supabase/schema.sql`](supabase/schema.sql).
   - In **Authentication → Providers**, enable Email and Google (optional), and add `http://localhost:3000/auth/callback` (plus your production callback URL) to **Redirect URLs**.

4. **Seed 12 sample items (optional, for Supabase):**
   ```bash
   npm run seed
   ```

5. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Deploying to Vercel

1. Push your repository to GitHub/GitLab/Bitbucket and import it in Vercel.
2. Add the environment variables from `.env.example` in **Project Settings → Environment Variables**.
3. Update `NEXT_PUBLIC_SITE_URL` to your production domain and add `https://your-domain.vercel.app/auth/callback` to Supabase Auth redirect URLs.
4. Deploy!
