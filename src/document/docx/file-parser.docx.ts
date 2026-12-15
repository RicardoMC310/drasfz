import { DrasfzXMLParser } from "../../xml/xml.parser.js";
import type { XMLNode } from "../../xml/xml.types.js";
import { DrasfzXMLUtil } from "../../xml/xml.util.js";
import type { DrasfzFileParser } from "../file-parser.interface.js";
import { type DocxDocumentBlock, DrasfzDocx } from "./docx.js";

export class DrasfzDocxFileParser implements DrasfzFileParser<DrasfzDocx> {
  private xmlParser: DrasfzXMLParser;

  constructor() {
    this.xmlParser = new DrasfzXMLParser();
  }

  async parse(text: Buffer): Promise<DrasfzDocx> {
    const xmlParsed = this.xmlParser.parse(text.toString("utf-8"));

    const root: XMLNode[] = [xmlParsed[1]!];
    const document = DrasfzXMLUtil.getChild(root, "w:document");
    const body = DrasfzXMLUtil.getChild(document, "w:body");
    const paragraphs = DrasfzXMLUtil.getChildren(body, "w:p");

    let blocks: DocxDocumentBlock[] = [];

    for (const paragraph of paragraphs) {
      const paragraphElement = DrasfzXMLUtil.getChild([paragraph], "w:p");

      const propertiesElement = DrasfzXMLUtil.getChild(paragraphElement, "w:pPr");
      const paragraphStyle = DrasfzXMLUtil.getAttribute(propertiesElement, "w:pStyle", "w:val");

      const runs = DrasfzXMLUtil.getChildren(paragraphElement, "w:r");
      const text = DrasfzXMLUtil.extractText(runs.flat());

      blocks.push({ type: 'paragraph', content: text, style: paragraphStyle });
    }

    return new DrasfzDocx(blocks);
  }

}
