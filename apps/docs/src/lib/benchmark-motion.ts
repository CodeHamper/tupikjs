/**
 * Motion of /benchmarks/. The page is complete without it: every number is text and every bar is drawn at its final
 * size by the CSS. The script only adds:
 * - the bars of a chart that is still below the screen grow when it comes into view, once;
 * - the section menu sticks under the real height of the site header, which changes with the pointer and the width;
 * - the link of the section being read is marked in the section menu;
 * - a button that replays the build chart in real time. The bars share one time axis, so each one runs for the
 *   milliseconds its build took, at the same speed. The same button stops it, and so does choosing the other build.
 *
 * With `prefers-reduced-motion: reduce` no bar is held back and the button never shows. Bars move with `transform` only.
 */
export const BENCHMARK_MOTION_SCRIPT = `(function(){
var page=document.querySelector('[data-bench]');if(!page)return;
var still=window.matchMedia('(prefers-reduced-motion: reduce)');
var observes='IntersectionObserver' in window;
if(observes&&!still.matches){
var reveal=new IntersectionObserver(function(entries){entries.forEach(function(entry){
if(!entry.isIntersecting&&entry.boundingClientRect.top>0)return;
entry.target.setAttribute('data-reveal','in');reveal.unobserve(entry.target)})},{rootMargin:'0px 0px -15% 0px'});
page.querySelectorAll('[data-reveal]').forEach(function(chart){
if(chart.getBoundingClientRect().top<window.innerHeight)return;
chart.setAttribute('data-reveal','wait');reveal.observe(chart)})}
var header=document.querySelector('.site-header');
if(header&&window.ResizeObserver)new ResizeObserver(function(){page.style.setProperty('--bench-top',header.offsetHeight+'px')}).observe(header);
var list=page.querySelector('[data-bench-nav]');
if(observes&&list){
var links={};
list.querySelectorAll('a[href^="#"]').forEach(function(link){links[link.getAttribute('href').slice(1)]=link});
var spy=new IntersectionObserver(function(entries){entries.forEach(function(entry){
var link=links[entry.target.id];
if(!entry.isIntersecting){link.removeAttribute('aria-current');return}
link.setAttribute('aria-current','true');
list.scrollLeft+=link.getBoundingClientRect().left-list.getBoundingClientRect().left-(list.clientWidth-link.offsetWidth)/2})},{rootMargin:'-30% 0px -69% 0px'});
Object.keys(links).forEach(function(id){var section=document.getElementById(id);if(section)spy.observe(section)})}
var race=page.querySelector('[data-race]'),button=race&&race.querySelector('[data-race-play]');
if(!button||!race.animate)return;
var clock=button.querySelector('[data-race-clock]'),runs=[],frame=0;
function seconds(ms){return (ms/1000).toFixed(1).replace('.',document.documentElement.getAttribute('data-lang')==='pt-BR'?',':'.')+' s'}
function stop(){
cancelAnimationFrame(frame);
runs.forEach(function(run){run.cancel()});runs=[];
race.removeAttribute('data-playing');clock.textContent=''}
function play(){
var name=race.querySelector('input:checked').value,longest=0,start=performance.now();
race.setAttribute('data-reveal','');race.setAttribute('data-playing','');
race.querySelectorAll('.bench-chart__fill').forEach(function(bar){
var ms=Number(bar.getAttribute('data-'+name));
longest=Math.max(longest,ms);
runs.push(bar.animate([{transform:'translateX(-100%)'},{transform:getComputedStyle(bar).transform}],{duration:ms,easing:'linear'}))});
(function tick(){
var elapsed=performance.now()-start;
if(elapsed>=longest){stop();return}
clock.textContent=seconds(elapsed);frame=requestAnimationFrame(tick)})()}
button.addEventListener('click',function(){if(race.hasAttribute('data-playing'))stop();else play()});
race.addEventListener('change',stop);
function sync(){button.hidden=still.matches;if(still.matches)stop()}
if(still.addEventListener)still.addEventListener('change',sync);
sync();
})();`.replace(/\n/g, '');
