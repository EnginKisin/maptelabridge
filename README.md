# MaptelaBridge

**Payload Editor, Log Viewer & Mapping Workspace**

[Open MaptelaBridge](https://maptelabridge.com/) · [English guides](https://maptelabridge.com/guides/) · [Türkçe rehberler](https://maptelabridge.com/tr/guides/)

MaptelaBridge is a browser-based tool for inspecting and editing payloads and documenting integrations. Use **Editor** for JSON, XML, IDoc, text, SQL, and logs with embedded JSON, or switch to **Mapping** to compare source and target payloads, write field mappings, and record analysis notes.

During an integration meeting, you can keep both payloads on screen and document how their fields should connect. Save the whole analysis in one Excel file, then import the same file later to continue your work.

MaptelaBridge is an analysis and documentation tool. It does not call integration APIs, run SQL, or transform business data.

![Editor with two independent payloads](docs/images/editor.png)

## Main features

- **Two independent work modes:** Editor has its own documents; Mapping has separate source and target payloads, field mappings, and analysis notes. Each mode keeps its own content while you work. The app remembers only your last mode.
- **Document editor:** Editor starts with Split view enabled for two independent documents side by side. Turn off Split view to inspect one document in a full-width editor. Each pane has its own format, validation, tree navigation, and file download. Drag the divider to resize the panes; closing Split view keeps the second document in memory.
- **Embedded JSON log viewer in Editor:** Use the Log view icon for one read-only code view with messages on separate lines and embedded JSON decoded, indented, and syntax highlighted. Field names are unrestricted. Use folding, find, selection, or Copy view to read and copy the displayed log. The original payload, exact number text, duplicate keys, and editor undo history are preserved. Incomplete input is formatted for reading without filling missing data.
- **Text comparison in Editor:** In Split view, choose Show differences to compare both payloads with removed/added lines and changed characters, synchronized scrolling, and previous/next navigation. All formats work, including invalid JSON or XML. Whitespace is included; edits update the open documents immediately.
- **Mapping editors:** View and edit Source Request and Target Request together with Monaco Editor.
- **Mapping review:** Mark each mapping as Draft, Needs clarification, or Completed; filter by review status and save the states in Excel.
- **Analysis report:** Preview the complete integration analysis and print or save a PDF with integration details, mappings, review states, notes, and both payloads.
- **Supported formats:** JSON, XML, SAP IDoc XML, Plain Text, and SQL.
- **Editor tools:** Syntax highlighting, line numbers, folding, find/replace, word wrap, copy, file loading, and formatting. Word wrap is enabled by default. In regular editors, use the word wrap icon to turn it off or back on. The comparison view wraps long lines automatically.
- **Raw payload downloads:** Download either Editor document or a Mapping source/target payload as `.json`, `.xml`, `.sql`, or `.txt` files in UTF-8, preserving the current text.
- **Payload tree:** Inspect JSON, XML, and IDoc XML fields, types, and value previews in a searchable tree. Open the selected node in the existing editor.
- **Compact layout:** Resize side-by-side editors. In Mapping, also resize or hide the analysis panel, or expand one payload editor.
- **Field Mapping:** Add, edit, delete, filter, and reorder rows. Set transformation rules, required fields, default values, and descriptions.
- **Field discovery and matching:** Browse grouped JSON/XML/IDoc fields with example values, select source–target pairs, review them, and add multiple mappings together. Inspect full field samples, reuse existing fields, or add one-sided mappings through More actions.
- **Missing-field warnings:** See which mapping paths are no longer in the payload. Your mapping rows and notes are kept.
- **Analysis Notes:** Write decisions, requirements, and open questions in a simple text area.
- **Excel import/export:** Save and restore the complete analysis with one `.xlsx` file containing four sheets.
- **Light and dark themes:** The app opens in light mode. Use the theme button to switch modes.
- **Local processing:** No backend, database, user account, or cloud storage is required.

## Technology

| Tool | Purpose |
| --- | --- |
| React and TypeScript | Application interface and data types |
| Vite | Development server and production build |
| Monaco Editor | Payload editors and editable text comparison |
| ExcelJS and JSZip | Excel import/export and text handling |
| saxes | XML field discovery in a background worker |
| Lucide React | Interface icons |
| Native CSS | Compact layout and themes |
| Vitest and Playwright | Automated tests |

The app bundles its libraries, editor workers, and fonts in the build. Editor and Mapping do not need a runtime CDN, Google Fonts, a paid API, or an AI service. The live site separately loads Cloudflare Web Analytics for website visit and performance statistics.

## Local setup

Use **Node.js 24 LTS** and npm. The `.nvmrc` file sets the Node.js version, and `package-lock.json` keeps dependency versions consistent.

Clone the repository, then start the development server:

```sh
git clone https://github.com/EnginKisin/maptelabridge.git
cd maptelabridge
npm ci
npm run dev
```

Open the address printed by Vite. It is normally `http://127.0.0.1:5173`.

### Available commands

| Command | Description |
| --- | --- |
| `npm run dev` | Generate the static guides, then start the development server |
| `npm run build` | Generate static guides and crawl files, check TypeScript, and build into `dist/` |
| `npm run preview` | Open a local server for the production build |
| `npm test` | Run the unit and Excel round-trip tests |
| `npm run test:watch` | Run unit tests again when files change |
| `npm run test:e2e` | Run browser tests against the production build |

## How to use MaptelaBridge

When you open the app, it restores your last selected work mode when browser storage is available. For example, leaving the app in **Mapping** makes the next visit open **Mapping**. If there is no saved preference, or browser storage is unavailable, it opens **Editor**. Use the mode buttons at the top to choose either workspace. A tool link from a guide can open Editor or Mapping explicitly; after opening, the mode preference works as usual.

In **Editor**, start with two blank documents side by side, with **Split view** enabled by default. Paste or load a file, choose its format, and use the formatting, validation, and tree tools to inspect it. Turn off **Split view** to use a single full-width document, without document tabs or source/target roles. **Download** saves a pane’s document; Ctrl / ⌘ + S saves the active document in its selected format. Closing the second pane keeps its content, editor history, and bookmarks until the page is closed. **Workspace options (⋯) → New document** starts over in the active pane after confirmation.

**Log view** is an optional code-style reading view in each Editor pane, independent of Code, Tree, and the other pane. Use its scroll-shaped toolbar icon after pasting a log. Messages appear on separate lines; JSON embedded in strings is expanded and indented in the same code area. Fold sections, find text, select it, or use **Copy view** to copy the complete displayed text. Copy and Download in the payload toolbar keep the original source. Return to Code to edit or format the original; Esc inside Log view returns to Code. For incomplete input, the view keeps cut markers and existing fragments without inventing missing data. Payload validation messages are hidden in Log view and shown again in Code or Tree. Editor accepts `.log`, `.jsonl`, and `.ndjson` files as Plain Text. Log inspection runs in a local worker and does not send log content to a server.

In Split view, **Show differences** opens an editable text comparison. Red marks removed content on the left; green marks added content on the right. The summary separates **change groups**, **added lines**, and **removed lines**. Two consecutive inserted lines count as one group and two added lines. Replacing one line counts as one removed line and one added line. This counts text lines in JSON, XML, IDoc XML, Plain Text, and SQL; wrapped rows do not add to the count. Use **Previous difference** and **Next difference** to move between groups. Both panes scroll together. Leading/trailing whitespace and indentation count as differences. If only line endings differ, a message explains that distinction. Edit either side directly to update the differences as you type. Both views share the same documents and undo history; Ctrl / ⌘ + S downloads the current text of the focused side, and Ctrl / ⌘ + Enter formats it. **Close comparison** returns to the regular editors with your changes, bookmarks, and tree views intact. These comparison controls are available only in Editor.

![Editable text comparison with change-group and line counts](docs/images/comparison.png)

Use **Mapping** to document an integration. It has its own source and target payloads; the standalone Editor documents are separate. Editing, clearing, importing, or saving in one mode does not change content in the other.

In Mapping:

1. Enter an integration name and the names of the Source and Target systems.
2. Paste or load a payload into each editor. Choose the correct format for each side.
3. Add mapping rows manually, or open **Fields**, choose a source field and its target, and add the matches together.
4. Review Source Field and Target Field. Add the rule, review status, required flag, default value, and description.
5. Write your decisions and open questions in **Analysis Notes**.
6. Select **Export Excel** to download the full analysis.
7. Use **Import Excel** to open a saved MaptelaBridge workbook later.

![Mapping workspace with source and target payloads](docs/images/workspace.png)

Excel import/export and analysis reports belong to Mapping. Ctrl / ⌘ + S exports the complete mapping workspace there; it downloads the active standalone document in Editor. Excel exports contain only the mapping workspace.

**Editor** starts with blank documents; **Mapping** starts with anonymous sample payloads and notes, and an empty mapping table so you can start matching fields directly. The integration and system names start empty, with **Untitled integration**, **Source System**, and **Target System** as placeholders; enter your own names directly. Click **Sample data** to clear the example and start a blank workspace. New Workspace and Clear Workspace are also available in the workspace menu.

**Save each mode separately.** The app keeps your work in memory only. Download each Editor document and export the Mapping workspace to Excel before you refresh or close the tab. Unsaved edits in either mode trigger the leave-page warning, including when you are viewing the other mode. Browser behavior can vary; make sure each download finishes and keep the files.

Before an import replaces your current work, MaptelaBridge checks the file and asks for confirmation. An invalid import does not replace the workspace.

### Reviewing and sharing an analysis

Each mapping starts as **Draft**. Use **Needs clarification** for an open question and **Completed** when the mapping decision is settled. **Filter by review status** combines with text search and the missing-fields filter. Adding a mapping clears the filters so the new row is visible. These states record your review decisions; the app does not automatically approve a mapping or execute its transformation.

Review states are included in Excel exports. When importing a MaptelaBridge workbook without a Review Status column, mappings start as Draft.

Open **Workspace options (⋯) → Analysis report / PDF** to preview a report. It includes integration and system names, all mappings regardless of table filters, review counts, analysis notes, and the complete source and target payloads. Select **Print / Save PDF**, then choose your printer or **Save as PDF** in the browser dialog. The print layout uses landscape A4 pages with wrapping text and repeated table headings.

PDF is a sharing format; use Excel to continue editing. Opening, printing, or closing a report does not change the workspace or mark it as saved. Report generation runs entirely in your browser.

### Keyboard and panel controls

Open **Shortcuts & help** from the workspace menu or the help icon to view the in-app guide. Keyboard shortcuts depend on your operating system:

| Action | Windows / Linux | Mac |
| --- | --- | --- |
| Format the active payload editor | Ctrl + Enter | ⌘ + Enter |
| Download document (Editor) / export Excel (Mapping) | Ctrl + S | ⌘ + S |
| Find text in the editor | Ctrl + F | ⌘ + F |
| Open replace in the editor | Ctrl + H | ⌘ + Option + F |
| Toggle a temporary bookmark (regular editors) | Ctrl + F2 | ⌘ + F2 |
| Next / previous bookmark (regular editors) | F2 / Shift + F2 | F2 / Shift + F2 |
| Close the top dialog or menu; unsaved matches ask for confirmation | Escape | Escape |
| Move between dialog controls | Tab / Shift + Tab | Tab / Shift + Tab |
| Activate a focused button or field group | Enter / Space | Enter / Space |

On Mac, `⌘` means Command. Format, find, and replace apply to the focused payload editor, including either side of a comparison. In Editor, save downloads only the active document; in Mapping, it exports the entire mapping workspace. Temporary-bookmark shortcuts are available in regular editors, rather than the comparison panes.

Save and format shortcuts are paused while a dialog is open. In **Fields**, use Tab / Shift + Tab to move between controls and Enter or Space to select a focused field or open/close a group. Selecting a target adds its pair to **Matches to add**; use **Add N mappings** to apply the list. Escape closes a field sample first, or asks before discarding unsaved matches when closing Fields.

| Control | Action |
| --- | --- |
| Drag a divider | Resize the editors or the bottom panel |
| Double-click a regular-editor or analysis-panel divider | Reset its position |
| Arrow keys on a focused regular-editor or analysis-panel divider | Resize with the keyboard; Home/End move to its limits |
| Double-click a mapping text cell | Open a larger text editor |

The help window also includes a **GitHub** link to the source code and **Feedback / Report an issue** to submit bugs or feature requests through GitHub Issues. Both links open in a new tab.

### Finding fields, errors, and bookmarks

A compact bar above each regular editor shows the field path at the cursor for JSON, XML, and IDoc XML. Click the path to copy it. JSON paths include the current array index (for example, `items[1].id`); XML paths retain namespace prefixes and use `@` for attributes. SQL and plain text support bookmarks but do not have structural field paths.

Use the crosshair beside a Source Field or Target Field in the mapping table to locate and highlight it in the corresponding payload. JSON `[]` paths can match multiple array items; repeated XML elements can also have multiple matches. Use the previous/next occurrence buttons to cycle through them. Invalid payloads must be fixed before structural navigation is available. Field indexing runs with discovery in a local worker and is bounded to 20 million characters, 50,000 locations, 128 levels of nesting, and 2,048 characters per field path; reaching a limit leaves manual editing available.

Click an **Invalid JSON / XML** message below an editor to focus the reported error location.

In regular editors, use the bookmark button above the code, or click an empty line-decoration area beside a line number, to toggle a temporary bookmark. Previous/next buttons cycle through bookmarks, and the clear button removes all bookmarks in that editor. Keyboard shortcuts while the editor is focused: **Ctrl / ⌘ + F2** toggles a bookmark, **F2** goes to the next, and **Shift + F2** goes to the previous. The editor context menu also includes these actions and **Copy field path**.

Bookmarks move with their lines during edits. Replacing a whole payload, formatting it, importing Excel, or opening/clearing a workspace clears temporary bookmarks. Paths, highlights, and bookmarks do not modify payload text or mark the workspace as unsaved. Bookmarks and navigation state are not saved in Excel or PDF. Existing bookmark marks remain visible during comparison, and both views share the same undo history; use the regular editor to toggle or navigate temporary bookmarks.

### Payload files and tree view

In Editor, use **Download payload** or **Download second payload** in a pane header; Ctrl / ⌘ + S downloads the active document, including while comparing. In Mapping, use **Download source payload** or **Download target payload** in a payload header. JSON uses `.json`, XML and IDoc XML use `.xml`, SQL uses `.sql`, and plain text uses `.txt`. Editor filenames use `Payload` or `Payload_right` and the local date. Mapping filenames include the integration name (or system name), source/target side, and local date. Downloads use UTF-8 without formatting or validation; existing line endings, whitespace, duplicate JSON keys, number text, and XML declarations stay as entered. If an XML declaration specifies another encoding, it is preserved as text; the downloaded bytes are still UTF-8. A raw download saves one payload. In Editor it marks only that document as saved; in Mapping it does not mark the workspace as saved. Export Excel to save the complete mapping workspace, and download Editor documents separately.

The **tree icon beside Format** switches a regular editor between code and tree view: **Payload tree view** or **Second payload tree view** in Editor, and **Source tree view** or **Target tree view** in Mapping. The other editor stays available. Click the same icon or **Code** to return without losing undo history or bookmarks. Expand or collapse branches, search field names/paths, and inspect node types and value previews. Use **Show field details** to open a raw-fragment pane when needed. Duplicate JSON keys and repeated XML siblings stay separate. Numeric previews retain the original number text. XML attributes and CDATA/text previews are included; namespace declarations remain visible in the raw editor rather than separate field nodes.

Select a node and choose **Show in editor**, double-click a node, or press **Enter** in the tree to locate that exact occurrence in the text editor. Arrow keys navigate and expand/collapse branches; Home/End move to the first/last visible node. Large trees render a window of rows so expanding many nodes does not create thousands of DOM elements at once. Raw fragment previews stop at 32,000 characters; the editor and downloads retain the complete content.

Tree view uses the same local index limits as field navigation and requires valid JSON/XML/IDoc XML. SQL and plain text keep their text editors and raw download support. Opening a tree does not change payload text or save work. Downloading an Editor document marks only that document as saved; a Mapping payload download leaves the workspace save state unchanged.

### Transformation rules

The **Transformation Rule** column records how a source value should become a target value. These rules document the intended integration behavior; MaptelaBridge saves them in Excel without executing them or changing either payload. Use **Description** to explain the condition, lookup table, formula, or other details.

| Rule | Meaning | Example |
| --- | --- | --- |
| **Direct** | Copy the value unchanged | `amount: 750` → `amount: 750` |
| **Rename** | Change the field name while keeping its value | `customerId: "C100"` → `CustomerCode: "C100"` |
| **Constant** | Assign a fixed target value | Always set `country` to `"TR"` |
| **Lookup** | Translate a value using a correspondence table | `"A"` → `"Active"`, `"P"` → `"Pending"` |
| **Conditional** | Choose a value based on a condition | Set `priority` to `"High"` when `amount > 1000` |
| **Transform** | Change the value's format or content | `"2026-11-22"` → `"22.11.2026"` |
| **Custom** | Describe special or multi-step mapping logic | Combine first and last names, then remove extra spaces |

## Field discovery

MaptelaBridge scans JSON, XML, and IDoc XML after you stop typing for about 500 ms. The scan runs in a background worker in your browser. A newer edit cancels the previous scan.

Open **Field Mapping → Fields** to match fields:

1. Browse the grouped source fields on the left and choose one. It is highlighted, and the prompt shows its full path.
2. Choose its target on the right. The pair appears immediately in **Matches to add**. Focus returns to the source search so you can select the next pair. No extra preparation button is needed.
3. Review the list. A pair's pencil button lets you choose replacement fields and **Save changes**; **Cancel edit** retains the original pair. The trash button removes a pair.
4. Choose **Add N mappings** to add the list to the mapping table in its displayed order. Selecting fields and building the list do not change the table until this step.

Each side has an independent search. Change your selected source before choosing a target, or use **Cancel selection** to start again. Target fields become selectable after choosing a source or **No source field**.

If a target has no source counterpart, choose **No source field · Constant / default** at the top of the Source list. Enter its **Default value** (or leave it empty), then select the target. Review or edit this entry in **Matches to add** alongside regular matches. Adding it to the table creates a row with an empty Source Field, the **Constant** rule, and your exact default value. This also works when the source payload is empty or cannot be scanned. It does not add a field to either payload.

Fields include a short example value. JSON examples retain the original token text, including large numbers, `-0`, empty strings, and escapes. XML/IDoc examples show element text or attribute content; mixed content is shown as a snippet. The eye button opens the full original field content in a read-only window. Arrays and repeated XML fields use the first occurrence and show how many occurrences were indexed.

Nested paths form collapsible groups such as `customer`, `customer.address`, and `items[]`. Each side has its own **Expand all** and **Collapse all** controls. Searching opens the matching groups; clearing the search restores the normal collapsed state. Editing a match reveals its selected fields. The first 100 matching fields are grouped for display, and group counts describe those displayed fields; searches and bulk add still use all discovered fields.

For example, choose `warehouseCode` and `Order.WarehouseCode`, then `region` and `Order.Region`. Review both pairs and choose **Add 2 mappings**. Each pair becomes a separate row with the usual rule, review status, required flag, default value, and description controls.

![Grouped fields with example values and matches ready to add](docs/images/fields.png)

The lists show unmapped fields by default. Fields in the current list carry an **In list** badge. **Show mapped fields** reveals fields already used in the mapping table with a **Mapped** badge. You can reuse a field with a different counterpart; the same source–target pair cannot be added twice. Duplicate checks recognize equivalent paths such as `items[0].id` and `items[].id`.

Existing mapping rows retain their analysis details. A batch is checked before any rows are added; stale fields, duplicate pairs, or exceeding the 10,000-row limit cannot cause a partial save. Closing with matches in your list asks whether to keep editing or discard them, including when using Escape or the backdrop. Choosing only a source does not create a match. Matches in the list remain temporary and are not included in Excel until added to the table.

For one-sided mappings, expand **More actions**. Choose a field in the **Source field only** or **Target field only** dropdown and use **Add field**, or choose **Add all** / **Add search results** for that side. These actions add rows to the table immediately, leaving the other side empty. The searches in the main lists also narrow these choices. The dropdown shows the first 100 matches; bulk add uses all search results. Already mapped or listed fields are excluded, and space reserved for the matching list is respected.

Discovery does not guess source-to-target matches. Adding, deleting, or reordering mapping rows does not change either payload.

### Missing and renamed fields

A mapping cell gets an amber warning when its path is missing from a valid, fully scanned payload. Click **missing** in the toolbar to show these rows.

The app keeps the row, transformation rule, required flag, default value, and description. If the field returns, its warning clears automatically. If you rename a payload field, update the old mapping path manually to keep its analysis details.

An invalid, empty, unsupported, or partly scanned payload does not cause missing-field warnings. Null values and empty JSON arrays also cannot tell the app which child fields should exist.

### Field path examples

| Format | Example | Notes |
| --- | --- | --- |
| JSON | `customer.address.city` | Nested object field |
| JSON array | `items[].materialCode` | Combines fields found across the sample items |
| JSON root array | `$[].id` | The payload itself is an array |
| JSON special keys | `["a.b"]["x[0]"]` | Keeps dots and brackets inside property names |
| XML/IDoc | `ORDERS.IDOC.E1EDP01.MATNR` | Full path, including the root element |
| XML attribute | `Order.@id` | Attribute path |
| XML namespace | `s:Order.s:Code` | Keeps the original namespace prefixes |

An existing JSON mapping such as `items[0].id` also covers the discovered path `items[].id`. Discovery checks the field structure, not a specific array position. Repeated XML elements share one field path. Namespace declarations are not suggested as fields. Paths are case-sensitive; XML review does not provide full XPath or XSD validation.

## Excel file structure

Every exported workbook has exactly four visible sheets:

| Sheet | Content |
| --- | --- |
| **Source Request** | Integration Name, Source System, Payload Format, and Source Payload |
| **Target Request** | Integration Name, Target System, Payload Format, and Target Payload |
| **Field Mapping** | No, Source Field, Target Field, Transformation Rule, Required, Default Value, Description, and Review Status |
| **Analysis Notes** | Integration Name and the complete analysis notes |

The mapping sheet has clear headers, filters, and frozen headings. The technical first row (workbook identity, version, and sheet type) and the `Part` and `Line Ending` columns are hidden by default so the workbook stays readable while MaptelaBridge can restore the analysis correctly. Integration names, system names, and payload formats remain visible.

### Keeping the original text

- Payloads and notes are saved as numbered lines. Long lines and mapping values are split into smaller parts.
- Each text part stays below Excel's 32,767-character cell limit.
- Spaces, tabs, empty lines, line endings, Turkish characters, and other Unicode text are kept.
- Export does not format or change your payload. You can also export invalid JSON or XML.
- Text starting with `=`, `+`, `-`, or `@` is stored as text, not as an Excel formula.
- Import rejects formula cells, including formulas with saved results.
- Added mappings use the same workbook format. Field suggestions and warnings are calculated again after import.

MaptelaBridge imports its own workbook format, not any Excel file. Text cells can be edited, but keep sheet names, schema headers, columns, part numbers, and row order unchanged. Adding columns or changing the structure can cause import to be rejected; a failed import leaves the open workspace unchanged. Theme, panel sizes, cursor position, filter text, and undo history are not saved in Excel.

<details>
<summary>Technical details of workbook format version 2</summary>

Row 1 in each sheet contains `MaptelaBridge`, version `2`, and the sheet type. Metadata uses `Label / Part / Text` records, aligning its hidden part numbers with the hidden payload/notes `Part` column. Version 1 workbooks are not supported.

Payloads and notes use `Line / Part / Payload Text` (or `Analysis Notes`) `/ Line Ending`. The ending codes are `LF`, `CRLF`, `CR`, and `NONE`. `CONT` means the same line continues in the next part. Long mapping values use an extra `Part` column. These records allow exact text recovery, including the final newline.

Each encoded text part is limited to 30,000 UTF-16 units. Some characters need a reversible `~hhhh` code: characters that Excel XML cannot store, CR inside a field, literal `~`, isolated surrogate characters, and literal Excel `_xHHHH_` sequences. Normal Unicode stays readable in Excel. Supplementary Unicode, such as emoji, uses XML character references inside the file to avoid character-splitting problems in the libraries.

Keep these codes if you edit the workbook by hand.

</details>

## Privacy

All payload processing happens in your browser. MaptelaBridge does not send payloads or notes to a server.

- No backend, database, accounts, authentication, or cloud storage.
- The live site uses Cloudflare Web Analytics for visits, page views, countries, referral sources, and page performance. Payloads, mappings, integration details, and notes are not included in analytics.
- No payload storage in `localStorage`, `sessionStorage`, or IndexedDB.
- Only the last work mode (`editor` or `mapping`) is stored in `localStorage`; documents, mappings, notes, and integration details stay in memory.
- Completing a page refresh discards your in-memory work; the app does not restore it for the next person using that browser. Files you downloaded and text you copied to the system clipboard are separate and are not cleared by refreshing the app.
- No remote JSON schema requests or external entity loading.
- SQL is text only and is never executed.

Libraries are downloaded during installation. A static host serves the app's files, but the app does not upload workspace content. Once the app has loaded, its analysis features need no external service. There is no service worker for offline installation.

`public/web-analytics.js` loads the Cloudflare beacon only on HTTPS visits to `maptelabridge.com` and `www.maptelabridge.com`. Local development, production previews on localhost, and other deployment hostnames do not load it. Both the app and all generated guides use this loader. The site token is a public beacon identifier, not an account API credential. Keep the Cloudflare site configured for manual JS snippet installation to avoid automatic injection as well.

Visit statistics are available in Cloudflare **Web Analytics** after publication. Visits and page views are not counts of unique people; repeat visits can be counted separately, and browser blockers can prevent measurement. Blocking analytics does not prevent the editor, mapping workspace, or guides from working.

## Formatting

JSON formatting changes spacing outside strings. It keeps large number values as written, duplicate keys, `-0`, exponent notation, and string escapes.

XML formatting is careful about text content. Format removes pasted spaces, tabs, or blank lines before an XML declaration so that `<?xml ...?>` starts the document. This applies to XML and IDoc XML in both Editor and Mapping; pasting or downloading alone does not change the text. It only adds indentation to compact XML that is safe to format. Existing whitespace inside the document, mixed text and elements, CDATA, or `xml:space` can cause the formatter to keep the remaining text as entered. DTD and entity declarations are not supported for XML parsing.

Plain Text and SQL stay as entered. The app does not convert JSON to XML or XML to JSON.

An untouched imported or file-loaded payload keeps its original line endings in workspace state. When you edit it, Monaco uses the editor model's line-ending style.

## Tests

Install the test browser once, then build and run the tests:

```sh
npx playwright install chromium
npm test
npm run build
npm run test:e2e
```

You can also set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an existing Chromium executable.

To check the guides against the development server as well as the production preview, run `E2E_SERVER_MODE=dev npm run test:e2e -- tests/e2e/seo.spec.ts`. The default browser-test server uses the production preview. The development check starts its own server instead of reusing a preview server.

Tests cover JSON/XML formatting, invalid payloads, field discovery and path grouping, exact value previews, repeated-field examples, batch matching, duplicate prevention, mapping row limits, missing-field review, Unicode, long text, formula-like content, and Excel export/import round trips. A round trip means exporting a workspace and importing it again without losing its analysis data.

Browser tests cover 1366×768 and 1920×1080 layouts, compact 820 px windows, light/dark themes, independent Editor/Mapping content and save behavior, split-view preservation, and panel sizing after comparison. Comparison checks cover all formats, live editing, undo/redo, synchronized scrolling, navigation, group/line counts, whitespace, and line endings. XML tests cover declaration-padding repair in both modes and undo. Mapping tests cover edits, source-first pairing, batch edits/removal, duplicate checks, group expansion and search, exact/full field samples, confirmation before discarding unsaved matches, file loading, clipboard copy, and real Excel downloads and imports. Guide tests check unique titles and descriptions, canonical URLs, reciprocal language alternates, every sitemap page and its local links/assets, mobile reading with JavaScript disabled, and opening the correct tool without navigating away from an existing analysis. Tests also check for browser errors and unwanted external requests in the workspace test.

Log checks cover arbitrary field names, prefixed messages, nested JSON string layers, exact large numbers and duplicate keys, readable partial formatting of incomplete input, JSONL uploads, safe syntax highlighting, full Copy view output, independent panes, and preservation of source downloads, comparison, and editor undo history. The real payload examples used during development are not included in the repository.

Local browser checks have been run with Chromium. Firefox and Safari have not yet been tested.

## Current limits

| Area | Limit |
| --- | --- |
| Log view | 2,097,152 UTF-16 units, 20,000 nodes, 64 structural levels, 4 nested JSON decoding layers, and 5,000 text/JSONL lines; larger or incomplete input stays available in Code |
| Payload file loading | 20 MB per file, read as UTF-8 |
| Excel import | 50 MB compressed; archive headers must report no more than 160 MB when expanded |
| Workspace export/import | 40 MB of serialized UTF-8 text |
| Mapping table | 10,000 rows |
| Excel sheets | 200,000 physical rows per sheet, including split parts |
| Excel processing | 120-second timeout |
| Field discovery input | 20,971,520 UTF-16 units |
| Field discovery scan | 200,000 visited nodes, 20,000 paths, and 10,000 suggested fields |
| Field discovery depth/path | 128 levels and 2,048 characters per path |
| Field discovery time | 15-second timeout |
| Field review window | Up to 100 matching suggestions shown per side; independent searches and bulk add use the full discovered lists |

When a limit is reached, the app shows a message. It does not silently shorten exported text. A partial discovery scan pauses missing-field warnings; manual mapping and Excel export are still available within their own limits. Encrypted workbooks, multipart ZIP, and ZIP64 are not supported.

The app is desktop first, with a minimum width of 820 px. It is best suited to screens of 1366×768 or larger. Large payload performance depends on device memory. Field discovery and Excel processing use background workers; syntax validation and formatting use the main browser thread. Full performance testing near all size limits has not yet been completed.

Monaco adds a large JavaScript bundle. It is included locally so the editor does not depend on a runtime CDN.

## Project structure

```text
src/
  components/
    editor/          Payload editors, log reading, tree view, and editable text comparison
    layout/          Dialogs and shared buttons
    mapping/         Mapping table and field review
    notes/           Analysis notes editor
    report/          Printable analysis report
  hooks/             Panel resizing and field discovery state
  models/            Workspace types, formats, rules, and sample data
  services/
    discovery/       Field scanning and path checks
    excel/           Workbook format, text handling, and workers
    formatting/      JSON/XML formatting
    logs/            Embedded JSON log reading, presentation, and local worker
    navigation/      Field locations, tree data, and source positions
    payload/         Raw payload download filenames and types
    validation/      Payload syntax checks
  styles/            Layout and theme styles
site/                English/Turkish guide content and shared guide styles
scripts/             Static guide and sitemap generation
tests/e2e/           Browser tests
```

`App` manages independent Editor documents and Mapping workspace data. Excel, discovery, formatting, and validation code are separate from the interface.

## Tool guides and search visibility

The app remains the home page. **Guides** in the app footer and the links in **Shortcuts & help** open a separate tab, keeping the current in-memory workspace open. The public guides have English and Turkish versions:

| Topic | English | Turkish |
| --- | --- | --- |
| Overview | `/guides/` | `/tr/guides/` |
| JSON editor and formatter | `/guides/json-editor/` | `/tr/guides/json-editor/` |
| XML / IDoc XML editor | `/guides/xml-editor/` | `/tr/guides/xml-editor/` |
| Log viewer and embedded JSON | `/guides/log-viewer/` | `/tr/guides/log-viewer/` |
| Text comparison | `/guides/payload-diff/` | `/tr/guides/payload-diff/` |
| Field mapping and Excel | `/guides/field-mapping/` | `/tr/guides/field-mapping/` |

These are static HTML pages with real examples, instructions, limitations and links to the app; they can be read without JavaScript. The workspace UI remains in English. A guide's Editor or Mapping button uses a temporary `?mode=editor` or `?mode=mapping` link to choose the requested tool. The parameter is removed once consumed. Opening a tool in the guide tab starts that tab's own workspace; payloads are never passed in URLs.

Edit guide content in [site/content.mjs](site/content.mjs) and guide styling in [site/styles.css](site/styles.css). The `predev` and `prebuild` npm hooks run [scripts/build-site.mjs](scripts/build-site.mjs), generating `public/guides/`, `public/tr/guides/`, `public/robots.txt` and `public/sitemap.xml`. These generated files are ignored by Git; the build copies them into `dist/`. Do not edit the generated files. Guide screenshots are copied from `docs/images/` during generation.

The Vite development server resolves guide directory URLs such as `/guides/` and `/tr/guides/json-editor/` to their generated `index.html` files. Missing pages return 404 instead of opening the application. After changing Vite configuration, let the dev server restart or restart `npm run dev` manually.

The home page has a descriptive JSON/XML editor, log viewer, diff and mapping title, a canonical URL, sharing metadata, and WebSite/WebApplication structured data. Guides have their own titles/descriptions, canonical URLs, English/Turkish `hreflang` alternates and breadcrumb data. The existing Google verification tag is retained. The root sitemap lists the app and all guide URLs; `robots.txt` points to it and allows crawling of the site and its assets. Guides use the same production-only Cloudflare Web Analytics loader as the app; workspace content is not included in analytics.

After publishing, submit **https://maptelabridge.com/sitemap.xml** in Search Console's **Sitemaps** report. Inspect the updated home page and a few guide URLs, and request indexing when appropriate. These changes help describe and discover the site; they do not guarantee indexing, rankings, a particular snippet or a rich result. Follow Google's [JavaScript SEO guidance](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) and [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

For a fork or a different production domain, update `site.origin` in `site/content.mjs` and the home-page URLs/structured data in `index.html` before publishing, along with the Pages/DNS settings described below.

## Static hosting and GitHub Pages

The production app is available at **https://maptelabridge.com/**. The custom-domain setup is documented below.

[The deployment workflow](.github/workflows/deploy.yml) publishes every push to `main`. It installs dependencies with `npm ci`, runs the unit tests, generates the static guides and crawl files, builds the app with `VITE_BASE_PATH=./`, and deploys `dist/` to GitHub Pages. Relative asset paths support both the custom-domain root and the original GitHub Pages project path during the transition. A failed test or build stops the deployment.

The uploaded Pages artifact uses `github-pages-<run ID>-<attempt>` as its name, and deployment selects that same name. Re-running the job creates a new artifact name so artifacts retained from earlier attempts do not cause duplicate-name deployment errors. After changing the workflow, push the change or start a new workflow run from `main`; re-running an older run uses its original workflow.

In the repository's **Settings → Pages**, the deployment source is **GitHub Actions**. You can follow deployments or run the workflow manually from [Actions](https://github.com/EnginKisin/maptelabridge/actions/workflows/deploy.yml).

### Custom domain on Cloudflare

1. Deploy the relative-path build above.
2. In the repository's **Settings → Pages → Custom domain**, save `maptelabridge.com` before pointing DNS to GitHub Pages. This project uses a custom Actions workflow, so a repository `CNAME` file is not required and would be ignored.
3. In Cloudflare, open **maptelabridge.com → DNS → Records** and add these records with **DNS only** (gray cloud) and **TTL: Auto**:

   | Type | Name | Content |
   | --- | --- | --- |
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | CNAME | `www` | `enginkisin.github.io` |

   Replace any conflicting parking/default A, AAAA, or CNAME records for these same names; retain unrelated records such as email and verification records. The `www` target is the hostname only, without a protocol or repository path.
4. Wait for the GitHub Pages DNS check and HTTPS certificate, then enable **Enforce HTTPS**. DNS propagation and HTTPS availability can take up to 24 hours. GitHub Pages redirects the configured `www` variant to the primary domain.
5. Check that `https://maptelabridge.com/` loads the editors and that `https://www.maptelabridge.com/` redirects correctly. Add the new address to Google Search Console separately; the original URL-prefix property does not cover the custom domain.

GitHub also recommends [verifying domain ownership in your account settings](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages). Follow the current [GitHub Pages domain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) and [Cloudflare DNS instructions](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/) if dashboard labels change.

### Local preview and other hosts

To preview the same build locally:

```sh
VITE_BASE_PATH=./ npm run build
npm run preview
```

Open `http://127.0.0.1:4173/`. Workers, fonts, and other required files are included in the build. The app has no routes that need special server rewrite rules.

For another static host, run `npm run build` and publish the contents of `dist/`. The default Vite base path is `./`; set `VITE_BASE_PATH` if the host requires a different path. If you fork or rename the repository, update the custom-domain settings, DNS targets, and live links in this README.

Before a release, check the hosted address to make sure the editors load and Excel import/export works. See the [Vite static deployment guide](https://vite.dev/guide/static-deploy) for hosting instructions.

## Possible future improvements

- More payload formats.
- More checks for mapping rules and required fields.
- More documentation export options.
- Optional field creation in a payload, with a preview and user confirmation.

The current version does not include automatic source-to-target matching, payload changes from table edits, API testing, live collaboration, cloud sharing, user accounts, or AI suggestions.

## License

MaptelaBridge is licensed under the [MIT License](LICENSE). You can use, change, and share it, including for commercial use, while keeping the license and copyright notice. Third-party libraries keep their own licenses; see [Third-party notices](public/THIRD_PARTY_NOTICES.txt).
