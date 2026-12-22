# Current public deployment — 9 December 2026

The public Leanova website runs as a **static marketing site on Azure Container Apps**. The deployed `Dockerfile` runs `public-server.mjs`; it does not include or run the optional account backend in `server/`. Google / Microsoft sign-in is optional and described below. When it is off, the header hides its sign-in entry and the account page explains this status.

Sales, inventory and store pages describe services and show explicitly illustrative workflows. They are not authenticated customer workspaces. Use the contact page to request a walkthrough or discuss a configured workspace.

Leanova Voice is a separate application at `https://leanova-voiceai.purplebeach-a3c08250.centralindia.azurecontainerapps.io`. Its authentication, provider registrations and callbacks belong to that application. The public marketing site does not sign visitors into Voice or HK products. Do not register marketing-site Google or Microsoft callbacks as a substitute for a product application's actual callback configuration.

## Google / Microsoft sign-in on the Container Apps site (added 22 December 2026)

`signin.mjs` adds optional "Sign in with Google / Microsoft" to `public-server.mjs`. It is off unless the
Container App has `SIGNIN_ENABLED=true`, a `SESSION_SECRET` of 32+ characters and at least one provider.

- **Nothing is stored.** The site scales to zero and keeps no disk, so there is no account database. After
  the provider confirms who the visitor is, their name, email and provider are kept only in an HMAC-signed,
  HttpOnly, Secure, SameSite=Lax cookie for 30 days. "Sign out" clears it. No email/password, no Apple,
  no connecting several providers, nothing to delete. `privacy.html#accounts` says the same.
- **Only on leanovaopexsolutions.com** (`SIGNIN_HOSTS`). The provider apps accept only
  `https://leanovaopexsolutions.com/auth/{google,microsoft}/callback`. Other hosts (service subdomains, the
  `azurecontainerapps.io` address) answer as if sign-in were off, so sign-in works only once the domain
  points at the Container App.
- **Same provider apps as before:** Entra app "Leanova website" (multi-tenant + personal accounts) and the
  Google Cloud project "Leanova Website" OAuth client. Their redirect URIs already include the addresses above.

How the deploy sets it (`.github/workflows/azure-deploy.yml`, `scripts/aca_website_release.py`):

| GitHub (Settings > Secrets and variables > Actions) | Kind | Becomes on the Container App |
|---|---|---|
| `WEBSITE_SIGNIN` = `true` (or `false` to switch off) | variable | `SIGNIN_ENABLED` |
| `WEBSITE_GOOGLE_CLIENT_ID` | variable | `GOOGLE_CLIENT_ID` |
| `WEBSITE_MICROSOFT_CLIENT_ID` | variable | `MICROSOFT_CLIENT_ID` (issuer `/common/v2.0`) |
| `WEBSITE_SESSION_SECRET` | secret | Container App secret `website-session-secret` |
| `WEBSITE_GOOGLE_CLIENT_SECRET` | secret | Container App secret `website-google-client-secret` |
| `WEBSITE_MICROSOFT_CLIENT_SECRET` | secret | Container App secret `website-microsoft-client-secret` |

Secret values only ever go into Container App secrets; the revision receives `secretref:` names. Changing
`SESSION_SECRET` signs everyone out.

The older account server in `server/` (accounts file, email + password, Apple) is retained as source and its
tests still run; only `server/oidc.js` is shipped in the image.

Deployment and daily revision reconciliation are defined in `.github/workflows/azure-deploy.yml` and `.github/workflows/website-revision-cleanup.yml`. These target Azure Container Apps, not Azure Web Apps.

---

## Historical optional account-server instructions

**The instructions below describe the earlier, optional Web App design. They are retained for reference and are not the current deployment procedure. Do not create a Web App or use its former callback URLs for the current Container Apps website.**

# Sign in with Google, Microsoft and Apple: setup

The website has an optional account: **Sign in** in the header, a **My account** page, and the contact
form fills in your name and email when you're signed in. Visitors never need an account.

- **Separate login.** This is the website's own login, with its own Google client, Microsoft app and Apple
  Services ID. It never signs anyone in to ASF, Leanova Voice or HKAIVERSE, and their sign-ins never open it.
