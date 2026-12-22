/**
 * The page loading bar (`.loading-bar` of `@tupik/ui`), on every page: shown while a slow page is still being parsed
 * and after a click on a link that leaves for another page of the site. It only toggles `hidden`: it never delays or
 * cancels a navigation. The class itself waits 150ms before it appears, so a fast page shows nothing.
 *
 * The script runs right after the element, at the top of the body. The click listener is on `window`, after the
 * handlers of the page, so a link handled by a script (`preventDefault`) does not count.
 *
 * It hides when the document is ready, when the page is left or comes back from the back/forward cache, when the
 * browser reports the navigation as aborted, and after 10s in any case (a download, a canceled load).
 */
export const PAGE_LOADING_SCRIPT = `(function(){
var bar=document.querySelector('[data-page-loading]');if(!bar)return;
var timer;
function hide(){clearTimeout(timer);bar.hidden=true}
function show(){
clearTimeout(timer);
bar.setAttribute('aria-label',bar.getAttribute(document.documentElement.getAttribute('data-lang')==='pt-BR'?'data-aria-pt':'data-aria-en'));
bar.hidden=false;timer=setTimeout(hide,10000)}
function leaves(event){
if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return false;
var link=event.target&&event.target.closest?event.target.closest('a[href]'):null;
if(!link||link.hasAttribute('download'))return false;
var target=link.getAttribute('target');if(target&&target.toLowerCase()!=='_self')return false;
var here=window.location,to;try{to=new URL(link.getAttribute('href'),document.baseURI)}catch(error){return false}
if(to.origin!==here.origin)return false;
return to.pathname+to.search!==here.pathname+here.search||to.href.indexOf('#')===-1}
if(document.readyState==='loading'){show();document.addEventListener('DOMContentLoaded',hide)}
window.addEventListener('click',function(event){if(leaves(event))show()});
window.addEventListener('pagehide',hide);
window.addEventListener('pageshow',hide);
if(window.navigation&&window.navigation.addEventListener)window.navigation.addEventListener('navigateerror',hide);
})();`.replace(/\n/g, '');
