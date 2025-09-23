FROM node:18-alpine AS base

# Install dependencies
FROM base AS deps
WORKDIR /usr/src/app
COPY package.json package-lock.json ./
RUN npm install --frozen-lockfile

# Build the app
FROM base AS builder
WORKDIR /usr/src/app
COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY . .
RUN npm run build

# Run the app
FROM base AS runner
WORKDIR /usr/src/app
ENV NODE_ENV production
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/package.json ./package.json
EXPOSE 3000
CMD ["node", "dist/server.js"]