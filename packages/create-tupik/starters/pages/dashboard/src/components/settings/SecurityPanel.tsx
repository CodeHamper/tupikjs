import { Panel } from '../Panel.js';
import { SpecialFields } from './SpecialFields.js';
import { Dropzone } from './Dropzone.js';

/** Security tab: password, one-time code, numbers, rating, labels, and the attachments field. */
export function SecurityPanel() {
  return (
    <div class="stack stack-lg">
      <Panel id="security-title" title="Security" description="Every field a settings form needs, as Tupik UI ships them.">
        <SpecialFields />
      </Panel>
      <Panel id="attach-title" title="Attachments" description="Receipts and statements, up to 10 MB each.">
        <Dropzone />
      </Panel>
    </div>
  );
}
