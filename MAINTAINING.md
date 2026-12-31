# Maintaining this site

Plain HTML, CSS and a little JavaScript. No build step. Changes are previewed first and pushed only after Jared approves.

## The Research page timeline

`timeline.js` draws the chart at the bottom of `research.html` from the entries on that page. Nothing is typed into the chart itself.

### Ongoing projects (keys o.1, o.2, ...)

The chart reads the visible role line under the title. Keep this exact shape:

    Lead researcher · Nov 2026 to present
    Lead researcher · Jan 2026 to Apr 2026

Three-letter month, four-digit year, the word "to". Any other wording (for example "Since Nov 2026") drops the project from the chart.

List the projects in order of start date and number them in that order. The chart follows the list order.

### Publications (keys p.1, n.1, ...)

Add three attributes to the publication's `<li>`, each written as `YYYY-MM`:

- `data-start` and `data-end`: the months the work on it began and ended
- `data-date`: the month it was published or presented (draws the ring)

Optional: `data-also` for later stretches of work on the same piece, written as `YYYY-MM/YYYY-MM` and separated by commas (for example `data-also="2026-08/2026-09"`). Each stretch is drawn as its own line, joined by dotted connectors.

Also optional: `data-role` (shown in the hover card) and `data-project` (a shorter title for the hover card).

A publication without `data-start` and `data-end` is left off the chart.

### Grouping

A publication is drawn under a project when that project's description links to it, as in `[<a href="#p2">p.2</a>]`. Publications that no project links to appear under "Other publications".

### Things the chart does by itself

- Opens in a short view: projects only, with each linked publication as a labelled ring on its project's bar. "Show full timeline" adds a line for every publication and the "Other publications" group.
- Ends ongoing bars at today and draws a "Today" line.
- Shows at most the most recent eight quarters. Older work fades in from the left edge or drops off. A project that began before the window shows its start month under its key.
- Hides itself if JavaScript is off. The lists above it carry the same information.

### Checking

Entries the chart cannot place are named in the browser console, and shown under the chart in the preview build. Check for that message after adding an entry.

## Cache

When `style.css` or `timeline.js` changes, bump the `?v=` value where the pages load them so returning visitors get the new file.

## Page-to-page motion

`pagemove.js` (loaded in the `<head>` of every page) records which way the visitor is moving along the top bar, and `style.css` sweeps a soft diagonal edge across the content that way. The page order lives in one line at the top of `pagemove.js`:

    var ORDER = ['index', 'research', 'projects'];

When a page is added to the top bar, add its file name there in the same left-to-right position.
