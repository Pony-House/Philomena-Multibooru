# Queries and tag lists

- Trace `geString` and `parseQueryResults` in [globalTags.js](globalTags.js) through [App.jsx](../App.jsx), profiles, notifications and the viewer. Check empty input and user-supplied tags before changing defaults.
- Follow [ImageViewer.jsx](../components/image/ImageViewer.jsx) when changing [core.js](core.js), [blacklistTags.js](blacklistTags.js) or [blacklistPrefixes.js](blacklistPrefixes.js). Test an exact tag and a prefixed tag in recommendations.
- Keep [tagsPrefixCssList.js](tagsPrefixCssList.js) aligned with [Tags.scss](../scss/Tags.scss). Check tag appearance separately from query filtering.
- Local favorites use their own matching logic in [LocalFaves.js](../services/api/LocalFaves.js). Verify its behavior separately from remote board queries.
