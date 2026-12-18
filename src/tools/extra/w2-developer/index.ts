import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Developer tools — wave two, group `w2-developer`.
 *
 * Every tool here runs entirely in the browser: no fetch, no uploads, no
 * external services.
 */
export const w2DeveloperTools: ToolMeta[] = defineTools([
  {
    id: 'dev-cron-builder',
    name: 'Cron Expression Builder',
    slug: 'dev-cron-builder',
    description:
      'Build a five-field cron expression from minute, hour, day, month and weekday pickers, with plain-English notes and next run times.',
    categoryId: 'developer',
    icon: 'CalendarClock',
    keywords: ['crontab', 'schedule', 'job', 'every 5 minutes', 'timer'],
    tags: ['developer', 'cron', 'scheduling', 'ops'],
    aliases: [
      'what does this cron expression mean',
      'build a crontab line',
      'schedule something every 15 minutes',
      'when does this cron job run',
    ],
    popular: true,
    load: () => import('./cron-builder'),
  },
  {
    id: 'dev-semver-comparator',
    name: 'Semver Comparator',
    slug: 'dev-semver-comparator',
    description:
      'Compare two semantic versions and test a version against a range with ^, ~, >=, || and x wildcards.',
    categoryId: 'developer',
    icon: 'GitCompare',
    keywords: ['semver', 'version range', 'caret', 'tilde', 'npm'],
    tags: ['developer', 'versions', 'npm', 'release'],
    aliases: [
      'compare two versions',
      'is this version in range',
      'what does ^1.2.0 mean',
      'check semver range',
    ],
    load: () => import('./semver-comparator'),
  },
  {
    id: 'dev-http-status-lookup',
    name: 'HTTP Status Code Lookup',
    slug: 'dev-http-status-lookup',
    description:
      'Search an offline table of HTTP status codes with the right code, category, when to use it and what usually causes it.',
    categoryId: 'developer',
    icon: 'Server',
    keywords: ['http codes', '404', 'status codes', 'rest', 'response code'],
    tags: ['developer', 'http', 'api', 'reference'],
    aliases: [
      'what does a 404 mean',
      'http status code list',
      'what is a 503',
      'look up a response code',
    ],
    load: () => import('./http-status-lookup'),
  },
  {
    id: 'dev-gitignore-generator',
    name: 'Gitignore Generator',
    slug: 'dev-gitignore-generator',
    description:
      'Generate a .gitignore body from the languages, frameworks and editor folders you pick, with a note explaining each section.',
    categoryId: 'developer',
    icon: 'GitBranch',
    keywords: ['gitignore', 'git', 'ignore file', 'node_modules'],
    tags: ['developer', 'git', 'ignore', 'repository'],
    aliases: [
      'make me a gitignore',
      'generate .gitignore file',
      'what should I put in gitignore',
      'git ignore template',
    ],
    load: () => import('./gitignore-generator'),
  },
  {
    id: 'dev-dockerfile-generator',
    name: 'Dockerfile Generator',
    slug: 'dev-dockerfile-generator',
    description:
      'Generate a small multi-stage Dockerfile and a matching .dockerignore for a Node, Python, Go or static site project.',
    categoryId: 'developer',
    icon: 'Package',
    keywords: ['dockerfile', 'docker', 'container', 'dockerignore', 'multi-stage build'],
    tags: ['developer', 'docker', 'devops', 'containers'],
    aliases: [
      'write a dockerfile for me',
      'dockerize my app',
      'generate a dockerignore',
      'multi stage dockerfile',
    ],
    load: () => import('./dockerfile-generator'),
  },
])
