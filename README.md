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

## Billing

Apply [`20261229110000_billing.sql`](./supabase/migrations/20261229110000_billing.sql) after the other migrations. New accounts start on Free: 3 projects, 2 GB storage, Qwen only, and 40 tokens each month. Pro is $19/month or $190/year. Studio is $49/month or $490/year. Paid plans can buy credit top-ups.

Create matching Polar sandbox products, then set `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_ENVIRONMENT=sandbox`, the `POLAR_PRODUCT_*` IDs, and `SUPABASE_SERVICE_ROLE_KEY` from `.env.example`. Point the Polar webhook at `/api/billing/webhook`. Checkout starts at `/api/billing/checkout?product=pro-monthly` and returns to `/success`. The customer portal is `/api/billing/portal`. Plan limits are enforced in the app even before Polar is configured.

### Google Fonts catalog

The authenticated `/api/fonts` endpoint provides the full Google Fonts family catalog for canvas text typography and accepts an optional `q` search parameter. To enable it, enable the Google Fonts Developer API in Google Cloud, create an API key restricted to that API, and set `GOOGLE_FONTS_API_KEY` in `.env.local` and your deployment environment. Keep this key server-only; font file URLs are not returned by the endpoint.

### Canvas AI agent

The Agent tab supports selecting one model per prompt: OpenAI GPT-6 Luna or GPT-6.2 Sol; Anthropic Claude Haiku 5.5, Sonnet 5.6, or Opus 5.6; Google Gemini 4 Hydrogen or Neon; Qwen4-35B-A3B or Qwen4 Max; or Grok 4.7. Set the corresponding server-only key (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, or `OPENROUTER_API_KEY`) in `.env.local` and your deployment environment. You only need keys for the providers you want to use. OpenAI, Anthropic, and Google requests go directly to their providers; only Qwen and Grok requests use OpenRouter (`qwen/qwen4-35b-a3b`, `qwen/qwen4-max`, and `x-ai/grok-4.7`).

The agent receives the prompt, recent session messages, the selected canvas item/frame context, a JPEG snapshot of the full canvas, and attached image or text files. Selecting a canvas image also attaches that image in the prompt area. Ask it to arrange the entire canvas to give it canvas-wide edit context; top-level frames move with their contents as groups. Whole-canvas changes are proposed for approval just like selected-item changes. It does not receive a live video stream. Assistant replies render Markdown paragraphs, lists, headings, and code blocks. You can copy messages, edit and resend your prompts, or retry a prompt or response using its original request context and attachments. Canvas edits are returned as proposals and are applied only after you choose **Keep**. Accepted changes are undoable and include a **Restore checkpoint** action that returns the entire canvas to its state before that AI change; confirmation warns that later edits will be discarded. Restoring a checkpoint is itself undoable.

Background removal is available for a selected image using fal.ai's [`fal-ai/birefnet/v2`](https://fal.ai/models/fal-ai/birefnet/v2) endpoint. Set the server-only `FAL_KEY` in `.env.local` and your deployment environment, then apply [`20261226095000_canvas_image_action_rate_limit.sql`](./supabase/migrations/20261226095000_canvas_image_action_rate_limit.sql). The action is limited to five requests per signed-in user every ten minutes; it never replaces the source image, and its result is reviewed and stored through the existing canvas media flow.

## Project storage

Run [`supabase/projects.sql`](./supabase/projects.sql) in the Supabase SQL Editor to create or update the projects table schema; it is safe to rerun. Apply each file in [`supabase/migrations/`](./supabase/migrations/) in timestamp order. Run [`20261212135400_project_sharing.sql`](./supabase/migrations/20261212135400_project_sharing.sql) to add project sharing. Owners can keep projects private, allow all signed-in users to view them, or allow specific signed-in accounts by email. Email sharing does not send invitations; recipients must sign in with an allowed address.

[`20261213112500_project_canvas_state.sql`](./supabase/migrations/20261213112500_project_canvas_state.sql) saves project shapes, text, link cards, pan and zoom, and grid settings. Canvas image files and their positions are stored separately. Use the Text tool or press `T`, then click the canvas to add text. Double-click text to edit it. Select a text layer and open **Styles** to change its font, weight, color, size, spacing, alignment, and decoration. While editing text, highlight part of it to apply character styles such as font, weight, color, and size to only that selection.

