---
name: Verify Change
description: Use at the end of every task before committing.
---

1. npx tsc --noEmit
2. npx vitest run
3. npm run build
4. If UI changed: npx playwright test, or open the screen with the Playwright MCP at 360px and 1440px.
5. If anything fails, fix the code. Never weaken or delete tests.
6. Update PROGRESS.md, then git add -A && git commit -m "<task>: <summary>".
7. Report in one line: task, pass/fail, commit hash.
