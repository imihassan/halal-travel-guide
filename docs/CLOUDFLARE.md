# Publishing on Cloudflare Pages

Every push to `main` builds the website and publishes it to GitHub Pages and, once these
settings exist, to Cloudflare Pages at `https://halal-travel-guide.pages.dev`.

## One-time setup

1. Sign up or log in at https://dash.cloudflare.com (the free plan is enough).
2. **Account ID:** in the dashboard, open **Workers & Pages**. The Account ID is shown on the
   right side of the page (or in the address bar after `dash.cloudflare.com/`). Copy it.
3. **API token:** open https://dash.cloudflare.com/profile/api-tokens → **Create Token** →
   **Create Custom Token** → **Get started**.
   - Token name: `GitHub deploy`
   - Permissions: **Account** · **Cloudflare Pages** · **Edit**
   - Account resources: Include · your account
   - **Continue to summary** → **Create Token**, then copy the token (it is shown only once).
4. In GitHub open https://github.com/imihassan/halal-travel-guide/settings/secrets/actions and click
   **New repository secret** twice:
   - Name `CLOUDFLARE_API_TOKEN`, value: the token
   - Name `CLOUDFLARE_ACCOUNT_ID`, value: the account ID
5. Run the deploy again: https://github.com/imihassan/halal-travel-guide/actions/workflows/deploy-web.yml →
   **Run workflow**.

## Your own domain (optional)

In Cloudflare: **Workers & Pages → halal-travel-guide → Custom domains → Set up a custom domain**.
If you use Supabase accounts, add the new address to Supabase **Authentication → URL Configuration → Redirect URLs**.
