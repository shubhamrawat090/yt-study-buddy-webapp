# Markdown notes preview

## What will change
- Add a compact **Text / Preview** switch above generated or opened notes.
- Keep **Text** as the editable textarea.
- Render **Preview** as formatted Markdown with headings, lists, emphasis, links, quotes, tables, and fenced code blocks.
- Preserve the same note content while switching views; saving and `.md` export continue unchanged.

## Technical details
- Use a safe React Markdown renderer rather than injecting HTML.
- Style the preview with the existing dark navy/red design tokens and make long code blocks scroll within the panel.
- Verify switching, editing, opening saved notes, saving, and exporting still work.
