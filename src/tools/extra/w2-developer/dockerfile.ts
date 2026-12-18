/**
 * A local Dockerfile generator.
 *
 * Each runtime produces a small multi-stage build: a builder stage that
 * compiles the project, and a slim runtime stage that only carries the
 * artefacts. A matching `.dockerignore` comes with it.
 */

export type DockerRuntime = 'node' | 'python' | 'go' | 'static'

export interface DockerfileOptions {
  runtime: DockerRuntime
  /** Version tag for the base images. */
  version: string
  /** Port the container listens on. */
  port: number
  /** The command that starts the app inside the container. */
  startCommand: string
  /** The command that builds the app inside the container. */
  buildCommand: string
  /** Node only: which package manager to use. */
  packageManager: 'npm' | 'pnpm' | 'yarn'
  /** Static only: where the built site lands. */
  outputDir: string
}

export interface DockerfileResult {
  dockerfile: string
  dockerignore: string
  /** Short descriptions of what each stage does. */
  stages: { name: string; purpose: string }[]
}

export const DOCKER_RUNTIMES: {
  id: DockerRuntime
  label: string
  defaultVersion: string
  defaultBuild: string
  defaultStart: string
  defaultPort: number
  blurb: string
}[] = [
  {
    id: 'node',
    label: 'Node.js',
    defaultVersion: '22-alpine',
    defaultBuild: 'npm run build',
    defaultStart: 'node dist/server.js',
    defaultPort: 3000,
    blurb: 'Builds a Node app in one stage and runs it on a slim Node image.',
  },
  {
    id: 'python',
    label: 'Python',
    defaultVersion: '3.12-slim',
    defaultBuild: 'pip install --no-cache-dir -r requirements.txt',
    defaultStart: 'gunicorn --bind 0.0.0.0:8000 app:app',
    defaultPort: 8000,
    blurb: 'Installs dependencies into a virtualenv, then copies only the venv into the runtime image.',
  },
  {
    id: 'go',
    label: 'Go',
    defaultVersion: '1.23-alpine',
    defaultBuild: 'go build -o /out/app ./cmd/...',
    defaultStart: '/app/app',
    defaultPort: 8080,
    blurb: 'Compiles a static binary and ships it in a tiny final image.',
  },
  {
    id: 'static',
    label: 'Static site',
    defaultVersion: 'alpine',
    defaultBuild: 'npm run build',
    defaultStart: 'nginx -g "daemon off;"',
    defaultPort: 80,
    blurb: 'Builds a static site and serves it with nginx.',
  },
]

const BASE_DOCKERIGNORE = [
  '# Version control',
  '.git',
  '.gitignore',
  '.gitattributes',
  '',
  '# Local environment and secrets',
  '.env',
  '.env.*',
  '*.pem',
  '*.key',
  '',
  '# Editor and OS noise',
  '.vscode/',
  '.idea/',
  '.DS_Store',
  'Thumbs.db',
  '',
  '# Logs and caches',
  '*.log',
  'npm-debug.log*',
  '__pycache__/',
  '.pytest_cache/',
  '',
  '# Docs and local tooling',
  'README.md',
  'LICENSE',
  'docs/',
  'tests/',
  '*.md',
]

