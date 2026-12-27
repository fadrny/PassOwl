# Artwork

The visual identity prints old engravings and classical sculpture in one ink, plus gold as a second plate. `plates.py` turns the originals into the files in `static/print`.

## Museum pieces

| Plate                    | Used for                       | Original                                                                                                                                                                                                                        |
| ------------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `owl*` (coin)            | Home page                      | Athenian tetradrachm with Athena's owl, 480–449 BCE. [Cleveland Museum of Art, 1920.267.b](https://www.clevelandart.org/art/1920.267.b)                                                                                         |
| `sky-south`, `sky-north` | Home page, one of them a visit | Albrecht Dürer, _The Celestial Map_, 1515, [Southern](https://www.metmuseum.org/art/collection/search/358367) and [Northern Hemisphere](https://www.metmuseum.org/art/collection/search/358366). The Metropolitan Museum of Art |
| `medusa*`                | Login and the locked vault     | Antonio Canova, _Head of Medusa_, 1806–07. [The Metropolitan Museum of Art](https://www.metmuseum.org/art/collection/search/204759)                                                                                             |
| `athena*`                | Registration and recovery      | Jan Saenredam after Hendrick Goltzius, _Pallas Athena_, c. 1595. [Cleveland Museum of Art, 1993.205.1](https://www.clevelandart.org/art/1993.205.1)                                                                             |

Both museums release these images under CC0, so they can be used and changed without permission.

## Generated pieces

These do not exist in any museum. They were made in Adobe Firefly in December 2026 (pictures with its Gemini Nano Banana 2.1 model, scenes with Kling 4.0 Flash), and the app says so in their captions. Smaller copies of the originals are in `originals`.

| Plate                                      | Used for                                             |
| ------------------------------------------ | ---------------------------------------------------- |
| `argus*`, `janus*`, `cerberus*`, `sphinx*` | Login and the locked vault, taking turns with Medusa |
| `urania*`, `nyx*`                          | Registration and recovery, taking turns with Athena  |
| `key`, `padlock`, `tablet`, `scroll`, …    | Empty lists, "nothing found" and the error page      |

## How it prints

A plate holds only the shape. It is used as a CSS mask and the ink comes from the theme (`Plate.svelte`), which is why the light theme can print dark on paper and the dark theme light on a night sky. The headings use [Handjet](https://github.com/googlefonts/handjet), whose letters are built from dots (OFL).

The guards at the door also move. Each has a small grey video, and the browser turns every frame into dots itself (`src/lib/living.ts`), so even moving pictures are printed in the ink of the theme. Medusa's snakes and the wind around Athena are the museum scans, bent a little by `plates.py`. Nothing moves for people who ask their system for less motion, and anyone can stop it with one button. `src/lib/gallery.ts` picks the picture and never the same one twice in a row.

```bash
python -m venv .venv
.venv/Scripts/pip install pillow numpy   # .venv/bin/pip outside Windows
python plates.py                         # needs ffmpeg for the moving pictures
python plates.py argus objects           # only some of them
```
