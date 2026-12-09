FROM node:22-alpine
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --chown=node:node public-server.mjs ./
COPY --chown=node:node *.html *.js *.css robots.txt sitemap.xml ./
COPY --chown=node:node assets ./assets
COPY --chown=node:node img ./img
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:8080/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "public-server.mjs"]
