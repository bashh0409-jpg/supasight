This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Supabase authentication

1. Copy `.env.example` to `.env.local` and add your Supabase project URL and publishable key.
2. In Supabase, enable Google and GitHub under **Authentication → Providers** if you want to use those buttons.
3. Add `http://localhost:3000/auth/callback` and your deployed `/auth/callback` URL to the Supabase project's allowed redirect URLs.
4. Set `NEXT_PUBLIC_SITE_URL` to your deployed origin in production.

Email sign-in uses a passwordless link. Successful OAuth and email sign-ins return to `/projects`; unauthenticated visits to `/c` or `/projects` are redirected to sign-in.

## Project storage

Run [`supabase/projects.sql`](./supabase/projects.sql) once in the Supabase SQL Editor to create the projects table. Apply each file in [`supabase/migrations/`](./supabase/migrations/) in timestamp order. Run [`20261212135400_project_sharing.sql`](./supabase/migrations/20261212135400_project_sharing.sql) to add project sharing. Owners can keep projects private, allow all signed-in users to view them, or allow specific signed-in accounts by email. Email sharing does not send invitations; recipients must sign in with an allowed address.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
