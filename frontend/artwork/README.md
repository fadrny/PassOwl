# Artwork

The visual identity prints old engravings and photographs of classical sculpture in one ink, plus gold as a second plate. `plates.py` turns the museum scans into the files in `static/print`.

| Plate               | Used for                   | Original                                                                                                                                                   |
| ------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `owl*` (coin)       | Home page, the open vault  | Athenian tetradrachm with Athena's owl, 480–449 BCE. [Cleveland Museum of Art, 1920.267.b](https://www.clevelandart.org/art/1920.267.b)                    |
| `owl*` (star chart) | Home page                  | Albrecht Dürer, _The Celestial Globe, Southern Hemisphere_, 1515. [The Metropolitan Museum of Art](https://www.metmuseum.org/art/collection/search/358367) |
| `medusa`            | Login and the locked vault | Antonio Canova, _Head of Medusa_, 1806–07. [The Metropolitan Museum of Art](https://www.metmuseum.org/art/collection/search/204759)                        |
| `athena*`           | Registration and recovery  | Jan Saenredam after Hendrick Goltzius, _Pallas Athena_, c. 1595. [Cleveland Museum of Art, 1993.205.1](https://www.clevelandart.org/art/1993.205.1)        |

Both museums release these images under CC0, so they can be used and changed without permission.

A plate holds only the shape. It is used as a CSS mask and the ink comes from the theme (`Plate.svelte`), which is why the light theme can print dark on paper and the dark theme light on a night sky. The headings use [Handjet](https://github.com/googlefonts/handjet), whose letters are built from dots (OFL).

```bash
python -m venv .venv
.venv/Scripts/pip install pillow numpy   # .venv/bin/pip outside Windows
python plates.py
```
