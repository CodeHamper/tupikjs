/** Drag and drop or pick files; ui.js lists them in the file list and rejects types outside accept. */
export function Dropzone() {
  return (
    <div class="stack">
      <label class="dropzone" data-dropzone data-file-list="attachments">
        <input type="file" class="sr-only" accept=".pdf,image/*" multiple aria-describedby="drop-hint" />
        <span class="dropzone-title">Drop files here</span>
        <span class="dropzone-action" id="drop-hint">
          PDF or image, or choose from your computer
        </span>
      </label>
      <ul id="attachments" class="file-list" aria-label="Selected files" />
    </div>
  );
}
