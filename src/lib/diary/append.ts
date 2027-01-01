import type { JSONContent } from "@tiptap/react";
import { isBlankDoc } from "./util";

/** Adds spoken words to the end of the last line, in the same hand as the words before them. */
export function appendWords(doc: JSONContent, words: string): JSONContent {
  const text = words.trim();
  if (!text) return doc;
  const paras = doc.content?.length ? doc.content : [{ type: "paragraph" }];
  const last = paras[paras.length - 1];
  const before = last.content ?? [];
  const tail = before[before.length - 1];
  const gap = tail && !/\s$/.test(tail.text ?? "\n") ? " " : "";
  const marks = tail?.marks?.filter((m) => m.type !== "highlight");
  const added: JSONContent = { type: "text", text: gap + text, ...(marks?.length && { marks }) };
  return { ...doc, content: [...paras.slice(0, -1), { ...last, content: [...before, added] }] };
}

/** Adds whole paragraphs below what is already written. */
export function appendParagraphs(doc: JSONContent, text: string): JSONContent {
  const added = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ type: "paragraph", content: [{ type: "text", text: line }] }));
  if (!added.length) return doc;
  return { type: "doc", content: [...(isBlankDoc(doc) ? [] : (doc.content ?? [])), ...added] };
}
