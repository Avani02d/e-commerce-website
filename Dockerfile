FROM node:22-alpine AS build
WORKDIR /app

ARG VITE_API_URL=
ARG VITE_ENABLE_PAYMENTS=false
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_ENABLE_PAYMENTS=$VITE_ENABLE_PAYMENTS

COPY client/package*.json ./client/
RUN npm ci --prefix client
COPY client ./client
RUN npm run build --prefix client

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=5000

COPY server/package*.json ./server/
RUN npm ci --omit=dev --prefix server
COPY server ./server
COPY --from=build /app/client/dist ./client/dist

USER node
EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/server.js"]
