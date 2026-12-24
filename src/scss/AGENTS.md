# Styles and themes

Bootstrap 5 and Font Awesome Free load before the app styles in [main.jsx](../main.jsx). Prefer Bootstrap responsive utilities and scope theme overrides to each component. [Navbar.scss](Navbar.scss) styles the installed tab strip, mobile tab overview and Bootstrap modal content. The tab list uses data-drop for edge and group previews, with a touch handle in the mobile overview. Keep the Bootstrap fade transition, focus trap and scrollable dialog layout intact.

- [index.scss](../index.scss) defines shared color variables and loads partials with `meta.load-css`. Check load order when adding a partial or changing a selector shared by several views.
- Trace colors through [theme.js](../services/theme.js) and [Theme.jsx](../components/settings/Theme.jsx). For new customizable colors, check defaults, saved values and theme import and export.
- [Offline.scss](Offline.scss) styles the OPFS library in Settings. Check thumbnails, expansion and long labels on mobile.
- Check gallery cards and hover panels in light and dark themes. For viewer changes, test narrow screens, still images and video controls. Inspect [Viewer.scss](Viewer.scss) and [VideoPlayer.scss](VideoPlayer.scss) together for overlapping controls.
