# crontab.echovalue.dev

Minimal client-side cron expression parser and explainer.

It parses classic 5-field cron expressions, supports shortcuts such as `@daily`, renders a plain-language description, and previews the next runs directly in the browser. The editor starts at `*/5 * * * *` and refreshes the countdown and upcoming runs automatically.

## Stack

- HTML
- CSS
- Vanilla JavaScript

## Local development

Serve the directory as a static site.

```sh
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

## Notes

- No build step
- No backend
- No JavaScript dependencies; fonts and icons load from Google Fonts and cdnjs
- Parsing and preview logic run client-side
- `cron.mjs` contains the cron engine; `app.js` renders its results using native browser modules. `editor.mjs` handles the visual builder and shared links
- Serve over HTTP(S), as above; opening `index.html` directly via `file://` does not support module loading

## Schedule semantics

- Five fields, numeric lists/ranges/steps, three-letter month/weekday names and the documented macros
- Sunday is both 0 and 7; range steps are expanded before normalizing Sunday
- Following Cronie, restricted day-of-month and weekday fields use OR. When either field starts with `*` (including `*/n`), their matches use AND
- Steps select values within a field, not a continuous elapsed-time interval; single-value steps extend through that field's maximum
- Preview uses the browser's time zone by default. Choose UTC or an IANA zone to interpret the expression in that zone. Nonexistent local times are skipped and repeated local times are shown twice with their offsets; the actual scheduler's DST policy may differ
- Preview searches for five runs within 32 years, skipping incompatible calendar days/months. Empty or partial previews include a notice; syntactic validity does not guarantee a possible calendar date

## Editor and links

- Open **Build a schedule** to set individual fields. Editing a macro through the builder expands it into its five fields. Lists and ranges entered in the text editor are preserved when other fields change.
- **Copy** copies the expression. **Copy link** includes the expression and the selected time zone in the URL fragment, e.g. `/#cron=0+9+*+*+MON-FRI&tz=Europe%2FRome`. Anyone with the URL can read those values.
- Guide links omit the zone to use the reader's local time. If a browser does not recognize a linked zone, the preview falls back to UTC with a warning.
- The static schedule guides link directly to the prefilled editor. Serve their directories alongside the root files, including `robots.txt` and `sitemap.xml`.

## Search and sharing

- Each guide has a canonical directory URL, links to two related guides and two examples that open the parser. Add new guides to the home page and `sitemap.xml` together.
- The home page and each guide use their own 1200 × 630 `og-image.png` for social previews. Render `og-image.svg` at its original size for the home page. For guides, use the same layout with the guide label and its primary cron expression.
- Keep the home page FAQ text in sync with the JSON-LD. The tests check structured data, social images and internal links locally.

## Tests

With Node.js 22 or newer, run the dependency-free regression suite:

```sh
node --test test/*.test.mjs
```

Tests cover malformed syntax, weekday ranges, day-field combinations, descriptions,
annual/leap-year schedules, impossible dates, time zone changes, both daylight-saving transitions and shared links.

## License

MIT
