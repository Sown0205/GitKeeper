# Frontend Dockerfile for GitKeeper
# Multi-stage build: Build stage using Node, serve using lightweight nginx

# Stage 1: Build stage
FROM node:20-alpine AS builder

WORKDIR /app/frontend

# Accept build arguments for environment variables
ARG REACT_APP_BACKEND_URL=

# Copy package files
COPY package.json yarn.lock ./

# Install dependencies
RUN yarn install --frozen-lockfile

# Copy source code
COPY . .

# Build the application with environment variables
RUN REACT_APP_BACKEND_URL=${REACT_APP_BACKEND_URL} yarn build

# Stage 2: Production stage
FROM nginx:alpine

# Copy nginx configuration to nginx
COPY nginx.conf /etc/nginx/nginx.conf

# Remove default nginx configuration
# For some reason, we cannot override default nginx config directly, it still use the default one
# So the best solution is to just remove it and use our custom nginx.conf config
RUN rm /etc/nginx/conf.d/default.conf

# Copy built application from builder stage
COPY --from=builder /app/frontend/build /usr/share/nginx/html

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD wget --quiet --tries=1 --spider http://localhost:3000/ || exit 1

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
