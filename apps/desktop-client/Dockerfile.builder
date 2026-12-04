# Stage 1: install deps + build
FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN npm install -g pnpm@9.15.0
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile

# Stage 2: build
FROM deps AS build
COPY . .
RUN pnpm exec electron-vite build
# keytar is a native module — rebuild for Electron
RUN pnpm exec electron-builder install-app-deps || true
RUN pnpm exec electron-builder --linux AppImage --x64 -c.directories.output=release || true

FROM scratch AS export
COPY --from=build /app/release /release
