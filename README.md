# Aurelia — Intentional Calendar & Productivity SaaS

Luxury-minimalist calendar, daily focus planner, rollover tracker, and Not-To-Do boundary workspace powered by **Next.js 16 (TypeScript)**, **Tailwind CSS v4**, **Framer Motion**, and **Supabase** (PostgreSQL + RLS + Google OAuth + Realtime).

## Environment Setup

1. `.env.local` is pre-configured with your Supabase project URL and publishable key (`jguettksbtovsdhkdtol`).
2. Designate your permanent `SUPER_ADMIN` Gmail address:
   - Set `SUPER_ADMIN_EMAIL=your-gmail@gmail.com` in `.env.local`.
   - Update `private.admin_config` in your Supabase SQL Editor:
     ```sql
     update private.admin_config
     set super_admin_email = 'your-gmail@gmail.com'
     where id = 1;
     ```
3. *(Optional)* Add `SUPABASE_SECRET_KEY=sb_secret_...` in `.env.local` (from Supabase Dashboard -> Settings -> API Keys) to also enable immediate Auth session revocation and `auth.admin` user ban sync.
4. *(Google OAuth)* Enable **Google** in Supabase Dashboard -> Authentication -> Providers, and add `https://localhost:3000/auth/callback` (and `http://localhost:3000/auth/callback` if using HTTP, plus your production domain callback) to Authentication -> URL Configuration -> Redirect URLs.

## Running Locally

```bash
npm run dev
```

Open `https://localhost:3000`.
