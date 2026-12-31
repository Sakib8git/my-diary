import type { JSONContent } from "@tiptap/react";
import { memo, type CSSProperties, type ReactNode } from "react";
import { fontCss } from "@/lib/diary/constants";
import { highlightStyle } from "@/lib/diary/highlight";

type Marks = NonNullable<JSONContent["marks"]>;

function withMarks(text: ReactNode, marks: Marks = []): ReactNode {
  const of = (type: string) => marks.find((m) => m.type === type);
  let node = text;
  const hl = of("highlight");
  if (hl)
    node = (
      <mark className="hl" style={highlightStyle(hl.attrs?.color, hl.attrs?.thickness)}>
        {node}
      </mark>
    );
  if (of("underline")) node = <u>{node}</u>;
  if (of("strike")) node = <s>{node}</s>;
  if (of("italic")) node = <em>{node}</em>;
  if (of("bold")) node = <strong>{node}</strong>;
  const ts = of("textStyle")?.attrs;
  if (ts) {
    const style: CSSProperties = {};
    if (ts.font) style.fontFamily = fontCss(ts.font);
    if (ts.size) style.fontSize = ts.size;
    if (ts.color) style.color = ts.color;
    node = <span style={style}>{node}</span>;
  }
  return node;
}

/** Read-only twin of the editor, used on turning leaves where 28 editors would be wasteful. */
export const RichText = memo(function RichText({ doc }: { doc: JSONContent }) {
  return (
    <div className="ink-text">
      {doc.content?.map((p, i) => (
        <p key={i} style={{ textAlign: p.attrs?.textAlign ?? undefined }}>
          {p.content?.length
            ? p.content.map((n, j) => (
                <span key={j}>
                  {n.type === "hardBreak" ? <br /> : withMarks(n.text, n.marks)}
                </span>
              ))
            : <br />}
        </p>
      ))}
    </div>
  );
});
