# Styles and themes

- [index.scss](../index.scss) defines shared color variables and loads partials with `meta.load-css`. Check load order when adding a partial or changing a selector shared by several views.
- Trace colors through [theme.js](../services/theme.js) and [Theme.jsx](../components/settings/Theme.jsx). For new customizable colors, check defaults, saved values and theme import and export.
- Check gallery cards and hover panels in light and dark themes. For viewer changes, test narrow screens, still images and video controls. Inspect [Viewer.scss](Viewer.scss) and [VideoPlayer.scss](VideoPlayer.scss) together for overlapping controls.
