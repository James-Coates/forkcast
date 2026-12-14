# Forkcast

A private meal planner for one household. Two parents share a week of dinners and a lunch or two, swipe through recipes, and get one shopping list. A butler (an HTTP client with a token) can do everything the phones can do.

## Local setup

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first screen asks for a name. **Start our kitchen** creates the household. The other parent joins later with the invite code from Settings.

`npm test` runs the list, deck, auth, and seed tests. `npm run typecheck` is `tsc --noEmit`.

### Local file store

If `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are not all set, and the app is not running on Vercel, Forkcast keeps data in `.data/store.json` and signs you in with a cookie. The same services run the UI and the API. Realtime needs Supabase; locally the list refreshes about every 2.5 seconds. Vercel without those three variables refuses to boot, so a deploy cannot silently use the file store.

## Seed recipes

`data/recipes.json` is the starter collection (17 recipes: 11 favourites, 6 new ideas, dinners and lunches). `data/recipes.md` is the same collection in reading order. The JSON is the file the app loads. Quantities in a batch recipe are already the full batch, so importing sets the scale to ×1 and the shopping list does not double them.

**In the app:** Recipes → **Load starter recipes**. Doing it again updates a recipe when the title matches, and does not add a second copy. **Drop a JSON file** imports another file in the same shape (a bare array, or `{ "recipes": [ ... ] }`).

**From the shell**, once a kitchen exists:

```bash
# App running, token from Settings → Butler
FORKCAST_TOKEN=fc_... npm run seed

# App stopped, local file store. Uses the only kitchen, or SEED_INVITE_CODE / SEED_HOUSEHOLD_ID
npm run seed

# Supabase, app stopped. Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env
npm run seed
```

`FORKCAST_URL` defaults to `http://localhost:3000`. Stop `npm run dev` before a local-file seed, or the running server can overwrite `.data/store.json` on its next save.

The same import is `POST /api/v1/recipes/import` with the JSON body, or `{ "starter": true }` to load `data/recipes.json`. A signed-in parent or a butler token can call it.

Tinned goods counted as `piece` (the tuna is `4 piece tinned tuna`) are stored as tins, so they merge with a one-off like `2 tins tuna`. Plain `piece` counts (onions, carrots) share a line with a unitless one-off.

## Environment

Copy `.env.example` to `.env`. Every variable:

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | On Vercel, and for hosted auth | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | With the URL | Browser and cookie client |
| `SUPABASE_SERVICE_ROLE_KEY` | With the URL | Server writes. Never expose this to the browser |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public origin, no trailing slash. Local: `http://localhost:3000` |
| `LLM_API_KEY` | No | Suggestions and drafted recipes. Empty uses the built-in ideas |
| `LLM_BASE_URL` | No | OpenAI-compatible base. Default `https://api.openai.com/v1`. xAI: `https://api.x.ai/v1` |
| `LLM_MODEL` | No | Default `gpt-4o-mini`. xAI example: `grok-4-fast` |
| `IMAGE_API_KEY` | No | Meal photos. Empty uses `LLM_API_KEY`. With neither, meals show a warm plate with the dish name |
| `IMAGE_BASE_URL` | No | OpenAI-compatible images base. Empty uses `LLM_BASE_URL`. xAI: `https://api.x.ai/v1` |
| `IMAGE_MODEL` | No | `grok-2-image` on xAI, `gpt-image-1` on OpenAI, unless you set this. A chat `LLM_MODEL` is not sent to the image endpoint |
| `LOCAL_SESSION_SECRET` | No | Signs the local cookie. Ignored when Supabase is configured |
| `FORKCAST_TOKEN` | Only for `npm run seed` over HTTP | A household API token |
| `FORKCAST_URL` | No | Where `npm run seed` posts. Default `http://localhost:3000` |
| `SEED_HOUSEHOLD_ID` / `SEED_INVITE_CODE` | No | Which kitchen to fill when there is more than one |

## Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Project Settings → API: copy the project URL, the `anon` key, and the `service_role` key into `.env`.
3. Authentication → URL configuration:
   - Site URL: `http://localhost:3000` (and your Vercel URL once you have it)
   - Redirect URLs: `http://localhost:3000/auth/callback` and `https://YOUR-APP.vercel.app/auth/callback`
4. SQL editor, in order: paste and run `supabase/migrations/0001_init.sql`, then `supabase/migrations/0002_meal_type.sql`, then `supabase/migrations/0003_recipe_images.sql`.
   `0002` and `0003` only add what is missing. `0003` adds `recipes.image_url` and, if it is not already there, a public Storage bucket named `recipe-images`. Anyone can read objects in that bucket. Writes go through the service role.
5. Authentication → Providers: Email, magic link. Disable confirmations you do not want; the app uses the magic link only.
6. `npm run dev`, open the app, and send yourself a link. The first person names the kitchen. Settings shows the invite code for the other parent.
7. Recipes → **Load starter recipes**, or `npm run seed` with the service role key in `.env`.

Row level security lets a signed-in parent read their household. Writes go through the service role on the server. Realtime is enabled for `list_items` and `list_inputs`.

## Vercel

Set the three Supabase variables and `NEXT_PUBLIC_SITE_URL` to the deployment origin. Add the same LLM variables if you want live suggestions, and `IMAGE_API_KEY` / `IMAGE_BASE_URL` / `IMAGE_MODEL` if you want generated meal photos. The auth redirect URL must include `https://YOUR-APP.vercel.app/auth/callback`.

Functions are pinned to Frankfurt (`fra1` in `vercel.json`, and `preferredRegion` on the app and API routes) so they sit next to the eu-central-1 database. Middleware checks the session with `getClaims` (local JWT verification when the project uses asymmetric signing keys) instead of a network `getUser` on every tap.

## Install the app

Forkcast is a standalone PWA. Chrome and Edge get an install card on the home screen, and Settings always has **Install app**. iPhone shows “Tap Share, then Add to Home Screen”. Dismissing the card hides it for two weeks. The service worker caches the shell and static files, and shows `offline.html` when the network is gone. It does not cache `/api`, `/auth`, or anything on another host, so the shopping list is never a stale copy. A new deploy activates the next service worker and offers a refresh.

## Meal photos

Photos live in the public Storage bucket `recipe-images`. They are not committed to the repo.

Upload the 17 starter photos to `recipe-images/starter/<id>.webp`, using the `id` in `data/recipes.json`. Loading starter recipes writes

`https://YOUR_PROJECT.supabase.co/storage/v1/object/public/recipe-images/starter/<id>.webp`

onto each matching recipe, including rows that already exist. Run **Load starter recipes** again after the upload.

New recipes, imported recipes without a picture, and ideas saved from the deck ask the image API in the background and store the file at `recipe-images/<household-id>/<recipe-id>.webp`. `POST /api/v1/recipes/{id}/image` regenerates one, or send `{ "imageUrl": "https://…" }` to attach a picture the butler already has. Create accepts the same `imageUrl`. With no image key, or in local file-store mode, the card is a warm gradient with the dish name.

## Butler token

Settings → Butler → create a token. The secret (`fc_…`) is shown once. Only a signed-in parent can create or revoke tokens; a request that uses a token gets 403 on those two routes. Actions taken with the token are labelled with the token’s name (Butler, unless you rename it).

Send `Authorization: Bearer fc_…` to `/api/v1/...`.

## API

`GET /api/openapi.json` serves `openapi/openapi.yaml`. Health is open. Everything else needs a parent session cookie or a bearer token.

Recipes carry `mealType` of `dinner` or `lunch`. A week holds both. Import:

```bash
curl -X POST http://localhost:3000/api/v1/recipes/import \
  -H "Authorization: Bearer $FORKCAST_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"starter":true}'
```

Or post the contents of `data/recipes.json` as the body.