- **Never joined by email.** A second provider with the same email is refused. The person signs in with
  the button they used first, then presses **Connect** on **My account**.
- **Stays signed in.** The sign-in lasts 30 days on that device and renews while the person keeps visiting.
- **Each provider is off until its settings exist** (see `.env.example`).
- **No separate page.** "Sign in" in the header opens a small panel on the same page with the Google / Microsoft / Apple buttons.
- **Nothing changes on GitHub Pages.** Sign-in needs the small server in `server/`. On GitHub Pages the
  website looks and works exactly as before, with no Sign in link.

Secrets are typed only into **Azure App Service > Environment variables** or **GitHub > Settings >
Secrets**. Never put them in this repository or in chat.

## 1. Create the Azure Web App (Azure portal)
1. https://portal.azure.com > **Create a resource** > **Web App**.
2. Fill in the form:
   - Subscription: **HKOS Production**.
   - Resource group: new, `leanova-website-rg`.
   - Name: `leanova-website`.
   - Publish: **Code**. Runtime stack: **Node 22 LTS**. Operating system: **Linux**. Region: **Central India**.
   - Pricing plan: **Basic B1**. The Free plan cannot use the leanovaopexsolutions.com address.
3. **Review + create** > **Create**.
4. Open the new Web App > **Settings > Environment variables** > **App settings** > **+ Add** each of these, then **Apply**:

   | Name | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `PUBLIC_URL` | `https://leanova-website.azurewebsites.net` for now; change it to `https://leanovaopexsolutions.com` in step 6 |
   | `SESSION_SECRET` | a long random value. In the portal's Cloud Shell (`>_`, Bash) run `openssl rand -hex 32` and paste the result |
   | `DB_FILE` | `/home/data/accounts.json` |

5. **Settings > Scale out**: keep **1** instance. Accounts are kept in one file.

## 2. Let GitHub deploy it (passwordless, already set up)
GitHub deploys with an Entra app, **Leanova website - GitHub deploy** (client ID
`8b11f065-5430-4ee7-949f-0a87712c0d02`). It has no password or secret. A federated credential trusts only
`repo:hkaiverse-ai/los-website:environment:production`, and its only role is **Website Contributor** on the
`leanova-website` Web App. The repository has the Actions variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and
`AZURE_SUBSCRIPTION_ID`. Every merge to `main` runs the tests, then deploys, then checks `/healthz`.
To deploy by hand: GitHub > **Actions** > **Test and deploy to Azure** > **Run workflow** (on `main`).
SCM basic-auth publishing stays **Off**; no publish profile is needed.

## 3. Microsoft (any Microsoft account; Leanova Opex Solutions directory)
1. https://entra.microsoft.com, signed in with the Leanova account. Check the top-right says **Leanova Opex Solutions**.
2. **Identity > Applications > App registrations** > **+ New registration**:
   - Name: `Leanova website`.
   - Supported account types: **Accounts in any organizational directory and personal Microsoft accounts**.
   - Redirect URI: **Web**, `https://leanova-website.azurewebsites.net/auth/microsoft/callback`.
   - Then **Register**.
3. In the new app, **Authentication** > **Add URI**: `https://leanovaopexsolutions.com/auth/microsoft/callback` > **Save**.
4. **Certificates & secrets** > **+ New client secret** (24 months) > **Add**. Copy the **Value** now; it is shown only once.
5. In the Web App's **Environment variables**, add:
   - `MICROSOFT_ISSUER` = `https://login.microsoftonline.com/common/v2.0`
   - `MICROSOFT_CLIENT_ID` = the app's **Application (client) ID** (on its **Overview** page)
   - `MICROSOFT_CLIENT_SECRET` = the Value you copied in step 4

## 4. Google
1. https://console.cloud.google.com > project picker > **New project** `Leanova website` > **Create**, and select it.
2. **APIs & Services > OAuth consent screen** (Google Auth Platform) > **Get started**:
   - App name: `Leanova Opex Solutions`.
   - Support email: the Leanova address.
   - Audience: **External**.
   - Contact email: the Leanova address. Then **Create**.
