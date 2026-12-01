# Graph Report - Omniplay  (2026-12-01)

## Corpus Check
- 122 files · ~68,037 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 5, .woff2 2, .example 1)

## Summary
- 1214 nodes · 3167 edges · 59 communities (50 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.84)
- Token cost: 196,627 input · 0 output

## Community Hubs (Navigation)
- Admin Support & Settings Tabs
- Web Boot & Story Viewer
- Story Editor & Poster
- Architecture Docs (README)
- Admin Auth & Staff
- Admin Links & Analytics Pages
- Admin API Routes
- Web Support & Donate Page
- Admin Stories Page
- Web Store & Overlays
- DB Schema & Link Admin API
- Web Shell & Navigation
- Media Storage & Maintenance
- Admin UI Kit & Settings
- Auth, Crypto & Env
- Web Dependencies
- Public API & Server
- Worker Queues & Redis Stats
- Admin Dependencies
- Directory & Search
- Admin Dashboard & Reports
- Logo Editor
- API Dependencies
- Root Workspace Config
- Core Package Dependencies
- CSV Link Import
- Admin Settings API
- Admin Charts
- Web API Client & Social
- Settings Schema & Defaults
- Theme & Icons
- Admin TS Config
- Web TS Config
- API Response Cache
- Worker Dependencies
- Link Health Checks
- Compose Redis Service
- Compose API Service
- Compose Logging Config
- Compose Worker Limits
- Compose PgBouncer
- Compose Postgres
- Compose Cloudflare Tunnel
- Settings Load & Encryption
- Vite Build Config
- Compose Build Anchors
- Compose Database Env
- Compose Migrate Job
- Compose Healthchecks
- Local Dev Startup Order
- Story Editor Props
- Web Favicon
- Pages Edge Middleware
- Email Sending
- Admin Favicon
- Admin Vite Env Types
- Web Vite Env Types
- Web API Preconnect
- Branch Work Note

## God Nodes (most connected - your core abstractions)
1. `Button()` - 45 edges
2. `Icon()` - 36 edges
3. `Input()` - 33 edges
4. `useBoot()` - 31 edges
5. `api()` - 30 edges
6. `Card()` - 30 edges
7. `Status()` - 27 edges
8. `ErrorNote()` - 27 edges
9. `StoryEditor()` - 26 edges
10. `Field()` - 26 edges

## Surprising Connections (you probably didn't know these)
- `Public Site (apps/web, Vite + React SPA)` --references--> `Public Site index.html Shell`  [INFERRED]
  README.md → apps/web/index.html
- `Admin Panel (apps/admin, Vite + React SPA)` --references--> `Admin index.html Shell`  [INFERRED]
  README.md → apps/admin/index.html
- `visitor()` --calls--> `dayKey()`  [EXTRACTED]
  apps/api/src/http.ts → packages/core/src/redis.ts
- `authRoutes()` --calls--> `logActivity()`  [EXTRACTED]
  apps/api/src/routes/admin/auth.ts → packages/core/src/activity.ts
- `authRoutes()` --calls--> `getSettings()`  [EXTRACTED]
  apps/api/src/routes/admin/auth.ts → packages/core/src/settings.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **One Redis instance serves cache, counters, queues and rate limits** — readme_redis_caching_middleware, readme_stats_redis_counters, readme_background_jobs, readme_rate_limiting, readme_single_redis_instance [EXTRACTED 1.00]
- **Cloudflare deployment in front of one VPS** — readme_cloudflare_tunnel, readme_cloudflare_cache_rule, readme_cloudflare_waf, readme_cloudflare_pages, readme_cloudflare_access, readme_r2_storage [EXTRACTED 1.00]
- **Critical assets fetched in parallel with the JS bundle** — readme_lazy_preload_rule, apps_web_index_font_preload, apps_web_index_api_preconnect, apps_web_index_bootstrap_preload, apps_admin_index_api_preconnect [INFERRED 0.85]
- **Ordered Local Dev Stack Startup (Redis -> API -> Worker -> Web -> Admin)** — screenshot_2026_12_01_132952_dev_redis, screenshot_2026_12_01_132952_dev_api, screenshot_2026_12_01_132952_dev_worker, screenshot_2026_12_01_132952_dev_web, screenshot_2026_12_01_132952_dev_admin [EXTRACTED 1.00]

