FROM node:22-alpine@sha256:ffa7e4953a77541cb9a9fc153ef4a55087b4d2c6af82fe8395b95beff5465f91 AS dependencies
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:22-alpine@sha256:ffa7e4953a77541cb9a9fc153ef4a55087b4d2c6af82fe8395b95beff5465f91 AS reviewed-assets
WORKDIR /build
COPY public-manifest.json ./
COPY scripts/verify-public.mjs scripts/build-public.mjs ./scripts/
COPY *.html *.js *.css robots.txt sitemap.xml ./
COPY assets ./assets
COPY img ./img
RUN node scripts/build-public.mjs && node scripts/verify-public.mjs

FROM node:22-alpine@sha256:ffa7e4953a77541cb9a9fc153ef4a55087b4d2c6af82fe8395b95beff5465f91 AS runtime
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --from=dependencies --chown=node:node /build/node_modules ./node_modules
COPY --from=reviewed-assets --chown=node:node /build/.public-runtime ./.public-runtime
COPY --chown=node:node public-manifest.json package.json ./
COPY --chown=node:node scripts/verify-public.mjs ./scripts/verify-public.mjs
COPY --chown=node:node start.mjs public-server.mjs direct-service.mjs federated-identity.mjs lead-draft-sink.mjs enquiry-email-sink.mjs signin.mjs ./
COPY --chown=node:node server/oidc.js ./server/oidc.js
COPY --chown=node:node vendor/connector.mjs vendor/transport.mjs vendor/schema-v2.mjs ./vendor/
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "start.mjs"]
