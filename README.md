# OG Studio

[![Chrome Web Store users](https://img.shields.io/chrome-web-store/users/bgbcbjlpkpmledpkkbgbhfhfjcliedpe?label=users)](https://chromewebstore.google.com/detail/og-studio/bgbcbjlpkpmledpkkbgbhfhfjcliedpe) [![Chrome Web Store version](https://img.shields.io/chrome-web-store/v/bgbcbjlpkpmledpkkbgbhfhfjcliedpe)](https://chromewebstore.google.com/detail/og-studio/bgbcbjlpkpmledpkkbgbhfhfjcliedpe)

A Chrome extension that brings back the classic **Channel analytics** and **Channel content** pages in YouTube Studio, for channels that were moved to the new layout.

![Classic Channel analytics page, shown with made-up sample data](docs/overview.png)

*Sample data, not a real channel.*

## How it works

YouTube still ships the classic pages. Which layout you get comes down to a few feature flags in Studio's page config, found by comparing the config of a channel on the old layout with one on the new layout.

OG Studio turns those flags off before Studio starts, so Studio's **own** old code runs:

- every Analytics tab, See more report and Advanced mode
- video analytics
- the classic Channel content page and its tabs

Nothing is imitated on this path, so it behaves exactly like the old page.

### Backup page

Flags can change without warning, so there is a fallback. If the flag disappears, or the classic page doesn't render within 30 seconds, OG Studio redraws Channel analytics itself from Studio's data (`extension/src/ui.js`, `tabs.js`). If that data fails too, you get normal Studio.

The Content page has no redraw. If it fails, you get YouTube's current Content page.

### Advanced mode Realtime

YouTube's current Advanced mode Realtime performance dialog is hard-coded, so no flag brings the old one back. OG Studio draws a classic-style Realtime view over it, using only the data Studio's own report has already loaded. It adds hover tooltips, time labels, a Now marker, peak and average guides, and a live insights panel (videos or sources above their usual pace, a pace estimate, and a share-of-views breakdown).

Use **New view** to switch back to YouTube's dialog, and **Classic view** to return. The choice is remembered in your browser. If the data shape changes or anything fails, the native view is left alone.

### Revenue

Studio's old code can show Revenue on channels that never earned anything. OG Studio hides it unless the channel is monetized now or has earned before, so a channel that lost monetization keeps its history.

## Install

Get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/og-studio/bgbcbjlpkpmledpkkbgbhfhfjcliedpe).

Or install it by hand: download `OG-Studio-1.1.2.zip` from [Releases](https://github.com/rishavc300/og-studio/releases), unzip it, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the folder.

## Not working?

If Studio still shows the new layout, Chrome's site access for OG Studio is probably set to **When you click the extension**, which stops it from running. Click the OG Studio icon in the toolbar (it shows a red **!** when this happens) and press **Turn on for YouTube Studio**. Or right-click the icon → *This can read and change site data* → **On studio.youtube.com**, then reload Studio.

## Project layout

| Path | What it does |
| --- | --- |
| `extension/src/early.js` | Runs first and turns the flags off |
| `extension/src/bg.js`, `extension/page/` | Toolbar popup and check that Chrome lets OG Studio run on Studio |
| `extension/src/main.js` | Revenue rule, watchdog, and starting the backup page |
| `extension/src/data.js` | Reads Studio's data for the backup page |
| `extension/src/ui.js`, `tabs.js`, `og.css` | The backup page |
| `extension/src/realtime.js` | Classic Advanced mode Realtime performance view |
| `tests/early.test.js` | Tests for `early.js`: `node tests/early.test.js` |

## Known limits

- Depends on private YouTube flags, which can change at any time.
- Tested on two channels so far, both in English.
- Advanced mode still lists an Estimated revenue column on channels that never earned.
- The backup page is English only and is close to the old page, not identical.
- The classic Realtime view is a close redraw from Studio's already-fetched data. If YouTube changes that data shape, it falls back to the native view.
- Realtime chart hover tooltips are mouse-only (no touch).
- Channel-wide Realtime does not include traffic-source or geography data, so those cards are omitted there.

## Contributing

Issues and pull requests are welcome, especially reports from other channels: monetized or not, other languages, and anything that looks different from the old layout. If the old page stops appearing, the flag names at the top of `early.js` are the first thing to check.

## Privacy

No servers, no tracking, and nothing leaves your browser except Studio's own requests. See [PRIVACY.md](PRIVACY.md).

## Disclaimer

Not affiliated with or endorsed by Google or YouTube. YouTube and YouTube Studio are trademarks of Google LLC.

## License

[MIT](LICENSE)
