# SYLVA · mori-nora

A personal commonplace book built with Astro 6. Published entries live in Markdown. The site needs no database server, API keys or sign-in.

## Add an entry on your phone

Tap the small asteroid symbol (a six-rayed star above a circle) between the engraving and Recent Excerpts on the homepage. Its accessible name is “New entry”. Choose Excerpt, Reflection, Reading record or Curiosity. You can also add an entry from its section.

Select **Save on this device**. The first save records your local date, time and UTC offset. Editing preserves that timestamp. Open an entry marked Local to edit it, export a Markdown copy or delete it.

Local entries use IndexedDB in your current browser at the current site address. They are visible to anyone using that browser profile. They are not synced or published. The preview and the public site have separate storage. Export important entries before switching addresses, clearing browser data or changing devices. Private browsing and storage eviction can cause data loss.

## Write in Markdown

Use Markdown in the body of any entry, including translations and personal annotations. Choose **Preview** next to a field to check its formatting. Choose **Write** to resume editing. Saving from preview keeps the Markdown source. Titles, authors, tags and other catalogue fields remain plain text.

- Use **two asterisks** for bold, *one* for italics, and two tildes for strikethrough.
- Start a line with `## ` for a heading, `> ` for a quotation, `- ` for a list or `1. ` for a numbered list.
- Use `[label](https://example.org)` for links. Tables, task lists and fenced code are supported.
- Leave a blank line between paragraphs. End a line with two spaces for a deliberate line break.

Previews, complete local records and static reading pages share the same Markdown renderer. Raw HTML is displayed as text. Markdown images with remote URLs can load from those sites. Archive summaries use plain text so nested links do not interfere with opening an entry. Export preserves Markdown in the body and in the translation and annotation fields.

## Edit and restore excerpts

In Commonplace, choose **New excerpt** above the search box or on a reading page. **Edit** below an excerpt opens its existing fields. Save changes to keep the original collection date. An excerpt with an unknown original date stays undated.

**Delete** moves the excerpt to **Recently deleted** at the bottom of Commonplace after confirmation. **Restore** brings it back with its edits. Local-only excerpts also have a **Delete forever** option that cannot be undone.

For excerpts included with the site, edits and deletions apply to this browser only. **Revert to original** discards a local revision and restores the archived text. To apply a revision to the public source, export the edited Markdown, review it and replace the matching file in src/content/excerpts/ before rebuilding. Sharing a reading URL does not share local changes.

## Local preview

Install Node.js 24 with npm. In the project directory run:

~~~sh
npm ci
npm run dev
~~~

Open the URL shown in your terminal. To test the production output, stop the development server and run:

~~~sh
npm run build
npm run preview
~~~

Serve the generated dist/ directory over HTTP. Paths are relative to the site root.

## Maintain the archive

1. Choose **Export Markdown** in an entry. Place exported excerpts in src/content/excerpts/ and all other exports in src/content/notes/. Alternatively copy [the excerpt template](templates/excerpt.md) into src/content/excerpts/.
2. Use a unique lowercase filename with hyphens. Keep it stable when editing to preserve the excerpt URL. Edit the UTF-8 Markdown source directly. The text between the first two lines of three hyphens is YAML. Keep multi-line text indented and quote dates and values containing punctuation.
3. Put the quotation in the body. Set language to a language code such as en, category to a name in src/garden.ts and tags to a list of strings or []. Add categories in src/garden.ts. The filters and validation use the same list.
4. Set collected to a quoted YYYY-MM-DD date, or null for an unknown date. Exported files also include createdAt with the local time and UTC offset. Author, work, reference, translation, translationLanguage and annotation are optional. Remove unused fields.
5. Build and review the result. The next build automatically includes new files. An empty notes collection can produce an informational warning before the first note is added. A local entry and its published copy may appear together. Only remove your local copy after verifying the archive and backup.

Published files and annotations are public on GitHub Pages. Check exported content, links and Markdown formatting before publishing. Keep private material out of the repository and its history.

## Appearance

Edit the light and dark custom properties at the top of src/styles/site.css. The primary action uses --olive. Text uses --ink and --muted. Page, reading, dialog and input backgrounds use --paper, --surface, --modal and --input. Dark mode reserves --plum for literary emphasis and --light-olive for interactions. Markdown styling is in src/styles/markdown.css. The botanical mark lives in public/sprig.svg. The inline asteroid symbol is in src/pages/index.astro. The landscape is an original generated engraving-style illustration.

Navigation and controls prefer the device’s Avenir or Avenir Next, with Mulish bundled as a fallback. Cormorant Garamond, EB Garamond and Mulish are served locally. Font licenses are in public/licenses/. The interface is English. Entries may contain text in other languages.

## Motion

The eclipse uses a native view transition and falls back to a short fade. Native document transitions keep URLs and browser history intact. Unsupported browsers use a simple arrival. The editor uses the native dialog, CSS and short-lived Web Animations. Motion follows the system preference for reduced motion. Timing and easing live in src/styles/motion.css.

For the optional browser tests, install Python Playwright and its browser binaries. Start the production preview, then run the following command with the correct local URL.

~~~sh
SYLVA_URL=http://127.0.0.1:4321/ python3 tests/motion.py
~~~

## Waymarks

Vocabulary lives in `src/waymarks/lessons/YYYY-MM-DD.md`. Use the existing three-column Markdown table as a template. Keep one term per line in study order. The second table is optional bonus vocabulary. The date picker uses the filenames and starts on the newest date.

IELTS Listening lives in the published HTML on main. After the Astro build, run the study builder against a **current** main checkout to include Waymarks in the preview. The builder replaces only the marked study blocks in a copy and leaves the listening article intact.

~~~sh
npm run build
node src/waymarks/build.mjs ../main/waymarks/index.html
npm run preview
~~~

Check both tabs, the listening bookmarks and the individual reveal buttons. For a vocabulary-only release, copy just `dist/waymarks/index.html` to main. If main has moved, rebuild from its latest copy before publishing.

## GitHub Pages

The live site is https://mori-nora.github.io/. GitHub Pages publishes the root of main. This source branch contains the Astro project. Changes on source alone do not update the live site.

1. Edit the source branch and run npm ci and npm run build. Preview locally and check mobile and desktop interactions.
2. After review, copy the contents of dist/ to the root of a separate checkout of main. Include all assets under _astro and keep .nojekyll at the root. Preserve README.md and unrelated files. Follow the Waymarks steps above for changes to vocabulary. Otherwise preserve waymarks/index.html and the assets it references, and check that /library/#listening still redirects to /waymarks/#listening. Remove outdated generated files only after checking them against the previous build.
3. Commit and push the reviewed files to main. Do not merge the source branch into main. Check the Pages deployment and verify the homepage and /commonplace/ on the live site. The workflow template is an inactive example for an alternative deployment setup.

## Working with Codex

Attach the exported files or grant repository access. Ask Codex to inspect the latest version, preserve wording and dates, import entries, build and test mobile layouts, search and theme switching. Request a private preview and explicitly state whether pushing or publication is approved.
