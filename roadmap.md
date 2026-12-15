# Scrap v4
- [x] Fix Sidebar selection with an independent local store; verify both Settings choices in an isolated browser check.
- [x] Add Settings choice between sidebar and compact folder views; default test and preview build pass.
- [x] Verify folder-view switching while signed in — Sidebar, Compact, folder selection, and phone drawer checked in v4.3.
- [x] Finish Settings shortcuts and small version badge; remove update bubble.
- [x] Wire global file drop, dictation, and editable split view.
- [x] Add flat Dock icons, manifest, and guarded published offline launch.
- [ ] Verify signed-in imports, dictation, split view, and offline save/reconnect in a separate v4 follow-up; account preview access is now available.
# v4.2
- [x] Word/time pill, Zen focus (Alt+Z), refined + new accents, SF Pro only.
# v4.3
- [x] Add device-local Flat/Glass appearance choice and declutter Pages with quiet rows, compact search, and more whitespace; six tests and signed-in desktop/phone checks pass.
- [x] Add independent v4.2/v4.3 Home style choice.
# v5
- [x] Spotlight search replaces Home search; global customizable shortcut.
- [x] Speak to Gemini with a customizable shortcut and spoken replies.
- [x] Author mode: books in Pages, covers, chapters, edit/read modes, page turning, writing target, new-book shortcut.
- [x] Apple-style live dictation waveform.
- [x] Quick Find (⌘K, glass/flat, titles + text + topics) replaces Home search.
- [x] Remove the bottom word/time pill and its setting; no editor counter or Settings control remains.
- [x] Restore dynamic sentence-length Tab completions; signed-in Gemini returned a full two-sentence continuation.
- [x] Support `Context:` and `Gemini Context:` plus a `Context?` summary in Ask Gemini; parsing tests and signed-in page-topic response passed.
- [ ] Verify v5 signed-in desktop/mobile flows.

# v6 — Dynamic Workspace
- [ ] Unified Classic/Sidebar workspace navigation and v6 Settings.
- [x] Dynamic right-side block toolbar that becomes slash menu; inline whitespace trigger, phone spacing, table insertion and saved reload verified.
- [x] Nested pages, breadcrumbs, inline page links, richer slash blocks and drag handles implemented; subpage creation and breadcrumb navigation verified.
- [x] Shared pages with owner-managed editor/viewer permissions, presence, comments, icons and covers implemented; two-account editing, threaded replies and viewer read-only title/body verified.
- [ ] Spring motion, reduced-motion support, focused tests and signed-in desktop/mobile verification.

# v6 publishing preparation
- [x] Connect New Book, Author tools, and reader mode with saved metadata; creation, reader, saved author, and text reload checked.
- [x] Keep adaptive toolbar on right; compact Aa, hover expansion, integrated slash menu; desktop insertion checked. Mobile spacing remains part of final verification.
- [ ] Finish nested sidebar navigation and check collaboration, saving, and mobile layouts.
- [ ] Verify remaining AI context/completion and earlier import/offline flows; report external blockers.

- [x] Finish `Context?` verification: signed-in response identified Roman aqueducts and related topics from the page, with a useful background brief.

## Remaining verification
- [x] All 37 focused rules tests pass, including two new offline launch tests.
- [x] Markdown drop creates a new Page; independently edited split-page content and title survive reopening.
- [x] Microphone recording waveform and cancellation verified with a browser test microphone.
- [ ] Offline page reopening: signed-in navigation reached the cached Home list, but the reopened page did not become editable; diagnose and rerun before claiming completion. Published offline app-shell launch cannot be verified in development, where registration is intentionally disabled.
- [ ] Sidebar navigation and shared-list verification: checks stopped on missing Settings/Sidebar controls; inspect actual navigation state and rerun.
- [ ] DOCX/PDF imports: late DOCX check timed out before imported content appeared; PDF check was not reached.
- [ ] Real spoken dictation transcription remains unverified; test microphone only verified recording controls and waveform.


## v6.1 completion and verification — 2026-12-14
- [x] Add a dedicated New Chapter action and a proper chapter-overview editor; overview text is stored with book metadata and shown at the start of its chapter in Reader.
- [x] Improve reader pagination by splitting oversized paragraphs at word boundaries while preserving inline marks; scroll overflow rather than clipping content.
- [x] Make the reader responsive: desktop uses two-page spreads; narrow screens use one page per step and clamp the current position when the viewport changes.
- [x] Add a Book Settings action in the Reader toolbar; return to the editor to open settings, and respect read-only permissions.
- [x] Apply system reduced-motion preferences across the app.
- [x] Add automated verification to GitHub Actions: 47 tests across 13 files, TypeScript check, and production build all pass on the verified commit.
- [x] Confirm no active Presentations routes or UI remain. Historical database migration and generated type references are retained intentionally.
- [ ] Manual signed-in desktop/mobile regression: Books persistence and fullscreen behavior, sidebar/folder navigation, shared-page owner/editor/viewer flows, split view, AI context/completion, and actual file imports.
- [ ] Production-only offline verification: the PWA service worker is intentionally disabled in Lovable previews; verify cached Home and page reopening/editing on an installed production build before closing this item.
- [ ] Real microphone transcription: test with an actual microphone and configured transcription service; the browser test microphone only covered recording controls and waveform.
