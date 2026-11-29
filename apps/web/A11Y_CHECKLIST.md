# Accessibility checklist (WU-21) — WCAG 2.2 AA basics

Scope: Capstone Task Management SPA (`apps/web`). Manual verification deferred for full E2E; this checklist documents implemented controls and remaining checks.

## Landmarks & structure

- [x] Skip link to `#main-content`
- [x] `role="banner"` header with primary `nav` (`aria-label="Primary"`)
- [x] Main content in `<main id="main-content">`
- [x] One primary `<h1>` per page view
- [x] Sections use `aria-labelledby` where helpful (profile, preferences, dashboard)

## Forms & labels

- [x] Text inputs associate labels via `htmlFor` / `useId` (`FormField` / `TextInput`)
- [x] Errors use `role="alert"` and `aria-describedby` when present
- [x] Required fields expose `aria-required` where applicable
- [x] Appearance / date / time use native radio groups with legends
- [x] Icon-free buttons use visible text (no unlabeled icon-only controls in shell)

## Keyboard & focus

- [x] Interactive controls are native `<button>`, `<a>`, `<input>`, `<select>`
- [x] Visible `:focus-visible` outline (accent token)
- [x] Conflict dialog is a modal with labelled title/description; Esc/backdrop dismiss via dismiss control
- [x] Touch/target sizing: buttons and nav links `min-height` / `min-width` 44px where practical

## Status & live regions

- [x] Offline banner: `role="status"` + `aria-live="assertive"`
- [x] SSE connection status: `role="status"` + `aria-live="polite"`
- [x] Form success/error messages announced via `role="status"` / `role="alert"`
- [x] Session expiry redirects to sign-in with status banner

## Color & theme (AC-16)

- [x] `data-theme` light/dark/system with CSS variables (not purple aesthetic)
- [x] Status not conveyed by color alone (text labels + badges + overdue text)
- [ ] Contrast audit with axe/Lighthouse in all three appearance modes (manual Step 7)

## Responsive (FR-61 / ≥320px)

- [x] Viewport meta present
- [x] CSS reflow rules at 640px and 320px (stacked form rows, compact calendar)
- [ ] Manual check at 320px width and 200% zoom (Step 7 / browser matrix)

## Remaining / deferred UI E2E

- Full keyboard path through task CRUD, calendar day create, archive restore
- Screen reader pass (NVDA/VoiceOver) on conflict dialog and FR-34 complete warning
- Automated axe scan in CI (not in WU-21 scope)

## Trace

| Requirement | Notes |
| --- | --- |
| NFR-04 / FR-61–62 | Structure, focus, labels, responsive CSS shipped |
| AC-16 | Radios + theme tokens; contrast tooling deferred to Verify |
| FR-34 | Parent complete warning dialog with explicit actions |
| FR-59 / DR-15 | Conflict dialog review/retry |
