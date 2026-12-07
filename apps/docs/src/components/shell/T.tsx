export interface TProps {
  readonly en: string;
  readonly pt: string;
  /** Render text between backticks as inline code. */
  readonly code?: boolean;
}

function parts(text: string, code: boolean): readonly string[] {
  return code ? text.split('`') : [text];
}

/** Bilingual text: both languages are in the HTML and CSS shows the one selected in `<html data-lang>`. */
export function T({ en, pt, code = false }: TProps) {
  return (
    <>
      <span lang="en">
        {parts(en, code).map((part, index) => (index % 2 === 1 ? <code key={index}>{part}</code> : part))}
      </span>
      <span lang="pt-BR">
        {parts(pt, code).map((part, index) => (index % 2 === 1 ? <code key={index}>{part}</code> : part))}
      </span>
    </>
  );
}
