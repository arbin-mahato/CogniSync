
# We are using multistage build to reduce the overall image size
# Stage 1: Build
FROM mirror.gcr.io/library/node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json bun.lock* ./
RUN npm ci

# Copy full project
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build Next.js app
RUN npm run build

# Stage 2: Runner (production)
FROM mirror.gcr.io/library/node:20-alpine AS runner

WORKDIR /app

# Copy package files and node_modules
COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules

# Copy built Next.js app and public folder
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

# Copy Prisma client
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

# Copy scripts, source code, and Prisma schema for CLI tasks
COPY --from=builder /app/src ./src
COPY --from=builder /app/prisma ./prisma

# Copy prompts folder (needed for LLM system prompts)
COPY --from=builder /app/prompts ./prompts

# Start the app in production
CMD ["npm", "start"]
