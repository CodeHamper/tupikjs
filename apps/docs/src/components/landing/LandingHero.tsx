import type { ComponentChildren } from 'preact';
import type { Localized } from '@site-data/i18n';
import type { LandingLink } from '@site-data/landing';
import { CodeSnippet } from '../shell/CodeSnippet.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export interface LandingHeroProps {
  readonly pill?: LandingLink & { readonly badge?: Localized };
  readonly title: Localized;
  readonly accent: Localized;
  readonly lead: Localized;
  readonly primary: LandingLink;
  readonly secondary: LandingLink;
  readonly install: string;
  readonly note?: Localized;
  /** Quiet links under the actions (repository, registry, templates). */
  readonly links?: readonly LandingLink[];
  readonly layout?: 'center' | 'split';
  readonly children?: ComponentChildren;
}

function HeroCopy({ pill, title, accent, lead, primary, secondary, install, note, links }: Omit<LandingHeroProps, 'layout' | 'children'>) {
  return (
    <div class="landing-hero-copy">
      {pill && (
        <a class="pill" href={pill.href}>
          {pill.badge && (
            <span class="badge badge-brand">
              <T en={pill.badge.en} pt={pill.badge.pt} />
            </span>
          )}
          <T en={pill.label.en} pt={pill.label.pt} />
          <Icon name="arrow-right" class="icon icon-sm" />
        </a>
      )}
      <h1 class="display landing-title" id="hero-title">
        <T en={title.en} pt={title.pt} />{' '}
        <span class="text-gradient">
          <T en={accent.en} pt={accent.pt} />
        </span>
      </h1>
      <p class="lead">
        <T en={lead.en} pt={lead.pt} code />
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg btn-shine" href={primary.href}>
          <T en={primary.label.en} pt={primary.label.pt} />
          <Icon name="arrow-right" />
        </a>
        <a class="btn btn-lg" href={secondary.href}>
          <T en={secondary.label.en} pt={secondary.label.pt} />
        </a>
      </div>
      <CodeSnippet code={install} label="terminal" class="landing-install" />
      {links && links.length > 0 && (
        <p class="landing-hero-links">
          {links.map((link) => (
            <a class="btn btn-link btn-sm" href={link.href} key={link.href}>
              <T en={link.label.en} pt={link.label.pt} />
              <Icon name="arrow-right" class="icon icon-sm" />
            </a>
          ))}
        </p>
      )}
      {note && (
        <p class="text-sm text-muted landing-note">
          <T en={note.en} pt={note.pt} />
        </p>
      )}
    </div>
  );
}

/** Page hero, centered on the home page and split around an illustration elsewhere. */
export function LandingHero({ layout = 'center', children, ...copy }: LandingHeroProps) {
  const center = layout === 'center';
  return (
    <section class={`hero landing-hero ${center ? 'hero-center' : 'landing-hero-split'}`} aria-labelledby="hero-title">
      <div class="hero-glow" aria-hidden="true" />
      <div class="hero-grid" aria-hidden="true" />
      {center ? (
        <>
          <div class="container hero-content">
            <HeroCopy {...copy} />
          </div>
          {children && (
            <div class="container container-wide landing-shot" data-motion="fade-up" data-motion-delay="300">
              {children}
            </div>
          )}
        </>
      ) : (
        <div class="container container-wide landing-hero-grid">
          <HeroCopy {...copy} />
          <div class="landing-hero-visual" data-motion="fade-up" data-motion-delay="200">
            {children}
          </div>
        </div>
      )}
    </section>
  );
}
