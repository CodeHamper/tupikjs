/**
 * One copy handler for every `.code-block` on the page. Runs at the end of the body, so the buttons
 * already exist; the guard keeps it idempotent if the markup is ever rendered twice.
 */
export const CODE_COPY_SCRIPT = `(function(){var M={en:{done:'Code copied.',fail:'Could not copy; select the code manually.'},pt:{done:'Código copiado.',fail:'Não foi possível copiar; selecione o código manualmente.'}};if(document.documentElement.hasAttribute('data-code-copy-ready'))return;document.documentElement.setAttribute('data-code-copy-ready','');document.querySelectorAll('[data-code-copy]').forEach(function(button){var block=button.closest('.code-block');var status=block&&block.querySelector('[data-code-copy-status]');button.hidden=false;var timer;button.addEventListener('click',async function(){var pt=document.documentElement.dataset.lang==='pt-BR';var pre=(block&&block.querySelector('pre[lang="'+(pt?'pt-BR':'en')+'"]'))||(block&&block.querySelector('pre'));var text=(pre&&pre.textContent)||'';var copy=pt?M.pt:M.en;try{await navigator.clipboard.writeText(text);button.dataset.state='done';if(status)status.textContent=copy.done;}catch(e){button.dataset.state='fail';if(status)status.textContent=copy.fail;}window.clearTimeout(timer);timer=window.setTimeout(function(){delete button.dataset.state;if(status)status.textContent='';},2000);});});})();`;

/**
 * Shows where the reader is in the side menu: scrolls the sidebar (and the mobile drawer, each time it opens) so the
 * link of the current page is in the middle. Only the menu scrolls, never the page, and the focus stays where it is.
 */
export const NAV_REVEAL_SCRIPT = `(function(){
function reveal(box){
var link=box.querySelector('a[aria-current="page"]');
if(!link||box.scrollHeight<=box.clientHeight||link.getClientRects().length===0)return;
box.scrollTop+=link.getBoundingClientRect().top-box.getBoundingClientRect().top-(box.clientHeight-link.offsetHeight)/2}
document.querySelectorAll('[data-nav-scroll]').forEach(function(box){
reveal(box);
var drawer=box.closest('details');
if(drawer)drawer.addEventListener('toggle',function(){if(drawer.open)reveal(box)})});
})();`.replace(/\n/g, '');

/**
 * Code blocks and tables that scroll can be scrolled from the keyboard: while its content does not fit, the box gets
 * `tabindex="0"`, a group role and a name (the title of the code block); when it fits, all three go away, so a short block
 * is not one more Tab stop. A box that already has its own `tabindex` is left alone.
 */
export const CODE_SCROLL_SCRIPT = `(function(){
if(!window.ResizeObserver)return;
function nameOf(pre){
if(pre.tagName!=='PRE')return ['Table','Tabela'];
var head=pre.closest('.code-block'),title=head&&head.querySelector('.code-block-header > span, .code-block__label > span');
var name=title?title.textContent.trim():'';
return name?[name+' code','Código '+name]:['Code','Código']}
function sync(pre){
var scrolls=pre.scrollWidth>pre.clientWidth+1||pre.scrollHeight>pre.clientHeight+1,on=pre.hasAttribute('data-code-scroll');
if(scrolls===on||!scrolls&&(pre.clientWidth===0||pre===document.activeElement))return;
pre.toggleAttribute('data-code-scroll',scrolls);
if(!scrolls){['tabindex','role','aria-label','data-aria-en','data-aria-pt'].forEach(function(name){pre.removeAttribute(name)});return}
var names=nameOf(pre);
pre.setAttribute('tabindex','0');pre.setAttribute('role','group');
pre.setAttribute('data-aria-en',names[0]);pre.setAttribute('data-aria-pt',names[1]);
pre.setAttribute('aria-label',names[document.documentElement.getAttribute('data-lang')==='pt-BR'?1:0])}
var observer=new ResizeObserver(function(entries){entries.forEach(function(entry){sync(entry.target)})});
document.querySelectorAll('pre:not([tabindex]), .table-wrap:not([tabindex]), .api-table-wrap:not([tabindex])').forEach(function(pre){observer.observe(pre)});
})();`.replace(/\n/g, '');
