# Website enquiries by email

When switched on, the contact form sends each enquiry to `info@leanovaopexsolutions.com` through Azure
Communication Services Email. Replying to that email answers the visitor. While it is off, the form offers
an email draft instead. The inbox is fixed in `enquiry-email-sink.mjs`; it is not a setting.

## Switch it on

GitHub > Settings > Secrets and variables > Actions:

| Name | Kind | Value |
|---|---|---|
| `WEBSITE_EMAIL_CONNECTION` | secret | Connection string of the Communication Services resource |
| `WEBSITE_EMAIL_SENDER` | variable | Verified sender address of its email domain, for example `donotreply@...` |
| `WEBSITE_ENQUIRY_EMAIL` | variable | `true` (or `false` to switch off) |

The next deployment of each website app (`azure-deploy.yml` for sales, inventory and store;
`central-deploy.yml` for the main website) stores the secret in that Container App and switches the form on.
A web address still served by GitHub Pages cannot run the form, whatever these settings say: its domain must
point to a Container App first. Then send one real
enquiry from the contact page and check that it arrives, including in spam.

Each enquiry has one destination. Switching email on therefore also sets `DIRECT_DYNAMICS_ENABLED=false` on the
app, because the server ignores email while Dynamics is enabled. Setting `WEBSITE_ENQUIRY_EMAIL` to `false` later
does not switch Dynamics back on; do that separately once its connection works.

## Limits

- Repeat protection for the same request is kept in memory, so a restart between two tries could send it twice.
- An accepted email can still bounce later. Azure Monitor shows final delivery.
