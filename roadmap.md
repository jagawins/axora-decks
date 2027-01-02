# Roadmap

- [x] Test quiz creation and saving in Live Polls; correct answer indexing and option removal, reject blank selected answers, preserve failed-save drafts, and keep quiz creation links/reloads usable. Verified live save and reload as a temporary test user; test polls removed.

- [x] Improve homepage LCP by removing remote font CSS from the blocking render path; delayed-font paint, brief navigation, mobile/desktop layout, 100 tests, and production build verified. Unpublished; new visitor readings after publishing are needed to measure the live improvement.

- [x] Simplify homepage to hero, compact steps, compact pricing, and compact footer; verify and save draft.
- [x] Correct shared light-mode contrast, public sample theming, and compact preview sizing; verify and save draft.
- [x] Create and deliver an illustrated motion-graphics voice-slide demo; disclose the editor action limitation.
- [x] Apply the meeting-notes migration and deploy and verify the authenticated meeting-summary function.
- [ ] Resolve the six selected security findings: password and cache/vote fixes applied; three template-read restrictions await confirmation about public gallery access.
- [x] Patch and deploy the Claude connection functions (mcp, oauth-authorize, oauth-token, well-known-oauth) with a safe sign-in approval page in the app. The approval page at /oauth/authorize reaches axiva.ai only after publishing; a real Claude connection is untested.
- [x] Load sample decks into the confirmed Anthropic reviewer account (jag@axiva.ai): three private fictional decks, four slides each; verified stored slide counts and disabled sharing.
- [x] Deploy the existing OAuth registration, discovery, authorization and token updates with the JWT gateway off; verify unauthenticated discovery/registration and internal token rejection. OAUTH_SECRET already exists. Existing MCP responds with its internal authentication challenge; no MCP code changed or republished. A complete Claude authorization flow remains untested.
- [x] Test PowerPoint import end to end with a sample deck: fixed the rejected upload (now a private per-user `deck-imports` bucket), slide order, titles, bullets, special characters and tables in `parse-pptx`, false-success fallbacks, and the result row disappearing. Verified import, editor display, invalid-file and .ppt handling as a temporary test user; test decks removed. Text and tables only; images, charts and styling are not imported. Unpublished.
- [x] Fix the 24 selected security findings (email queue, billing and admin email proof, AI limits, image ownership, voice sign-in, Pro loading state); restore deck generation after the Sonnet 5.5 switch. Screen changes unpublished.
- [ ] Turn on mandatory email confirmation for sign-ups: waits on the notify.axiva.ai email records being repaired, otherwise new email sign-ups would be locked out.
- [x] Fix the 34 selected security findings (addresses in logs, poll totals, version-history times, deck views, help chat, plan checks, template fields, poll report download). Screen changes unpublished; the live site's older voting page still works meanwhile.
- [x] Remove addresses, private links and customers' content from the remaining server logs (billing, email sending, transcription, meeting summaries, AI replies), and let signed-in people open other people's active live polls. Both live.
- [ ] Add free-plan limits to outline, block writing, refine, deep research, document reading, transcription and meeting summaries. Waits on the owner saying what free accounts get.
- [ ] Decide whether free accounts keep AI charts within the 10 monthly generations (current) or charts become Pro only, as the pricing page says. Waits on the owner.
