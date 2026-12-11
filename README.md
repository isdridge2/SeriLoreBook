# Seri Usami's Search — Lore Book

An interactive detective pinboard and character lore book. Character cards, clues, and notes hang on a dark corkboard connected by red string—click any card to highlight its connections and read its typed case file.

**Live site:** https://isdridge2.github.io/SeriLoreBook/

## Project Structure

```text
SeriLoreBook/
├── .nojekyll
├── README.md
├── index.html
├── assets/
│   └── images/
│       ├── char1.png
│       ├── char2.png
│       ├── char3.png
│       ├── char4.png
│       └── seri.png
├── css/
│   └── styles.css
└── js/
    ├── art.js
    ├── lore.js
    └── app.js
```

## Editing the Lore

- **Characters, clues, and connections:** Edit `NODES` and `EDGES` in [`js/lore.js`](js/lore.js).
- **Portraits and photos:** Drop new images into [`assets/images/`](assets/images/) and reference them with relative paths (for example, `'assets/images/seri.png'`).
- **Styling:** Update [`css/styles.css`](css/styles.css).

## GitHub Pages

1. Open **Settings → Pages** in the repository.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
