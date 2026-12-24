/** Tab controls are ordered separately from iframe elements so a move never reloads a page.
 * @typedef {number[][]} TabLayout - Ordered groups of session IDs. A singleton is an independent tab.
 * @typedef {'before'|'after'|'join'} DropZone - Insert at an edge or join the target at its center.
 */

/** Remove a closed or moved tab, dropping empty groups.
 * @param {TabLayout} layout - Current visual order.
 * @param {number} id - Tab being removed.
 * @returns {TabLayout} Remaining controls in their previous relative order.
 */
export function removeTab(layout, id) {
  return layout.map((group) => group.filter((tab) => tab !== id)).filter((group) => group.length);
}

/** Move a tab without consulting the page URL. Outer edges detach, inner edges reorder group members.
 * @param {TabLayout} layout - Current visual order.
 * @param {number} id - Dragged session ID.
 * @param {number} target - Destination session ID.
 * @param {DropZone} zone - Requested placement relative to the destination.
 * @returns {TabLayout} Updated order, or the original when either tab is no longer available.
 */
export function moveTab(layout, id, target, zone) {
  if (id === target || !layout.some((group) => group.includes(id))) return layout;
  const next = removeTab(layout, id);
  const index = next.findIndex((group) => group.includes(target));
  if (index < 0) return layout;
  const group = next[index];
  const offset = group.indexOf(target) + (zone === 'before' ? 0 : 1);
  if (zone === 'join' || (offset > 0 && offset < group.length)) group.splice(offset, 0, id);
  else next.splice(index + (offset ? 1 : 0), 0, [id]);
  return next;
}
