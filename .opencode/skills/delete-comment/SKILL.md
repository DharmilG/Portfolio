# Skill: delete-comment

Remove comments from the codebase with a repeatable, ratcheted process.
Comments are banned by default. Do not create ADRs from comments.

## Required sequence

1. Audit the current comments:

   ```sh
   pnpm comments:audit
   ```

   Review `.comment-audit.json` and `.comment-audit.csv`. The audit includes
   TypeScript, JavaScript, MJS, CSS, SCSS, and SQL source files.

2. Classify every comment:

   - Tautology: delete.
   - Stale: delete.
   - Decision record: delete. Do not write an ADR.
   - Excuse or temporary workaround: delete and open a GitHub issue for the
     underlying implementation problem.

   Allowed comments are only legal notices and unavoidable tool pragmas such
   as `@ts-expect-error`, `@ts-ignore`, or a next-line ESLint disable. Those
   are marked `protected: true` in the audit output and must remain.

3. Remove comments:

   ```sh
   node scripts/comment-strip.mjs <exact-file>
   node scripts/comment-strip.mjs --all
   ```

   `--all` removes every non-protected comment across the audited source files.

4. Re-run the audit. The only remaining comments must be protected pragmas or
   explicitly approved necessary comments.

5. Update the ratchet after deletion:

   ```sh
   pnpm comments:baseline:update
   ```

   Then verify that no unapproved comments exist:

   ```sh
   pnpm lint:comments
   ```

6. Verify the code still builds:

   ```sh
   pnpm exec tsc --noEmit
   pnpm build
   ```

7. Commit discipline:

   - One file per commit.
   - `git add <exact-path>`; never `git add -A` or `.`.
   - Use scoped messages: `feat:` code, `style:` CSS/tokens, `db:` migrations,
     `chore:` config, `docs:` docs, `tracker:` task-state only.
   - Never push. The human pushes after testing.
   - If a protected-style exception is added, record the explicit reason in the
     commit message.