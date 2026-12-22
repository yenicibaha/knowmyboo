FROM node:22-alpine
RUN apk upgrade --no-cache
WORKDIR /app
COPY server/rooms.js rooms.mjs
USER node
CMD ["node", "--max-old-space-size=120", "rooms.mjs"]
