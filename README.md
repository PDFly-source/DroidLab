# DroidLab

**Build Native. Build Anywhere.**

DroidLab is a mobile-first development workspace for building real native Android applications from a phone or tablet. The web workspace is the control plane; Android compilation is delegated to remote CI runners.

## Current status

Phase 1 foundation is complete. Phase 2 project engine is implemented and verified by passing TypeScript checks, production build, and GitHub Pages deployment: Kotlin/Java starter generation, IndexedDB persistence, file explorer/editor, add/delete files, rename/delete projects, ZIP and JSON import/export, local storage estimate, and unsaved-change protection.

> DroidLab is not yet a complete Android IDE. Phase 3 GitHub Bridge is implemented: temporary in-memory fine-grained token session, repository listing, isolated per-project source sync, existing Actions workflow discovery/dispatch, and recent run status. The ChatGPT GitHub connector used to maintain this repository is separate from the public website; a browser app cannot inherit ChatGPT's private connector session. Each person using GitHub Bridge in the published app must authorize that app separately. Android SDK/Gradle builds, APK/AAB signing, and artifact management remain later milestones.

## Product principles

- Mobile-first and usable from Android browsers.
- Native Android output: Kotlin, Java, XML, Gradle, APK and AAB.
- No mandatory paid service and no automatic paid fallback.
- Keep user source code and signing credentials protected.
- Prefer local-first storage; remote builds run only when explicitly requested.
- Never report a build as successful without a real CI result and artifact verification.

## Technology foundation

- React + TypeScript + Vite
- Responsive PWA shell
- GitHub Actions for web CI; later phases add Android SDK/JDK/Gradle build workflows
- IndexedDB for durable local project workspaces (browser storage remains device/browser-specific)
- GitHub Bridge for repository listing, source sync and existing Actions workflow dispatch (requires separate authorization by the person using the published app; ChatGPT connector credentials are never exposed to the app)

## Development

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run dev
npm run typecheck
npm run build
```

## GitHub Pages

The Vite base path is configured for `/DroidLab/`. GitHub Actions CI and GitHub Pages deployment passed for commit `f1700c49a20771b7f7551faf68e4dd1f493a4e65`.

## Roadmap

1. **Phase 1 — Foundation:** app shell, PWA baseline, responsive navigation, project workspace model, CI checks.
2. **Phase 2 — Project engine:** complete — Kotlin/Java starter generation, IndexedDB persistence, editable file workspace, file/project operations, ZIP/JSON backup import/export, and unsaved-change protection.
3. **Phase 3 — GitHub bridge:** implementation and CI/Pages deployment verified. Live repository sync and workflow dispatch still require an authorized GitHub account in the published app.
4. **Phase 4 — Android build system:** JDK, Android SDK, Gradle, debug APK and AAB pipelines.
5. **Phase 5 — Release & security:** signing secrets, artifact verification, APK inspection and release management.
6. **Phase 6 — Advanced studio:** diagnostics, testing, AI-assisted development and multi-project workflows.

## Free-tier constraints

Free runner availability, quotas, concurrency, storage, and fair-use rules depend on GitHub account and repository policy. DroidLab will queue or pause work when free capacity is unavailable; it will not silently switch to paid compute. A browser PWA cannot provide full Android Studio emulator or local-shell parity on its own.

## License

MIT