## Communities (59 total, 9 thin omitted)

### Community 0 - "Admin Support & Settings Tabs"
Cohesion: 0.08
Nodes (47): AutomationTab(), SeoTab(), SocialTab(), add(), changePlatform(), preset(), amountOk(), AmountsTab() (+39 more)

### Community 1 - "Web Boot & Story Viewer"
Cohesion: 0.09
Nodes (42): Bootstrap, Category, hostOf(), StoriesRes, Story, StoryType, trackClick(), byIdCache (+34 more)

### Community 2 - "Story Editor & Poster"
Cohesion: 0.07
Nodes (41): Choice(), hostOf(), Section(), StoryEditor(), crop(), endIn(), pick(), save() (+33 more)

### Community 3 - "Architecture Docs (README)"
Cohesion: 0.08
Nodes (36): Admin index.html Shell, Admin API Preconnect, Admin noindex/nofollow Robots Meta, /v1/bootstrap Fetch Preload, Default SEO / Open Graph / Twitter Meta Tags, Archivo Font Preload, Pre-paint Theme Script (omni:theme), Public Site index.html Shell (+28 more)

### Community 4 - "Admin Auth & Staff"
Cohesion: 0.07
Nodes (35): ApiError, Auth, auth, authed(), Init, logout(), rank, refresh() (+27 more)

### Community 5 - "Admin Links & Analytics Pages"
Cohesion: 0.13
Nodes (28): download(), useApi(), BarList(), Analytics(), Clicks, daily(), day(), Searches (+20 more)

### Community 6 - "Admin API Routes"
Cohesion: 0.14
Nodes (32): authenticate(), pgCode(), analyticsRoutes(), Body, categoryRoutes(), checkParent(), slugify(), slugTaken() (+24 more)

### Community 7 - "Web Support & Donate Page"
Cohesion: 0.11
Nodes (32): Currency, Donor, SupportRes, CopyField(), DonateDialog(), MethodPanel(), methodsFor(), money() (+24 more)

### Community 8 - "Admin Stories Page"
Cohesion: 0.08
Nodes (32): api(), Stories, exportLogo(), move(), row(), save(), save(), bulk() (+24 more)

### Community 9 - "Web Store & Overlays"
Cohesion: 0.11
Nodes (24): Card, sendReport(), Badge(), CategorySheet, COLORS, Confetti(), Overlays(), ReportDialog (+16 more)

### Community 10 - "DB Schema & Link Admin API"
Cohesion: 0.11
Nodes (27): Range, Body, EXPORT_COLUMNS, inCategoryTree(), sorts, categoryLabel, LinkStatus, parentCategory (+19 more)

### Community 11 - "Web Shell & Navigation"
Cohesion: 0.12
Nodes (28): App(), Search, Shell(), Support, BottomTabs(), tab(), ErrorBoundary, Footer() (+20 more)

### Community 12 - "Media Storage & Maintenance"
Cohesion: 0.13
Nodes (25): keyFor(), MASTER, POSTER_W, posterH(), processImage(), processPoster(), transparent, backupDatabase() (+17 more)

### Community 13 - "Admin UI Kit & Settings"
Cohesion: 0.16
Nodes (28): login(), publicCall(), readError(), AcceptInvite(), Frame(), Login(), PasswordFields(), Register() (+20 more)

### Community 14 - "Auth, Crypto & Env"
Cohesion: 0.10
Nodes (25): ACCESS_TTL, fastify, FastifyContextConfig, @fastify/jwt, FastifyJWT, rank, REFRESH_TTL_S, Role (+17 more)

### Community 15 - "Web Dependencies"
Cohesion: 0.08
Nodes (31): dependencies, motion@^14.4.0, react@^19.3.1, react-dom@^19.3.1, uqr@^0.1.3, wouter@^3.13.0, description, devDependencies (+23 more)

### Community 16 - "Public API & Server"
Cohesion: 0.11
Nodes (23): clientIp(), escapeLike(), visitor(), localMediaRoutes(), TYPES, Card, fail(), listed() (+15 more)

### Community 17 - "Worker Queues & Redis Stats"
Cohesion: 0.14
Nodes (25): dashboardRoutes(), infoField(), json(), timed(), flushStats(), growth(), updateTrending(), handlers (+17 more)