/** Build a Dockerfile and a matching `.dockerignore`. */
export function buildDockerfile(options: DockerfileOptions): DockerfileResult {
  const { runtime, version, port, startCommand, buildCommand, packageManager, outputDir } = options

  switch (runtime) {
    case 'node': {
      const install =
        packageManager === 'pnpm'
          ? 'corepack enable && pnpm install --frozen-lockfile'
          : packageManager === 'yarn'
            ? 'corepack enable && yarn install --frozen-lockfile'
            : 'npm ci'

      return {
        dockerfile: [
          '# syntax=docker/dockerfile:1',
          '',
          '# ---- Stage 1: install dependencies ----',
          `FROM node:${version} AS deps`,
          'WORKDIR /app',
          'COPY package.json package-lock.json* pnpm-lock.yaml* yarn.lock* ./',
          `RUN ${install}`,
          '',
          '# ---- Stage 2: build the application ----',
          `FROM node:${version} AS build`,
          'WORKDIR /app',
          'COPY --from=deps /app/node_modules ./node_modules',
          'COPY . .',
          `RUN ${buildCommand}`,
          '',
          '# ---- Stage 3: production runtime ----',
          `FROM node:${version} AS runtime`,
          'ENV NODE_ENV=production',
          'WORKDIR /app',
          'COPY --from=deps /app/node_modules ./node_modules',
          'COPY --from=build /app/dist ./dist',
          'COPY --from=build /app/package.json ./package.json',
          'USER node',
          `EXPOSE ${port}`,
          `CMD ["${startCommand.split(' ').join('", "')}"]`,
          '',
        ].join('\n'),
        dockerignore: [
          ...BASE_DOCKERIGNORE,
          '',
          '# Node specifics',
          'node_modules/',
          'npm-debug.log',
          '.npm/',
          '',
        ].join('\n'),
        stages: [
          { name: 'deps', purpose: 'Installs dependencies from the lockfile only.' },
          { name: 'build', purpose: 'Compiles the application with the full source tree.' },
          { name: 'runtime', purpose: 'Runs the compiled output as a non-root user.' },
        ],
      }
    }

    case 'python': {
      return {
        dockerfile: [
          '# syntax=docker/dockerfile:1',
          '',
          '# ---- Stage 1: build a self-contained virtualenv ----',
          `FROM python:${version} AS builder`,
          'ENV PYTHONDONTWRITEBYTECODE=1',
          'ENV VIRTUAL_ENV=/opt/venv',
          'RUN python -m venv $VIRTUAL_ENV',
          'ENV PATH="$VIRTUAL_ENV/bin:$PATH"',
          'WORKDIR /app',
          'COPY requirements.txt .',
          `RUN pip install --upgrade pip && pip install -r requirements.txt`,
          '',
          '# ---- Stage 2: runtime ----',
          `FROM python:${version} AS runtime`,
          'ENV PYTHONDONTWRITEBYTECODE=1',
          'ENV PYTHONUNBUFFERED=1',
          'COPY --from=builder /opt/venv /opt/venv',
          'ENV PATH="/opt/venv/bin:$PATH"',
          'WORKDIR /app',
          'COPY . .',
          `EXPOSE ${port}`,
          `CMD ["${startCommand.split(' ').join('", "')}"]`,
          '',
        ].join('\n'),
        dockerignore: [
          ...BASE_DOCKERIGNORE,
          '',
          '# Python specifics',
          '__pycache__/',
          '*.py[cod]',
          '.venv/',
          'venv/',
          '*.egg-info/',
          '',
        ].join('\n'),
        stages: [
          { name: 'builder', purpose: 'Installs Python packages into a virtualenv.' },
          { name: 'runtime', purpose: 'Copies the virtualenv and the app, then runs it.' },
        ],
      }
    }

    case 'go': {
      return {
        dockerfile: [
          '# syntax=docker/dockerfile:1',
          '',
          '# ---- Stage 1: compile the binary ----',
          `FROM golang:${version} AS builder`,
          'WORKDIR /src',
          'COPY go.mod go.sum* ./',
          'RUN go mod download',
          'COPY . .',
          'RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/app ./...',
          '',
          '# ---- Stage 2: runtime ----',
          'FROM alpine:latest AS runtime',
          'RUN apk add --no-cache ca-certificates tzdata && adduser -D -u 10001 appuser',
          'WORKDIR /app',
          'COPY --from=builder /out/app /app/app',
          'USER appuser',
          `EXPOSE ${port}`,
          `CMD ["/app/app"]`,
          '',
        ].join('\n'),
        dockerignore: [
          ...BASE_DOCKERIGNORE,
          '',
          '# Go specifics',
          '*.exe',
          '*.test',
          '*.out',
          '',
        ].join('\n'),
        stages: [
          { name: 'builder', purpose: 'Downloads modules and compiles a static binary.' },
          { name: 'runtime', purpose: 'Runs the binary as an unprivileged user on Alpine.' },
        ],
      }
    }

    case 'static':
    default: {
      return {
        dockerfile: [
          '# syntax=docker/dockerfile:1',
          '',
          '# ---- Stage 1: build the static site ----',
          `FROM node:${version} AS builder`,
          'WORKDIR /app',
          'COPY package.json package-lock.json* ./',
          'RUN npm ci',
          'COPY . .',
          `RUN ${buildCommand}`,
          '',
          '# ---- Stage 2: serve with nginx ----',
          'FROM nginx:alpine AS runtime',
          `COPY --from=builder /app/${outputDir} /usr/share/nginx/html`,
          'COPY nginx.conf /etc/nginx/conf.d/default.conf',
          `EXPOSE ${port}`,
          'CMD ["nginx", "-g", "daemon off;"]',
          '',
        ].join('\n'),
        dockerignore: [
          ...BASE_DOCKERIGNORE,
          '',
          '# Static site specifics',
          'dist/',
          'build/',
          '.next/',
          '.cache/',
          '',
        ].join('\n'),
        stages: [
          { name: 'builder', purpose: 'Installs dependencies and builds the site.' },
          { name: 'runtime', purpose: 'Serves the built files with nginx.' },
        ],
      }
    }
  }
}

/** The default options for a runtime. */
export function defaultDockerfileOptions(runtime: DockerRuntime): DockerfileOptions {
  const meta = DOCKER_RUNTIMES.find((entry) => entry.id === runtime) ?? DOCKER_RUNTIMES[0]
  return {
    runtime: meta.id,
    version: meta.defaultVersion,
    port: meta.defaultPort,
    startCommand: meta.defaultStart,
    buildCommand: meta.defaultBuild,
    packageManager: 'npm',
    outputDir: 'dist',
  }
}
