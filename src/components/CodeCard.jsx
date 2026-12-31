// The code card (02 §9.9; Home chapter 3, /demo step 5): the shared shape. Owner: the design-system builder.
//
//   <CodeCard label="Fault code · Sample data" code="P0171" say="System too lean, bank 1"
//             subtitle="..." subtitleLang="ms" caption="Example: ..." limit="A fault code shows ..." />
//
// The caps label (with "Sample data"), the code at figure size, the sentence at subhead size in the page
// language, the same sentence in the other language at lead size in --t2 with its lang set, the caption,
// then the limit. Without script both languages show stacked; a page may swap them with <Seg>.
// A subtitle that is null (an empty or unapproved line) is left out.
export function CodeCard({ label, code, say, sayLang, subtitle, subtitleLang, caption, limit, className }) {
  return (
    <>
      <figure className={['code', className].filter(Boolean).join(' ')}>
        {label ? <p className="ro__label">{label}</p> : null}
        <p className="t-fig">{code}</p>
        {say ? <p className="say" lang={sayLang}>{say}</p> : null}
        {subtitle ? <p className="subtitle" lang={subtitleLang}>{subtitle}</p> : null}
        {caption ? <figcaption className="t-note">{caption}</figcaption> : null}
      </figure>
      {limit ? <p className="limit code__limit">{limit}</p> : null}
    </>
  );
}
