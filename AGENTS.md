<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Comments are banned by default

Do not add comments in source files, including `.ts`, `.tsx`, `.js`, `.jsx`,
`.mjs`, `.css`, `.scss`, and `.sql`.

Comments are allowed only when they are very necessary, for example:

- Legal notices or license text that must remain.
- Tool pragmas that cannot be avoided, such as `@ts-expect-error` or an
  ESLint disable comment on the next line.

Do not preserve old rationale as comments. Prefer clearer names, smaller named
functions, tests, or the existing `DOC/` documentation.

New comments must not be introduced without an explicit reason recorded in
the commit message.
