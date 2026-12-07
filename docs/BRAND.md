# Brand direction

**Foldmark** is a working name: a document that folds markup out of the way while you write. Name availability and trademark clearance have not been established.

## Visual concept

**Kori**, an original manga/anime-inspired folded-paper fox, serves as the mascot. A simplified face silhouette serves as the app icon, while a mascot-and-wordmark lockup can be used in repository and product materials. The owner approved the displayed mascot, Dock icon and light/dark logo treatments for the M0 identity review.

The goal is approachable writing software: expressive but uncluttered, with crisp ink outlines and readable silhouettes. The current images have been reviewed at displayed sizes; production icon masters and legal name clearance remain separate work.

## Assets and provenance

Final generated files are stored in `assets/brand/`. The exact prompts and generation method are recorded in `assets/brand/PROMPTS.md`. Initial concepts use the built-in image generation tool. They are raster images, not editable vector masters; no third-party franchise character is intentionally used.

AI-generated artwork does not establish exclusivity or trademark clearance. A later design pass should prepare production icon sizes and vector artwork if needed. The project code and original documentation use GPL-3.0-only; the name and graphics have separate [brand terms](../assets/brand/TERMS.md).

## Concept gallery

| Mascot | App icon |
| --- | --- |
| <img src="../assets/brand/mascot.png" width="240" alt="Origami fox mascot"> | <img src="../assets/brand/app-icon.png" width="240" alt="Simplified origami fox app icon"> |

The horizontal logo is shown in the repository README. These are source concepts, not an `.icns` package or a finalized platform icon set.

Use `assets/brand/logo.png` on light backgrounds and `assets/brand/logo-dark.png` on dark backgrounds. The dark-background variant uses an ivory wordmark on an opaque dark canvas (#0D1117), avoiding transparency artifacts around the lettering. It retains the original mascot concept.

The README uses a `picture` element with `prefers-color-scheme` sources to select the appropriate asset, with the light-background logo as the fallback. See [GitHub documentation](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/quickstart-for-writing-on-github). Renderers that do not support themed images may display only the fallback.


The desktop bundle uses `assets/brand/app-icon-dock.png`: the mascot on the established teal background (palette reference `#126E71`, shared with the site). `build/appicon.png` is the Wails packaging copy; keep it synchronized when this variant changes. The transparent original remains available for About and other contexts. The generated raster is an illustrative color rendering, not a color-managed exact-value master.
