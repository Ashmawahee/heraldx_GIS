# Build stage
FROM node:20-alpine AS build
WORKDIR /app

COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci

COPY frontend ./frontend
RUN cd frontend && npm run build

COPY backend/package.json backend/package-lock.json* ./backend/
RUN cd backend && npm install --omit=dev

COPY backend ./backend

# Runtime stage
FROM node:20-alpine
WORKDIR /app

COPY --from=build /app/backend ./backend
COPY --from=build /app/frontend/dist ./frontend/dist

ENV PORT=8080
ENV STATIC_DIR=/app/frontend/dist
ENV NODE_ENV=production

EXPOSE 8080
CMD ["node", "backend/src/index.js"]
