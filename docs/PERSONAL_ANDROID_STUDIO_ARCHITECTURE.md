# DroidLab — Personal Android Studio Architecture

## Product identity
DroidLab is the owner's personal, mobile-first Android development environment. It is not a public SaaS, multi-tenant service, or customer portal.
- Owner: the device owner.
- AI developer: ChatGPT, collaborating through this conversation and connected repository tools.
- Development environment: DroidLab.
- Manual control always remains with the owner. AI-generated changes must be reviewable and approved before being applied.

## Core studio modules
1. Project Workspace — create, open, import, organize, archive, export and back up independent Android projects.
2. Code Studio — Kotlin, Java, XML, Gradle Kotlin DSL, properties, JSON and resource editing; project-wide search; safe file operations.
3. Visual UI Designer — screen composition, Material components, layout constraints, theme tokens, previews and export to Android XML or Jetpack Compose.
4. Icon Library & Manager — searchable Material Symbols, Lucide and custom SVG/vector assets; preview, import, favorites, collections, license metadata, adaptive launcher icon generation and density-aware drawable export.
5. Splash Screen Studio & Manager — per-project splash configuration; logo/image/vector selection; background and foreground colors; sizing; light/dark variants; Android 12+ SplashScreen API support; legacy compatibility; preview; generated resources and theme configuration. Splash assets are project-local and exportable.
6. Asset & Resource Manager — drawable/mipmap, images, fonts, strings, colors, dimensions, raw assets, audio/video, JSON and localization resources.
7. API Library & Manager — searchable API catalogue and reusable recipes for REST, GraphQL, authentication, databases, storage, maps, notifications, AI and payment providers; docs, examples, environment profiles and test console.
8. API Key & Secrets Manager — project-scoped secrets, masked values, explicit test/reveal controls and environment separation. Never embed private keys in source, public web bundles or APKs. Client-side keys cannot be truly secret; sensitive calls require a trusted backend/proxy.
9. Dependency & Plugin Manager — Gradle dependency catalogue, version pinning, compatibility checks, update review, plugin inventory and license/security notes.
10. Android Toolchain Manager — JDK, Android SDK platforms, build tools, platform tools, NDK/CMake where needed, Gradle wrapper and compatibility.
11. Build Center — real Gradle builds on a supported runner, build variants, flavors, queue, logs, tests, APK/AAB verification and downloads.
12. Signing Vault — keystore creation/import, alias and certificate metadata, secure remote secret handling and never exposing signing material to browser UI or repository.
13. Test & Debug Center — lint, unit tests, instrumentation test orchestration, logcat/ADB integration where supported, crash diagnostics and compatibility reports.
14. Release & Version Manager — independent version controls for every app project, release history, changelog, build association, checksums and rollback snapshots.
15. AI Developer & Manual Mode — AI plans, code proposals, diffs, explanations and tests; manual editing; hybrid review and owner approval.
16. Source, Backup & Recovery — Git integration, ZIP/JSON backup, restore validation, project snapshots, compare and recover.
17. Settings & Diagnostics — workspace preferences, storage health, toolchain health, privacy and system diagnostics.

## Per-app version control
Every project owns its own Android version metadata. It must never share a global version counter with other projects.
Required fields:
- versionName — user-facing semantic version, initially 1.0.0.
- versionCode — positive Android integer, initially 1, strictly increasing for each release upload.
- applicationId — Android package/application identifier, distinct from display name.
- minSdk, targetSdk and compileSdk — independently visible project settings.
- releaseChannel — development, internal, beta or production.
- changelog — notes attached to a version/release.
Controls:
- Edit version name and code independently.
- One-tap Patch, Minor and Major version-name increments.
- Increment versionCode automatically when preparing a release; prevent reuse or decrease for a published release unless the owner explicitly creates a non-release development build.
- Validate versionCode and versionName format.
- Show exact Gradle values before applying.
- Record version snapshots and release notes.
- Link each verified APK/AAB, build run, commit and checksum to its version.
- Import/export version metadata with the project.
- Warn if Gradle configuration has conflicting or manually hard-coded version values.

## Splash screen controls per app
- Enable/disable splash configuration.
- App logo/vector/image.
- Background color and optional icon background.
- Icon dimensions and safe-area preview.
- Light/dark theme variants.
- Android 12+ SplashScreen API configuration and backward-compatible launch resources.
- Preview at common screen densities and aspect ratios.
- Generated resource/theme changes shown as a diff before applying.
Splash screen is separate from the launcher icon; both have independent managers and assets.

## Personal-use workflow
1. Owner creates a project or describes the app to ChatGPT.
2. AI proposes requirements, architecture, dependencies, screens and files.
3. DroidLab shows a reviewable plan and file diff.
4. Owner approves, edits manually, or rejects.
5. Changes apply only to the selected project.
6. Owner configures app icon, splash, API integrations, dependencies and app version.
7. Run static checks and tests.
8. Trigger a real Android Gradle build on a supported runner.
9. Verify artifact type, package ID, versionName/versionCode, signature and checksum.
10. Download APK/AAB and preserve build logs, release notes and source snapshot.

## Technical boundaries
The current DroidLab deployment is a browser-based PWA on GitHub Pages. It cannot inherit ChatGPT's private GitHub connector session. A browser-only page cannot provide a full local Android SDK, unrestricted shell, emulator or secure server-side secret storage.
- PWA for mobile-first project authoring and management.
- IndexedDB for local project data and non-secret preferences.
- ChatGPT GitHub connector for repository maintenance during this collaboration.
- GitHub Actions or another explicitly configured runner for real JDK/SDK/Gradle builds.
- GitHub Actions secrets or a trusted backend for signing keys and server-side API credentials.
- Optional app-level GitHub authorization only if direct in-app sync is later needed.
Free runner quotas and service limits apply. No build or API integration should be described as working until tested end-to-end.

## Delivery and quality gates
- Preserve existing projects and old backup compatibility during schema migrations.
- Never overwrite user files silently.
- Show reviewable diffs for generated or modified native files.
- Keep project data isolated by project ID.
- Validate imported paths, archive sizes, schema versions and duplicate entries.
- Add tests for version increments, versionCode monotonicity, splash configuration validation and migration behavior.
- CI must pass typecheck and production build.
- Pages deployment must complete successfully before reporting the new version as live.
- APK/AAB claims require a real successful Android build and artifact inspection.