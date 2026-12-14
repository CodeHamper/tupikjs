import { T } from './T.js';

/**
 * Builds the TOC from the rendered `h2`/`h3` headings (ids and the slug rule are unchanged, so deep
 * links keep working), adds a `#` permalink to each heading and tracks the current section. On wide
 * screens the panel opens beside the article; on narrow ones it is a collapsed bar that shows the
 * current section and closes after a jump.
 */
const TOC_SCRIPT = `(function(){if(document.documentElement.hasAttribute('data-docs-toc-ready'))return;document.documentElement.setAttribute('data-docs-toc-ready','');function slugify(value){return String(value||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'section'}function englishText(element){var english=element.querySelector('[lang="en"]');return (english?english.textContent:element.textContent)||''}function sanitize(node){if(node.nodeType!==1)return node;var interactive=node.tagName==='A';var target=interactive?document.createElement('span'):node;if(!interactive){target.removeAttribute('id');target.removeAttribute('href');target.removeAttribute('name')}var children=[];for(var i=0;i<node.childNodes.length;i+=1)children.push(node.childNodes[i]);for(var j=0;j<children.length;j+=1){var clean=sanitize(children[j]);if(interactive)target.appendChild(clean);else if(clean!==children[j])target.replaceChild(clean,children[j])}return target}function init(){var toc=document.querySelector('[data-docs-toc]');var guide=document.querySelector('.docs-guide');if(!toc||!guide)return;var list=toc.querySelector('[data-docs-toc-list]');var headings=guide.querySelectorAll('h2, h3');if(!list||headings.length===0)return;var used=Object.create(null);var links=[];for(var i=0;i<headings.length;i+=1){var heading=headings[i];var base=heading.id||slugify(englishText(heading));var id=base;var suffix=2;while(used[id]){id=base+'-'+suffix;suffix+=1}used[id]=true;heading.id=id;var item=document.createElement('li');item.className='docs-toc__item docs-toc__item--'+heading.tagName.toLowerCase();var link=document.createElement('a');link.className='docs-toc__link';link.href='#'+id;var content=document.createElement('span');for(var child=0;child<heading.childNodes.length;child+=1)content.appendChild(sanitize(heading.childNodes[child].cloneNode(true)));link.appendChild(content);item.appendChild(link);list.appendChild(item);links.push({element:link,heading:heading,content:content});var anchor=document.createElement('a');anchor.className='docs-anchor';anchor.href='#'+id;anchor.setAttribute('aria-hidden','true');anchor.tabIndex=-1;anchor.setAttribute('data-pagefind-ignore','');anchor.textContent='#';heading.insertBefore(anchor,heading.firstChild);heading.classList.add('docs-heading')}toc.hidden=false;var panel=toc.querySelector('[data-docs-toc-panel]');var current=toc.querySelector('[data-docs-toc-current]');var wide=window.matchMedia('(min-width: 75rem)');function layout(){if(panel)panel.open=wide.matches}layout();if(typeof wide.addEventListener==='function')wide.addEventListener('change',layout);list.addEventListener('click',function(event){var target=event.target;if(panel&&!wide.matches&&target&&target.closest&&target.closest('a'))panel.open=false});var active=-1;function activate(index){if(index===active)return;active=index;for(var j=0;j<links.length;j+=1){if(j===index)links[j].element.setAttribute('aria-current','location');else links[j].element.removeAttribute('aria-current')}if(current){while(current.firstChild)current.removeChild(current.firstChild);current.appendChild(links[index].content.cloneNode(true))}}var ticking=false;function update(){ticking=false;var offset=wide.matches?96:150;var index=0;for(var j=0;j<links.length;j+=1){if(links[j].heading.getBoundingClientRect().top<=offset)index=j}activate(index)}window.addEventListener('scroll',function(){if(ticking)return;ticking=true;window.requestAnimationFrame(update)},{passive:true});update()}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init()})();`;

/** Page table of contents, built from the rendered `h2` and `h3` headings. */
export function DocsToc() {
  return (
    <nav
      class="docs-toc"
      data-docs-toc
      data-pagefind-ignore
      hidden
      aria-label="On this page"
      data-aria-en="On this page"
      data-aria-pt="Nesta página"
    >
      <details class="docs-toc__panel" data-docs-toc-panel open>
        <summary class="docs-toc__title">
          <span class="docs-toc__label">
            <T en="On this page" pt="Nesta página" />
          </span>
          <span class="docs-toc__current" data-docs-toc-current aria-hidden="true" />
        </summary>
        <ol class="docs-toc__list" data-docs-toc-list />
      </details>
      <script dangerouslySetInnerHTML={{ __html: TOC_SCRIPT }} />
    </nav>
  );
}
