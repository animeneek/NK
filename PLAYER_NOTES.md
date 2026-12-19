# Player configuration notes

- Detail-page posters now fill their portrait frame using `object-fit: cover`.
- The watch page keeps the in-app player and removes the extra “Open player directly” control.
- STMP language switching supports optional per-entry fields: `subStreamUrl` / `dubStreamUrl`, `subUrl` / `dubUrl`, or `streams: { "sub": "...", "dub": "..." }`. STMP entries that only contain `streamUrl` remain compatible and will use that same URL for both selected language states; a distinct dub stream must be supplied by the STMP mapping to actually change audio tracks.