3. **Branding** > **Authorized domains**: add `leanovaopexsolutions.com` > **Save**.
4. **Clients** > **+ Create client** > Application type **Web application**, name `Leanova website`.
   - **Authorized redirect URIs**: `https://leanova-website.azurewebsites.net/auth/google/callback` and `https://leanovaopexsolutions.com/auth/google/callback`.
   - Then **Create**.
   - If Google refuses the `azurewebsites.net` link, keep only the leanovaopexsolutions.com one. Google sign-in will then work after step 7.
5. **Audience** > **Publish app**. Otherwise only test users can sign in.
6. In the Web App's **Environment variables**, add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from the client you created.

## 5. Apple (only with an Apple Developer account, about $99/year)
1. https://developer.apple.com/account > **Certificates, Identifiers & Profiles**.
2. **Identifiers** > **+** > **App IDs**, with **Sign in with Apple** ticked.
3. **Identifiers** > **+** > **Services IDs**, for example `com.leanovaopexsolutions.website`.
4. On the Services ID, tick **Sign in with Apple** > **Configure**:
   - Domains: `leanovaopexsolutions.com`.
   - Return URL: `https://leanovaopexsolutions.com/auth/apple/callback`.
5. **Keys** > **+** > tick **Sign in with Apple** > download the `.p8` file (only once).
6. In the Web App's **Environment variables**, add:
   - `APPLE_CLIENT_ID` = the Services ID
   - `APPLE_TEAM_ID` = shown top-right on the developer site
   - `APPLE_KEY_ID` = the key's ID
   - `APPLE_PRIVATE_KEY` = the `.p8` text on one line, with `\n` where the line breaks were

## 6. Keep products separate
Put the other products' client IDs in these Web App settings:
- `GOOGLE_BLOCKED_CLIENT_IDS`, `MICROSOFT_BLOCKED_CLIENT_IDS`, `APPLE_BLOCKED_CLIENT_IDS`
- Use comma-separated values, for example Leanova Voice's Google and Microsoft client IDs.

If one of those IDs is ever put into the website's settings by mistake, the website refuses to start.

## 7. Move leanovaopexsolutions.com to Azure (when you are happy with step 2–4)
1. Web App > **Settings > Custom domains** > **+ Add custom domain**:
   - Domain provider: **All other domain services**. TLS/SSL: **App Service Managed Certificate**.
   - Domain: `leanovaopexsolutions.com`.
2. The page shows an **A** record and a **TXT** record (`asuid`). Add both in GoDaddy:
   - **My Products > DNS** for leanovaopexsolutions.com.
   - Replace the current A records that point to GitHub Pages.
3. Back in Azure, **Validate** > **Add**. Repeat for `www.leanovaopexsolutions.com` with the CNAME it shows.
4. Change `PUBLIC_URL` to `https://leanovaopexsolutions.com` > **Apply**.
5. GitHub > `los-website` > **Settings > Pages**: remove the custom domain, so GitHub stops serving the site.

## Run and test locally
```sh
npm install
npm test          # fake Google / Microsoft / Apple, no real accounts
npm start         # http://localhost:8080 (sign-in off unless a .env file has provider values)
```

## What is set up today (test site)

- **Azure** (Azure subscription 1, resource group `leanova-website-rg`): Web App `leanova-website`
  (https://leanova-website.azurewebsites.net); email via Communication Services `leanova-website-acs` and
  Email Service `leanova-website-email` (Azure-managed sender domain; the Web App's managed identity has
  "Communication and Email Service Owner" on both, so there is no email key).
- **Microsoft**: Entra app "Leanova website" (client ID `2548a947-87c8-400d-8a67-96d3afc50b4b`) in the
  Leanova Opex Solutions tenant.
- **Google**: Google Cloud project **Leanova Website** (organization leanovaopexsolutions.com, project
  number 808540789893), External, In production; OAuth client "Leanova website". Not the Leanova Voice or
  Leanova Workspace Gmail projects: each product keeps its own client.
- **Apple**: not set up yet (needs the Apple Developer account).
- Secrets (`SESSION_SECRET`, `MICROSOFT_CLIENT_SECRET`, `GOOGLE_CLIENT_SECRET`) live only in the Web App's
  environment variables.
