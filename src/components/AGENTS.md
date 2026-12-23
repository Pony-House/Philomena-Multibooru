# React views

| Flow                   | Implementation and checks                                                                                                                                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Search                 | Follow `search/` callbacks into [App.jsx](../App.jsx) and [PaginationBar.jsx](utils/PaginationBar.jsx). Exercise empty results, a page change and Back.                                                                                                                           |
| Gallery and viewer     | [ImageGallery.jsx](image/ImageGallery.jsx) renders cards and hover details. [ImageViewer.jsx](image/ImageViewer.jsx) handles playback, comments and recommendations. Navigate to another result, then verify Escape and Back restore the current card.                            |
| Profiles and comments  | Follow [ProfileLink.jsx](image/ProfileLink.jsx) and [CommentBody.jsx](utils/CommentBody.jsx) into [UserProfile.jsx](user/UserProfile.jsx) and [link helpers](../tools/utils.js). Check in-app and external navigation.                                                            |
| Settings               | Start at [SettingsPanel.jsx](settings/SettingsPanel.jsx). Follow the selected tab to its component and storage helpers. Check CORS retries in [AppSettings.jsx](settings/AppSettings.jsx) after reload and in another tab. Test destructive actions only in a disposable profile. |
| Home and notifications | Check `home/` with no accounts and with active accounts. For notification changes, trace [NotificationsMode.jsx](home/NotificationsMode.jsx) through [scannerLock.js](home/scannerLock.js). Check duplicate queries across tabs and stop a scan during a request.                 |
| Missing routes         | Check [404.jsx](errors/404.jsx), its adjacent CSS and the Home action in App.                                                                                                                                                                                                     |

Use [localized dialogs](../dialogs.js) for alerts and confirmations. The `player.` keys in each catalog match Vidstack’s default layout words. Check the playback buttons and their accessible labels when updating the player.

[ReactRouter.jsx](utils/ReactRouter.jsx) coordinates worker registration and favicon updates. App owns route handling. Clean up timers, listeners and pending media requests when switching views.

Use [ManagedImage.jsx](utils/ManagedImage.jsx) for images, including avatars and comment previews. Pass the source board’s `booruUrl` for remote media so CORS failures stay scoped to that board. Verify that disabling image memory passes the original URL and loading attribute directly to the browser. Use lazy loading for fixed-size slots so releasing an offscreen source preserves layout. Check scrolling, zoom, navigation and hosts that block cross-origin fetch.

[Offline.jsx](settings/Offline.jsx) supplies the viewer save button and OPFS settings. Verify offline previews, filtered deletion across pages and updates between tabs with a disposable profile.
