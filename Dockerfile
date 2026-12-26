FROM node:24-alpine AS build
WORKDIR /game
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src src
COPY public public
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
WORKDIR /game
ENV NODE_ENV=production PORT=3000
COPY --from=build /game/node_modules node_modules
COPY --from=build /game/dist dist
COPY server.js package.json ./
COPY src/world.js src/profile.js src/
USER node
EXPOSE 3000
CMD ["node","server.js"]
