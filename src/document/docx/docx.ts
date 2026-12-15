import type { DrasfzDocument } from "../document.interface.js";

export type DocxDocumentBlock =
  | DocumentParagraph;

type DocumentParagraph = {
  type: "paragraph",
  content: string;
  style?: string | undefined;
};

export class DrasfzDocx implements DrasfzDocument {

  constructor(
    private readonly _blocks: DocxDocumentBlock[]
  ) {}

  public blocks(): DocxDocumentBlock[] {
    return this._blocks;
  }

  public text(): string {
    return this._blocks.map(block => block.content).join("\n");
  }

  public type(): string {
    return "docx";
  }

}