[`20261213114000_canvas_image_details.sql`](./supabase/migrations/20261213114000_canvas_image_details.sql) adds image file-size metadata for the canvas details dialog and backfills existing images from Storage metadata when available.

[`20261213125000_canvas_image_sources.sql`](./supabase/migrations/20261213125000_canvas_image_sources.sql) enables adding direct HTTPS image URLs to a project canvas and saves each original source URL.

[`20261213133400_canvas_image_downloads.sql`](./supabase/migrations/20261213133400_canvas_image_downloads.sql) allows URL-imported images to be stored in the project image bucket while retaining their original source URL. The authenticated server download route supports direct public HTTPS image URLs without requiring browser CORS; website pages, private hosts, and images over 10 MB are not supported.

[`20261213160000_canvas_video_media.sql`](./supabase/migrations/20261213160000_canvas_video_media.sql) allows short MP4/WebM videos on the canvas (up to 50 MB).

New canvas uploads use a private Cloudflare R2 bucket. Apply [`20261214014500_canvas_media_r2.sql`](./supabase/migrations/20261214014500_canvas_media_r2.sql), create an R2 S3 API token with read/write access to the bucket, and set the four required `CLOUDFLARE_R2_*` values from `.env.example`. For a jurisdiction-specific bucket, also set `CLOUDFLARE_R2_ENDPOINT` to its S3 endpoint (for example, `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com` for EU). Existing Supabase Storage files remain readable; only new uploads go to R2.

Configure the R2 bucket's CORS policy to allow `PUT`, `GET`, and `HEAD` from `http://localhost:3000` and the deployed app origin, with `Content-Type`, `Content-Length`, and `Range` allowed request headers (or `*`). Keep the bucket private and the R2 credentials server-side. The application issues short-lived signed URLs after checking the signed-in user's access to the project.

[`20261214062500_canvas_item_layer_order.sql`](./supabase/migrations/20261214062500_canvas_item_layer_order.sql) persists canvas item stacking order for the Shift+F and Shift+B shortcuts.

Apply [`20261214073000_canvas_save_reliability.sql`](./supabase/migrations/20261214073000_canvas_save_reliability.sql) after the canvas-state and item-layer-order migrations. It adds conflict-aware canvas saves, transactional undo/redo image changes, and the database check used for orphaned R2 media cleanup.

Keep [`20261214120000_canvas_item_styles.sql`](./supabase/migrations/20261214120000_canvas_item_styles.sql) in the migration history, then apply [`20261214143800_remove_canvas_item_styles.sql`](./supabase/migrations/20261214143800_remove_canvas_item_styles.sql) to remove its unused style column and restore the image undo/redo function.

Apply [`20261216150000_canvas_layer_names.sql`](./supabase/migrations/20261216150000_canvas_layer_names.sql) after the canvas save reliability migration to persist renamed canvas folders and layers with their project.

Apply [`20261217183000_canvas_image_layout.sql`](./supabase/migrations/20261217183000_canvas_image_layout.sql) to persist canvas image dimensions and aspect-ratio lock settings.

Apply [`20261226030000_canvas_agent_conversations.sql`](./supabase/migrations/20261226030000_canvas_agent_conversations.sql) to save each signed-in user's Agent conversation separately for each project (and for an unsaved local canvas).

### Media imports

Paste a supported page URL onto the canvas (or use **Import media**) to pull the largest available files:

- **URL import:** Pinterest (pins, carousels, video), Instagram (carousels, reels), Behance (whole project), X (photos, video), LinkedIn, Threads, Facebook, Reddit, Giphy, DeviantArt, Flickr, Tumblr, Awwwards, Pexels
- **Drag the picture itself:** Dribbble, Unsplash, ArtStation, Are.na (these sites refuse app imports)

Instagram, X, Facebook, Reddit, Tumblr, Threads, and Pinterest video need a [Cobalt](https://github.com/imputnet/cobalt) instance. Set `COBALT_API_URL` in `.env.local` to a local instance (for example, `http://127.0.0.1:9000/`) or the hosted Render instance. `COBALT_API_KEY` is only needed if that instance requires an API key.

The GitHub Actions workflow in `.github/workflows/render-keepalive.yml` pings the hosted Cobalt instance every 10 minutes to reduce Render spin-downs. Set the repository Actions variable `COBALT_API_URL` to the service base URL to enable it. GitHub scheduled workflows are best-effort and may occasionally run late.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
