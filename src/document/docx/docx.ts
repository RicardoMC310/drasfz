import { DrasfzDocument } from "../document.interface.js";

export type DocxDocumentBlock =
  | DocumentParagraph;

type DocumentParagraph = {
  type: "paragraph",
  content: string;
  style?: string | undefined;
};

export class DrasfzDocx extends DrasfzDocument {

  constructor(
    private readonly _blocks: DocxDocumentBlock[]
  ) {
    super();
  }

  public blocks(): DocxDocumentBlock[] {
    return this._blocks;
  }

  public override text(): string {
    return this._blocks.map(block => block.content).join("\n");
  }

  public override type(): string {
    return "docx";
  }

}