### Community 18 - "Admin Dependencies"
Cohesion: 0.09
Nodes (28): dependencies, react@^19.3.1, react-dom@^19.3.1, wouter@^3.13.0, description, devDependencies, tailwindcss@^4.3.3, @tailwindcss/vite@^4.3.3 (+20 more)

### Community 19 - "Directory & Search"
Cohesion: 0.18
Nodes (24): load(), logSearch(), topLevel(), useBoot(), useCategoryTree(), CategoryMenu(), CategoryRail(), Chip() (+16 more)

### Community 20 - "Admin Dashboard & Reports"
Cohesion: 0.15
Nodes (24): API, can(), Reports, Count(), Dash, Dashboard(), Day, freshness() (+16 more)

### Community 21 - "Logo Editor"
Cohesion: 0.14
Nodes (20): analyse(), Analysis, autoCrop(), autoScale(), clampZoom(), contentPx(), Crop, draw() (+12 more)

### Community 22 - "API Dependencies"
Cohesion: 0.10
Nodes (24): dependencies, fastify@^5.12.7, @fastify/compress@^9.2.2, @fastify/cookie@^11.1.3, @fastify/cors@^11.3.1, @fastify/jwt@^10.2.5, @fastify/rate-limit@^11.2.1, @fastify/type-provider-typebox@^6.3.0 (+16 more)

### Community 23 - "Root Workspace Config"
Cohesion: 0.09
Nodes (24): description, devDependencies, @types/node@^22.18.0, typescript@^7.0.2, engines, node, name, private (+16 more)

### Community 24 - "Core Package Dependencies"
Cohesion: 0.09
Nodes (23): dependencies, aws4fetch@^1.0.20, bullmq@^6.3.17, drizzle-orm@^0.45.4, ioredis@^6.0.0, nodemailer@^10.1.7, postgres@^3.4.9, description (+15 more)

### Community 25 - "CSV Link Import"
Cohesion: 0.15
Nodes (16): chunks(), importLinks(), records(), Row, Status, STATUSES, truthy(), RFC-4180 (+8 more)

### Community 26 - "Admin Settings API"
Cohesion: 0.10
Nodes (12): bearer(), CurrencyCfg, Lit(), Money, PUBLIC_GROUPS, schemas, tests, Url (+4 more)

### Community 27 - "Admin Charts"
Cohesion: 0.15
Nodes (11): INK, LineChart(), line(), x(), y(), niceStep(), SERIES, Series (+3 more)

### Community 28 - "Web API Client & Social"
Cohesion: 0.14
Nodes (13): API, beacon(), cache, Page, PaymentMethod, Reason, SocialLink, SocialPlatform (+5 more)

### Community 29 - "Settings Schema & Defaults"
Cohesion: 0.12
Nodes (15): settings, cache, Currency, DEFAULTS, Donor, GROUPS, MASK, Obj (+7 more)

### Community 30 - "Theme & Icons"
Cohesion: 0.19
Nodes (11): IconName, paths, ThemeSheet(), ACCENTS, Prefs, prefs, setPrefs(), subs (+3 more)

### Community 31 - "Admin TS Config"
Cohesion: 0.14
Nodes (13): compilerOptions, allowImportingTsExtensions, jsx, lib, module, moduleResolution, noEmit, skipLibCheck (+5 more)

### Community 32 - "Web TS Config"
Cohesion: 0.14
Nodes (13): compilerOptions, allowImportingTsExtensions, jsx, lib, module, moduleResolution, noEmit, skipLibCheck (+5 more)

### Community 33 - "API Response Cache"
Cohesion: 0.22
Nodes (12): Entry, fastify, FastifyContextConfig, inflight, keyOf(), leaders, pack(), registerCache() (+4 more)

### Community 34 - "Worker Dependencies"
Cohesion: 0.18
Nodes (12): dependencies, @omniplay/core@*, sharp@^0.35.5, description, @omniplay/core, name, private, scripts (+4 more)

### Community 35 - "Link Health Checks"
Cohesion: 0.29
Nodes (8): Checked, isAlive(), nextState(), checkLinks(), fields, mapLimit(), probe(), clearCache()

### Community 36 - "Compose Redis Service"
Cohesion: 0.15
Nodes (12): command, image, ports, restart, volumes, services, redis, volumes (+4 more)

### Community 37 - "Compose API Service"
Cohesion: 0.18
Nodes (13): command, depends_on, env_file, ports, restart, migrate, pgbouncer, redis (+5 more)

