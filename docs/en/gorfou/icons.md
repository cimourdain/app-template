# Application icons

The three flavors' icons are drawn by `gorfou/tools/icon-generator/`, a command-line tool of its
own (its own crate, outside the repository's Cargo workspace). The icons are the application
folder's, in its `resources/` (`app/resources/` here). To change the text or a color of an icon:

1. Edit `app/resources/app-icons.toml`.
2. Run `make icons`.
3. Commit the files it changed: the SVGs in `app/resources/` and the files in
   `app/resources/icons-<flavor>/`.

Don't edit the generated files by hand. `make icons` does this for each flavor:

1. Runs the utility with `--config app/resources/app-icons.toml`, which writes each flavor's SVG in
   `app/resources/`.
2. Runs `pnpm tauri icon` on the SVG, into a scratch folder under
   `gorfou/tools/icon-generator/target/`. `tauri icon` writes more files than the configs use, and
   writes the entries of `icon.icns` in a random order.
3. Runs `node gorfou/scripts/sort-icns.mjs` on `icon.icns`, which sorts its entries by type, so
   that an unchanged icon gives an unchanged file.
4. Copies `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.icns` and `icon.ico` into
   `app/resources/icons-<flavor>/`, which the application's Tauri configuration names.

## Values file

`app/resources/app-icons.toml` holds the values the flavors share at its top level, and one
`[flavors.<name>]` table per flavor:

```toml
text = "🚀"

[flavors.release]
output = "app-icon.svg"
background-style = "color: #ca9ee6"
```

| Key                | Where                   | Default                                           | Example                               |
| ------------------ | ----------------------- | ------------------------------------------------- | ------------------------------------- |
| `text`             | Shared or per flavor    | `🚀`                                              | `text = "🛸"`                         |
| `image-style`      | Shared or per flavor    | `color: transparent; border-radius: 25%`          | `image-style = "color: #303446"`      |
| `background`       | Shared or per flavor    | `true` (the text background is drawn)             | `background = false`                  |
| `background-style` | Shared or per flavor    | `color: #ca9ee6; border-radius: 25%; padding: 0`  | `background-style = "color: #a6d189"` |
| `text-style`       | Shared or per flavor    | `color: white; font-weight: bold; padding: 12.5%` | `text-style = "color: #303446"`       |
| `output`           | Required in each flavor | None: the file, relative to the values file       | `output = "app-icon-dev.svg"`         |

The shipped values set `background-style` for each flavor, so the text background is light purple
for release, green for local and peach for dev. A flavor's key replaces the shared one as a whole:
two styles are not merged declaration by declaration. A flavor with `background = false` ignores a
shared `background-style`. A `background-style` of a flavor whose background is disabled (by the
flavor or by the shared `background = false`) is an error, and so is a shared `background-style`
with a shared `background = false`. The whole file is
checked before any icon is written: an unknown key, a missing `output`, two flavors with the same
`output` or an invalid style write nothing.

## Example: your application's icons

In a project set up as `reading-list` (here `reading-list/` is the application folder), with its
dependencies installed, replace `reading-list/resources/app-icons.toml` with:

```toml
text = "📚"

# Light blue for release.
[flavors.release]
output = "app-icon.svg"
background-style = "color: #8caaee"

[flavors.local]
output = "app-icon-local.svg"
background-style = "color: #a6d189"

# A round red tile with letters, to tell a development window apart.
[flavors.dev]
output = "app-icon-dev.svg"
text = "DEV"
background-style = "color: #e78284; border-radius: 50%"
text-style = "color: #303446; font-weight: bold; padding: 12.5%"
```

Then draw them and commit:

```sh
make icons
git add reading-list/resources
git commit -m "feat: new application icons"
```

It rewrites the three SVGs and the files of `icons-release/`, `icons-local/` and `icons-dev/`. The
first run also downloads the [fonts](#fonts) and compiles the utility, so it takes longer. The
`128x128.png` of release, local and dev then look like this:

![Three application icons: a stack of books on a light blue tile, the same on a green tile, and the letters DEV on a round red tile](./images/icons-values-file.png)

## Arguments

Without `--config`, the utility draws one icon from its arguments. Run it with
`cargo run --release --manifest-path gorfou/tools/icon-generator/Cargo.toml -- <arguments>`:

| Argument                   | Default                                                                                                         | Example                                 |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `--output <FILE>`          | None: required, unless `--config` is given. The file ends in `.svg` or `.png`.                                  | `--output icon.png`                     |
| `--config <FILE>`          | None. Writes every flavor of the values file. It can't be combined with the arguments below or with `--output`. | `--config app/resources/app-icons.toml` |
| `--image-style <CSS>`      | `color: transparent; border-radius: 25%`                                                                        | `--image-style "color: #303446"`        |
| `--background-style <CSS>` | `color: #ca9ee6; border-radius: 25%; padding: 0`                                                                | `--background-style "color: #a6d189"`   |
| `--no-background`          | The text background is drawn. Conflicts with `--background-style`.                                              | `--no-background`                       |
| `--text <TEXT>`            | `🚀`                                                                                                            | `--text "🛸"`                           |
| `--text-style <CSS>`       | `color: white; font-weight: bold; padding: 12.5%`                                                               | `--text-style "color: #303446"`         |
| `--size <PIXELS>`          | `1024`, from 1 to 16384. Only applies to a PNG; an SVG ignores it with a warning.                               | `--size 512`                            |

The styles are CSS declarations separated by `;`. Each one takes:

- `image-style`: `color` and `border-radius`, for the image layer, which fills the whole icon.
- `background-style`: `color`, `border-radius` and `padding`, for the text background, a tile.
- `text-style`: `color`, `font-weight` (`normal` or `bold`) and `padding`, for the text.

A color takes any CSS notation (`#rrggbb`, `rgb()`, names such as `white`). A length is `0`, a
number of pixels (`8px`) or a percentage of the side of the box it applies to (`12.5%`). Declarations
can be left out, and a property that is repeated or unknown is an error. The text's padding must
leave room for the text: less than half the side of its box.

The utility's `--help` lists these arguments and their defaults.

## How the text is fitted

- The text is one line of characters and emojis. A line break, or a text that is empty or only
  whitespace, is an error.
- Each grapheme cluster (an emoji with its modifiers and joiners counts as one) is drawn by the
  first font that can draw it: Noto Sans for the letters, Noto Color Emoji for the emojis. A cluster
  with U+FE0F (the emoji variation selector) is drawn by Noto Color Emoji when it can. A character
  that neither font has is an error, naming its code point (for example `U+E000`).
- Consecutive clusters drawn by the same font are laid out together. Letters take the text's
  color; emojis keep their own colors.
- The text is scaled so that its ink (the drawn outlines, not the line box) fits in the tile minus
  its padding, by the larger of the ink's width and height, and is centered on the tile.
- Without a text background, the tile is the whole icon.

## Fonts

The utility draws with three files and never reads a system font: Noto Sans v2.015 (Regular and
Bold) and Noto Color Emoji (COLRv1, Unicode 18), all under the SIL Open Font License 1.1.

The repository doesn't carry them. `make icon-fonts` downloads them into
`gorfou/tools/icon-generator/.fonts/` (gitignored) and checks their SHA-256, so every machine
draws the same icons; `make icons` and `make tests` run it first. It needs the network only when a
file is missing or altered. `ICON_FONTS_DIR` points both the download and the utility to another
folder. Their addresses are in `gorfou/scripts/fetch-icon-fonts.mjs`.

## Logs

The utility logs one line per record on the standard error. Its level is `info` by default. Set
`LOG_LEVEL` to change it, to `error`, `warn`, `info`, `debug` or `verbose` (the most detailed,
also written `trace`), for example `LOG_LEVEL=debug make icons`. An unknown name logs a warning and
keeps `info`.

## Known limitations

- **Flags show a grey shading box.** `usvg`, the SVG library the utility draws with, ignores the
  Porter-Duff composite modes that Noto Color Emoji's COLRv1 flags use, so the wavy shape of a flag
  is surrounded by a grey rectangle. The other emojis tested (faces, hands, objects, joined
  sequences) render correctly.
- **An emoji with a faded edge may sit a few pixels off-center.** 🛸 is an example.
