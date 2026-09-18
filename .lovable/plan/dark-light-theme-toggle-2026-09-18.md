# Dark / Light Theme Toggle

## What will change
- Add a compact sun/moon theme toggle to the top bar with an accessible label and tooltip.
- Keep dark mode as the default for first-time visitors.
- Save the selected mode in the browser so it remains after refresh.
- Add a coordinated light palette while preserving the current navy/red visual identity in dark mode.
- Update scrollbars and shared surfaces to use theme colors in both modes.

## Technical details
- Introduce a small theme hook that reads and writes the root `dark` class after hydration.
- Define light semantic tokens in `:root` and move the existing palette into `.dark`.
- Pass the current mode and toggle action into the existing header.
- Verify switching, refresh persistence, desktop/mobile presentation, and current page interactions.
