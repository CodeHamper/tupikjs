/**
 * Shortcuts of the site search, on every page: `/` outside a field, and Ctrl+K (Cmd+K on Apple systems) anywhere.
 * They work before the search island hydrates, and on narrow windows, where the search is inside the closed menu, they
 * open the menu first. A page with its own search in the content (the 404) gets the focus there.
 *
 * With a modal open the page behind is inert, so the shortcut does nothing.
 */
export const SEARCH_SHORTCUT_SCRIPT = `(function(){
var mac=/mac|iphone|ipad/i.test(navigator.platform||'');
function find(){
var field=document.querySelector('main [data-docs-search] input')||document.querySelector('.site-header [data-docs-search] input');
if(field&&field.getClientRects().length===0){var toggle=document.querySelector('.site-header [data-menu-toggle]');if(toggle)toggle.click()}
return field}
document.addEventListener('keydown',function(event){
if(event.defaultPrevented||event.isComposing||event.altKey||event.shiftKey&&event.key!=='/')return;
var target=event.target,typing=!!(target&&target.closest&&target.closest('input, textarea, select, [contenteditable="true"]'));
var slash=event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!typing;
var palette=String(event.key).toLowerCase()==='k'&&(mac?event.metaKey&&!event.ctrlKey:event.ctrlKey&&!event.metaKey);
if(!slash&&!palette||document.querySelector('dialog:modal'))return;
var field=find();if(!field)return;
event.preventDefault();field.focus();field.select()});
})();`.replace(/\n/g, '');
