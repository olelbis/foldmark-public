# Generation prompts

Method: built-in `image_gen` tool. Date: 2026-10-23.

All outputs are initial raster concepts. The mascot is the identity reference for the icon and wordmark; both were generated from the mascot image. Transparent backgrounds were requested for all three assets.

## Mascot — `mascot.png`

Use case: logo-brand. Create a polished original anime/manga-inspired mascot logo for Foldmark, a friendly free visual Markdown writing app. Subject: a small expressive origami fox made from folded ivory paper, with inky dark ear tips, a curled folded-paper tail and bright intelligent eyes, holding a small fountain pen. Charming chibi anime proportions, confident friendly expression, crisp expressive ink contours, restrained cel shading, clean graphic silhouette. Accent colors: teal and a tiny warm coral detail, paper ivory and deep ink navy. Full body mascot, centered, generously padded, all parts inside the canvas, isolated on truly transparent background. Professional software brand illustration, distinctive and simple enough to become an app identity, not a busy anime scene. No lettering, no words, no watermark, no checkerboard painted into image. Original character; no existing franchise likeness.

## App icon — `app-icon.png`

undefined

## Logo — `logo.png`

undefined

## Dark-background logo — `logo-dark.png`

Method: built-in `image_gen` editing from `logo.png`. The selected result uses an opaque dark background. Two transparent exploratory variants were rejected because of lettering artifacts and are not included in the project.

Use case: precise-object-edit. Using the original Foldmark logo image as edit target, make the dark-background version. Preserve the exact fox mascot, the same horizontal layout, font and word 'Foldmark'. Set a fully OPAQUE uniform solid dark background color #0D1117 across the entire canvas, and change all wordmark letters to flat solid warm ivory #F5F1E8 with smooth crisp edges. NO transparency anywhere. No distressed texture, no speckles, no decorative outlines, no shadows or glow. All counters and space between letters show the same solid dark background. Clean professional software wordmark. Same wide aspect ratio and generous padding. The sole intended differences from the original are the opaque dark background and ivory lettering.


## Dock icon — `app-icon-dock.png`

2026-10-24. Built-in `image_gen` edit of `app-icon.png`, requested by the owner for the macOS Dock. The original transparent asset is retained. Copied to `build/appicon.png` as the Wails packaging input.

Use case: precise-object-edit. Asset type: existing Foldmark macOS Dock app icon, square PNG. Edit this exact original origami anime fox mascot icon. Change ONLY the transparent/background area into an opaque flat solid teal green #126E71, from the project's established palette. Preserve the original fox face, ears, shape, expression, colors, outlines, paper facets, exact placement and proportions. Keep all artwork intact, no redesign, no new elements, no text, no gradients, no shadows, no rounded border. Full square background in #126E71. This is a minimal background replacement of the supplied icon, not a newly invented logo.
