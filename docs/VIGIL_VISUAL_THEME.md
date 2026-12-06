# The Long Vigil visual styles

Blue is the default from the original fantasy palette in `site/play/fantasy-ui.css`. The available/locked roster cues remain legible in both styles: solid available slots and dashed locked slots with a lock marker. The clean Grimdark alternative remains in `site/play/vigil-grimdark.css`. Dust and crack treatments are not shipped.

The game header's Style button switches between Blue and Grimdark. `vigil-style.mjs` stores only the display choice in browser storage, separately from accounts and saves. No account-service, storage-format or gameplay changes are needed. Both guest and signed-in play load the same game page.

Verify blue-first, style change and reload, keyboard or touch access, and locked/available contrast at phone and desktop sizes. Verify the served HTML, stylesheet and exact public build marker; a merge or GitHub Pages result is not production proof. Keep this release on a separate draft branch until the pinned clan activation is settled.
