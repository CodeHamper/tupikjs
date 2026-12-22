import { Icon } from '../Icon.js';
import { Panel } from '../Panel.js';

/** ui-motion: entrances, stagger, text reveal, counters, marquee, micro-interactions, pointer effects, icons, indicators. */
export function MotionShowcase() {
  return (
    <div class="stack stack-lg">
      <Panel id="entrances-title" title="Entrances" description="data-motion with fade, fade-up, fade-down, slide-left, slide-right, scale, blur; data-stagger for lists.">
        <div class="grid gap-3 sm:grid-cols-4">
          <div class="card card-compact p-3 text-sm" data-motion="fade">fade</div>
          <div class="card card-compact p-3 text-sm" data-motion="fade-up">fade-up</div>
          <div class="card card-compact p-3 text-sm" data-motion="slide-left">slide-left</div>
          <div class="card card-compact p-3 text-sm" data-motion="scale">scale</div>
        </div>
        <ul class="list list-padded mt-4" data-stagger="fade-up" data-stagger-step="120">
          <li class="list-item">First row</li>
          <li class="list-item">Second row</li>
          <li class="list-item">Third row</li>
        </ul>
      </Panel>

      <Panel id="text-title" title="Text reveal and counters" description="data-motion-text splits words in; data-count-to counts up; data-odometer rolls the digits.">
        <p class="headline" data-motion-text="blur">Money in, money out, one place.</p>
        <div class="grid gap-4 sm:grid-cols-3 mt-4">
          <p class="stat-value num" data-count-to="48230" data-count-prefix="$" data-count-decimals={2}>
            $48,230.00
          </p>
          <p class="stat-value num" data-count-to="1284" data-count-suffix=" customers">
            1,284 customers
          </p>
          <p class="stat-value num" data-odometer="4821">
            4,821
          </p>
        </div>
      </Panel>

      <Panel id="micro-title" title="Micro-interactions" description="motion-marquee, motion-float, motion-pulse, motion-lift, motion-typewriter and the progress bar at the top of the page.">
        <div class="motion-marquee" tabIndex={0} role="group" aria-label="Customers, scrolling">
          <div class="motion-marquee-track">
            <span class="chip">Studio Lume</span>
            <span class="chip">Oficina Norte</span>
            <span class="chip">Casa Brisa Bakery</span>
            <span class="chip">Padaria Aurora</span>
          </div>
        </div>
        <div class="cluster mt-6" style={{ '--gap': '1.5rem' }}>
          <span class="motion-float">
            <span class="icon-box">
              <Icon name="sparkle" />
            </span>
          </span>
          <span class="motion-pulse">
            <span class="icon-box icon-box-solid">
              <Icon name="bell" />
            </span>
          </span>
          <span class="card card-compact motion-lift p-3 text-sm">Hover me</span>
          <p class="motion-typewriter text-sm" style={{ '--motion-chars': 24 }}>
            Typing this line
          </p>
        </div>
        <div class="motion-progress" aria-hidden="true" />
      </Panel>

      <Panel id="pointer-title" title="Pointer effects" description="motion-spotlight, motion-glow, motion-tilt, motion-magnetic and motion-focus (only with a mouse or pen).">
        <div class="grid gap-4 sm:grid-cols-3 motion-focus">
          <div class="card motion-spotlight motion-glow p-4">
            <p class="text-sm">Spotlight and glow</p>
          </div>
          <div class="card motion-tilt p-4">
            <p class="text-sm">Tilt</p>
          </div>
          <div class="card p-4">
            <span class="motion-magnetic">
              <a class="btn btn-sm" href="/reports">
                Magnetic button
              </a>
            </span>
          </div>
        </div>
      </Panel>

      <Panel id="icons-motion-title" title="Animated icons and indicators" description="motion-icon-spin, motion-icon-bounce, motion-icon-draw on the icon; motion-indicator slides under the selected option.">
        <div class="cluster">
          <button class="btn btn-icon" type="button" aria-label="Refresh">
            <Icon name="refresh" class="motion-icon-spin" />
          </button>
          <span class="icon-box motion-icon-host">
            <Icon name="bell" class="motion-icon-ring" />
          </span>
          <Icon name="zap" class="motion-icon-bounce" />
          <Icon name="arrow-right" class="motion-icon-nudge" />
        </div>
        <div class="segmented motion-indicator mt-4" role="radiogroup" aria-label="View">
          <label>
            <input type="radio" name="view-motion" checked />
            <span>List</span>
          </label>
          <label>
            <input type="radio" name="view-motion" />
            <span>Board</span>
          </label>
        </div>
      </Panel>
    </div>
  );
}
