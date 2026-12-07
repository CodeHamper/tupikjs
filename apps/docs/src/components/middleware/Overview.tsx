import type { DocPage } from '@site-data/docs';
import { DocPage as DocArticle } from '../shell/DocPage.js';
import { AttachSection, InstallSection, PipelineSection } from './overview-intro.js';
import { CatalogSection } from './overview-catalog.js';
import { LimitationsSection, TogetherSection } from './overview-outro.js';
import { lead } from './overview-data.js';

export interface OverviewProps {
  readonly doc: DocPage;
}

export function Overview({ doc }: OverviewProps) {
  return (
    <DocArticle doc={doc} lead={lead}>
      <InstallSection />
      <AttachSection />
      <PipelineSection />
      <CatalogSection />
      <TogetherSection />
      <LimitationsSection />
    </DocArticle>
  );
}
