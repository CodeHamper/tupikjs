import { CATALOG_MATCH_SOURCE } from '@site-lib/catalog-search';

/**
 * Keeps the cost of the catalog near what is on screen: more than a hundred live examples are in the HTML, and laying
 * all of them out made both the load and every change of theme, brand or language slow. With `data-lazy` (see
 * ui-catalog.css) the browser skips the tiles far from the window; they stay in the page for the search of the browser
 * and for assistive technology.
 *
 * - It runs before the first category is parsed. After the load it draws each tile once, two per idle period
 *   (`data-drawn`), so the browser remembers the real heights and the scrollbar does not jump.
 * - A tile near the window has `data-near` and is never skipped: skipping also clips, and menus and tooltips open
 *   outside their tile.
 * - What needs the real layout suspends the skipping and gives it back at the end: an anchor (until the scroll ends),
 *   the filter (while there is text) and printing. An address with an anchor and a scroll position to restore load with
 *   everything drawn.
 */
export const DRAW_SCRIPT = `(function(){
var body=document.querySelector('[data-catalog-body]');if(!body||!window.IntersectionObserver)return;
var KEY='tupik-catalog-scrolled',scrolled=false,holds={},ready=false;
try{var entry=performance.getEntriesByType('navigation')[0];scrolled=!!entry&&entry.type!=='navigate'&&sessionStorage.getItem(KEY)==='1'}catch(error){}
window.addEventListener('pagehide',function(){try{sessionStorage.setItem(KEY,window.scrollY>0?'1':'0')}catch(error){}});
function sync(){var held=false;for(var name in holds)held=held||holds[name];body.toggleAttribute('data-lazy',!held)}
function hold(name,on){holds[name]=on;sync()}
hold('start',!!window.location.hash||scrolled);
var settle;
function settled(){clearTimeout(settle);if(ready)hold('anchor',false)}
window.addEventListener('click',function(event){
var link=event.target&&event.target.closest?event.target.closest('a[href^="#"]'):null;if(!link)return;
hold('anchor',true);clearTimeout(settle);settle=setTimeout(settled,2000)},true);
document.addEventListener('scrollend',settled);
window.addEventListener('beforeprint',function(){hold('print',true)});
window.addEventListener('afterprint',function(){hold('print',false)});
document.addEventListener('input',function(event){if(event.target.hasAttribute('data-catalog-filter'))hold('filter',event.target.value.trim()!=='')},true);
var idle=window.requestIdleCallback?function(next){window.requestIdleCallback(next,{timeout:500})}:function(next){setTimeout(next,50)};
window.addEventListener('load',function(){
var tiles=body.querySelectorAll('[data-catalog-entry]'),at=0;
var near=new IntersectionObserver(function(entries){entries.forEach(function(item){item.target.toggleAttribute('data-near',item.isIntersecting)})},{rootMargin:'50% 0px'});
tiles.forEach(function(tile){near.observe(tile)});
function done(){tiles.forEach(function(tile){tile.removeAttribute('data-drawn')});ready=true;holds.anchor=false;hold('start',false)}
function step(){
for(var end=Math.min(at+2,tiles.length);at<end;at+=1){tiles[at].setAttribute('data-drawn','')}
if(at<tiles.length)idle(step);else window.requestAnimationFrame(function(){window.requestAnimationFrame(done)})}
idle(step)});
})();`.replace(/\n/g, '');

/**
 * Filter: hides the tiles that do not match the typed words (see CATALOG_MATCH_SOURCE), then the categories left empty,
 * and says how many are left. The names, classes and synonyms are looked at first; the sentence and the states of the
 * tile count only when those give nothing, so "table" does not bring every tile that mentions a table.
 * Without the script every tile stays visible and the field does nothing harmful.
 */
export const FILTER_SCRIPT = `(function(){
var input=document.querySelector('[data-catalog-filter]');if(!input)return;
${CATALOG_MATCH_SOURCE}
var body=document.querySelector('[data-catalog-body]'),empty=document.querySelector('[data-catalog-empty]'),status=document.querySelector('[data-catalog-status]'),clear=document.querySelector('[data-catalog-clear]');
var tiles=[].slice.call(document.querySelectorAll('[data-catalog-entry]')),total=tiles.length;
function pt(){return document.documentElement.getAttribute('data-lang')==='pt-BR'}
function prose(tile){if(tile.tupikProse===undefined){var info=tile.querySelector('.ui-cat-info');tile.tupikProse=fold(info?info.textContent:'').replace(/[^a-z0-9]+/g,' ')}return tile.tupikProse}
function find(query){
var found=tiles.filter(function(tile){return matches(query,tile.getAttribute('data-search')||'')});
return found.length?found:tiles.filter(function(tile){return matches(query,prose(tile))})}
function label(){
input.setAttribute('placeholder',pt()?'Filtrar: botão, tabela, chat':'Filter: button, table, chat');
if(status)status.textContent=input.value.trim()===''?'':pt()?total+(total===1?' resultado':' resultados'):total+(total===1?' result':' results')}
function apply(){
var query=input.value.trim(),found=query===''?tiles:find(query);total=found.length;
tiles.forEach(function(tile){tile.hidden=found.indexOf(tile)===-1});
document.querySelectorAll('[data-catalog-category]').forEach(function(section){
var shown=section.querySelectorAll('[data-catalog-entry]:not([hidden])').length;section.hidden=shown===0;
var link=document.querySelector('[data-catalog-link="'+section.id+'"]');if(link)link.toggleAttribute('data-empty',shown===0)});
if(empty)empty.hidden=total!==0;
label();
if(query!==''&&body&&body.getBoundingClientRect().top<0)body.scrollIntoView({behavior:'instant',block:'start'})}
function reset(){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}))}
input.addEventListener('input',apply);
input.addEventListener('keydown',function(event){if(event.key==='Escape'&&input.value!==''){event.preventDefault();reset()}});
if(clear)clear.addEventListener('click',function(){reset();input.focus()});
if(input.value.trim()!=='')reset();
label();new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['data-lang']});
})();`.replace(/\n/g, '');
