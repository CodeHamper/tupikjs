import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { PageHeader } from '../components/PageHeader.js';
import { ActionsShowcase } from '../components/showcase/ActionsShowcase.js';
import { AppShowcase } from '../components/showcase/AppShowcase.js';
import { DataShowcase } from '../components/showcase/DataShowcase.js';
import { FeedbackShowcase } from '../components/showcase/FeedbackShowcase.js';
import { FormsShowcase } from '../components/showcase/FormsShowcase.js';
import { MotionShowcase } from '../components/showcase/MotionShowcase.js';
import { NavigationShowcase } from '../components/showcase/NavigationShowcase.js';
import { OverlaysShowcase } from '../components/showcase/OverlaysShowcase.js';
import { SurfaceShowcase } from '../components/showcase/SurfaceShowcase.js';

export default definePage({
  access: 'authenticated',
  title: 'Components',
  head: { description: 'The Tupik UI components of an app, rendered with the theme tokens.' },
  component: () => (
    <Layout current="/components">
      <PageHeader title="Components" description="The Tupik UI components of an app, in light and dark. Each section names the CSS file it comes from." />
      <div class="stack stack-lg">
        <ActionsShowcase />
        <FeedbackShowcase />
        <SurfaceShowcase />
        <NavigationShowcase />
        <FormsShowcase />
        <DataShowcase />
        <AppShowcase />
        <OverlaysShowcase />
        <MotionShowcase />
      </div>
    </Layout>
  ),
});
