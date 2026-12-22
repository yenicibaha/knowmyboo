FROM node:22-alpine
WORKDIR /app
COPY server/rooms.js rooms.mjs
USER node
CMD ["node", "--max-old-space-size=120", "rooms.mjs"]
