# Cashronicle design system audit

## P10 · Android internal testing · 1 January 2027

[PR #10](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/10)

Android uses forest #073937 with mint #C4FFAE on key surfaces, ink #102F30 and muted #526769 over #F3F6F4. Dark surfaces use #091D1E and #142E30. The native type scale uses 14 for supporting text, 15 for body, 22 for section headings and 30–34 for headline values. Financial figures use tabular numerals. Unknown amounts are explicit.

Use 16-unit screen gutters, 18-unit card padding, 48-unit touch controls and safe areas. Preserve system font scaling and reduced motion. Give each chart a selectable value and date. Hiding amounts removes the corresponding chart. Never use colour alone for risk.

## P04 · Responsive financial workspace · 26 December 2026

[PR #4](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/4) · Synthetic verification only. No hosted database or production deployment.

The active ledger styles live in src/components/cashronicle/ledger/ledger.css. Use semantic background, panel, line, ink, soft text, teal, deep, tint and violet tokens. Teal identifies income, violet represents adjusted spend and negative values use a separate hue and signed text. Render currency in tabular figures with exact account precision. Show incomplete coverage and unavailable values explicitly.

The desktop workspace uses a sidebar and four metric cards. At 1200 CSS px the metrics become two columns. At 1000 px the dock and menu replace the sidebar. At 760 px analytical cards stack. Charts offer data lists and keyboard selection. Honour reduced motion and visibility preferences. Existing assistant, reflection and settings panels retain dark surfaces. Formal contrast and assistive technology validation remain open. Original audit follows.

## Earlier records

25 December 2026 · Phase 0 · [main at 4e88183](https://github.com/Anant-Arora/pixel-perfect-show-5762/tree/4e881830d96e656f340ae0d5f417c1770645243a/) · Read-only source review

[Global styles](https://github.com/Anant-Arora/pixel-perfect-show-5762/blob/4e881830d96e656f340ae0d5f417c1770645243a/src/styles.css) · [Shell](https://github.com/Anant-Arora/pixel-perfect-show-5762/blob/4e881830d96e656f340ae0d5f417c1770645243a/src/components/cashronicle/app-shell.tsx) · [Home styles](https://github.com/Anant-Arora/pixel-perfect-show-5762/blob/4e881830d96e656f340ae0d5f417c1770645243a/src/components/cashronicle/home/home.css)

| Area | Observed implementation | Validation needed |
|---|---|---|
| Colour | Tailwind 4 theme mapping, OKLCH variables, light authentication surfaces, dark application shell, bright yellow primary and teal accents | Verify both themes across every screen. The shell overrides global colours and Settings uses inline hex values |
| Type | SF Pro Display, SF Pro Text, Segoe UI and generic sans-serif fallbacks | Verify actual Android fallback, rupee glyph, long merchant names, negative amounts and 200% text |
| Shape and spacing | Base radius 1.25rem, pill controls, rounded cards, global and feature CSS | Inventory individual spacing and radius overrides before translating to native units |
| Navigation | Collapsible sidebar, fixed bottom bar at 850 CSS px and below, further layout changes at 520px | Seven links in six grid columns can wrap. At 58px minimum per row, two rows plus gap and padding exceed the 106px main bottom padding. Check the last item and footer for overlap |
| Accessibility | Visible focus rules, ARIA labels, current-page states, pressed chart buttons and reduced-motion CSS | Check screen-reader order, dialog focus return, non-colour cues, keyboard access and motion driven by JavaScript |
| Hierarchy | Home combines summary, actions and several analytical cards | Verify the displayed period, currency and source before relying on financial totals |

**Mobile acceptance criteria proposed for the pilot**

- At 320, 360 and 412 dp widths, verify the last control remains reachable with gesture navigation, keyboard open, rotation and enlarged text. Measure touch targets against [Android’s 48 dp guidance](https://developer.android.com/develop/ui/compose/accessibility/api-defaults).
- TalkBack must announce the amount, direction, period and selection for every interactive chart. Provide an equivalent text or list view. Verify contrast in both themes.
- Display sample, current and stale data unambiguously. Missing values must remain distinct from zero. Show the included dates and source of every derived total.
- Keep reminders optional. Avoid urgency, shame, streaks and automatic opt-in to behavioural analysis.

These are proposed checks. No contrast measurements or device renders were collected.