### Community 38 - "Compose Logging Config"
Cohesion: 0.26
Nodes (13): logging, logging, driver, options, logging, max-file, max-size, logging (+5 more)

### Community 39 - "Compose Worker Limits"
Cohesion: 0.17
Nodes (12): deploy, deploy, resources, memory, deploy, deploy, limits, worker (+4 more)

### Community 40 - "Compose PgBouncer"
Cohesion: 0.17
Nodes (12): AUTH_TYPE, DEFAULT_POOL_SIZE, IGNORE_STARTUP_PARAMETERS, LISTEN_PORT, MAX_CLIENT_CONN, POOL_MODE, deploy, environment (+4 more)

### Community 41 - "Compose Postgres"
Cohesion: 0.18
Nodes (11): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, command, environment, image, ports, restart (+3 more)

### Community 42 - "Compose Cloudflare Tunnel"
Cohesion: 0.20
Nodes (10): condition, command, depends_on, environment, image, profiles, restart, api (+2 more)

### Community 43 - "Settings Load & Encryption"
Cohesion: 0.33
Nodes (10): decrypt(), encrypt(), key(), getPath(), isObj(), load(), maskSecrets(), merge() (+2 more)

### Community 45 - "Compose Build Anchors"
Cohesion: 0.31
Nodes (9): build, context, dockerfile, build, build, x-app, build, env_file (+1 more)

### Community 46 - "Compose Database Env"
Cohesion: 0.50
Nodes (9): environment, DATABASE_URL, DIRECT_DATABASE_URL, NODE_ENV, NODE_OPTIONS, REDIS_URL, environment, environment (+1 more)

### Community 47 - "Compose Migrate Job"
Cohesion: 0.25
Nodes (8): postgres, command, depends_on, env_file, restart, depends_on, condition, migrate

### Community 48 - "Compose Healthchecks"
Cohesion: 0.57
Nodes (7): healthcheck, interval, retries, test, timeout, healthcheck, healthcheck

### Community 49 - "Local Dev Startup Order"
Cohesion: 0.60
Nodes (6): npm run dev:admin (Admin panel) - ready: 'Local: http://127.0.0.1:5174/', npm run dev:api (Backend API) - ready: 'Server listening at http://127.0.0.1:3000', npm run dev:redis (Redis) - ready: 'Ready to accept connections', Local Dev Startup Commands Table, npm run dev:web (Public website) - ready: 'Local: http://127.0.0.1:5173/', npm run dev:worker (Background jobs) - ready: '[worker] ready'

### Community 51 - "Web Favicon"
Cohesion: 0.50
Nodes (3): Web Favicon (lime play-button tile), Lime Accent Color #b6ff3b, Play Triangle Glyph

## Knowledge Gaps
- **14 isolated node(s):** `RFC-4180`, `Harsh_works (branch work note)`, `Cloudflare WAF + Rate-limiting Rule`, `Admin index.html Shell`, `Admin noindex/nofollow Robots Meta` (+9 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 395 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `motion` connect `Web Store & Overlays` to `Web Boot & Story Viewer`, `Web Support & Donate Page`, `Web Shell & Navigation`, `Web Dependencies`, `Web API Client & Social`, `Theme & Icons`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **What connects `RFC-4180`, `Harsh_works (branch work note)`, `Cloudflare WAF + Rate-limiting Rule` to the rest of the system?**
  _14 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Admin Support & Settings Tabs` be split into smaller, more focused modules?**
  _Cohesion score 0.08020050125313283 - nodes in this community are weakly interconnected._
- **Why does `api()` connect `Admin Stories Page` to `Admin Support & Settings Tabs`, `Story Editor & Poster`, `Admin Auth & Staff`, `Admin Links & Analytics Pages`, `Admin UI Kit & Settings`, `Admin Dashboard & Reports`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **Should `Web Boot & Story Viewer` be split into smaller, more focused modules?**
  _Cohesion score 0.08635703918722787 - nodes in this community are weakly interconnected._
- **Should `Story Editor & Poster` be split into smaller, more focused modules?**
  _Cohesion score 0.07400555041628122 - nodes in this community are weakly interconnected._
- **Should `Architecture Docs (README)` be split into smaller, more focused modules?**
  _Cohesion score 0.07716701902748414 - nodes in this community are weakly interconnected._