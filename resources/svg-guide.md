# SVG Visual Modeling Rules

- **In chat:** use fenced `svg` code blocks (` ```svg ... ``` `) for inline diagrams, schematics, charts, or visual illustrations.
- **In notes:** do not inline ` ```svg ... ``` ` blocks in markdown notes. Save the raw `<svg>...</svg>` markup (with NO markdown ` ```svg ` fences) to `media/diagrams/<name>.svg` using `textfile_create`, and embed it in the note as a markdown image: `![description](media/diagrams/<name>.svg)`.

Rules:
- Start with `<svg xmlns="http://www.w3.org/2000/svg" viewBox="...">` and end with `</svg>`.
- **ALWAYS use a transparent background.** Never add a full-canvas background `<rect>` or solid backdrop.
- **Color palette (strict — dark-themed UI):**
  - Mushnote is mainly dark-themed: **text should mainly be white** (`#ffffff` or `#f3f4f6`), and **base elements/shapes should be darker** (`#1f2937`, `#374151`, `#4b5563` fills with `#6b7280` / `#9ca3af` strokes and arrows).
  - Use ONLY this exact green accent palette for highlights (the app swaps these hex codes to the user's theme accent at render time):
    - Primary accent: `#10b981`
    - Light accent: `#34d399`
    - Dark accent: `#059669`
- **Compact bounds for readability:**
  - For **chat**: use a small `viewBox="0 0 220 160"` (or `0 0 220 200` if square/tall) with large, legible labels (`12px`–`15px`) and bold strokes so it stays crisp in the narrow chat sidebar.
  - For **notes** (saved `.svg` files): use `viewBox="0 0 380 240"` (or `0 0 380 320` if square).
- Fill most of the `viewBox` area (~12px margin)—avoid leaving empty borders around small graphics.
- Use only basic shapes, paths, gradients, and groups. Every tag must be closed.
- Do not use scripts, external images, external fonts, CSS variables (`var(--...)`), `<style>` blocks, or `<foreignObject>`. Use explicit inline `fill` / `stroke` attributes.
