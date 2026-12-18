import { DrasfzXMLParser } from "../../xml/xml.parser.js";
import type { XMLNode } from "../../xml/xml.types.js";
import { DrasfzXMLUtil } from "../../xml/xml.util.js";

import {
  DrasfzFileError,
  DrasfzFormatError
} from "../../core/errors.js";

import type { DrasfzFileParser } from "../file-parser.interface.js";
import { type DocxDocumentBlock, DrasfzDocx } from "./docx.js";

export class DrasfzDocxFileParser implements DrasfzFileParser<DrasfzDocx> {

  private xmlParser: DrasfzXMLParser;

  constructor() {
    this.xmlParser = new DrasfzXMLParser();
  }

  public async parse(text: Buffer): Promise<DrasfzDocx> {
    if (!Buffer.isBuffer(text) || text.length === 0) {
      throw new DrasfzFileError(
        "Invalid DOCX document input. Expected a non-empty Buffer."
      );
    }

    let xml: string;

    try {
      xml = new TextDecoder("utf-8", { fatal: true }).decode(text);
    } catch (error) {
      throw new DrasfzFormatError(
        "DOCX document.xml contains invalid UTF-8 data.",
        { cause: error }
      );
    }

    let xmlParsed: XMLNode[];

    try {
      xmlParsed = this.xmlParser.parse(xml, "DOCX document.xml");
    } catch (error) {
      throw new DrasfzFormatError(
        "Failed to parse DOCX document.xml.",
        { cause: error }
      );
    }

    const document = DrasfzXMLUtil.getChild(
      xmlParsed,
      "w:document"
    );

    if (document.length === 0) {
      throw new DrasfzFormatError(
        'Missing required DOCX element "w:document".'
      );
    }

    const body = DrasfzXMLUtil.getChild(
      document,
      "w:body"
    );

    if (body.length === 0) {
      throw new DrasfzFormatError(
        'Missing required DOCX element "w:body".'
      );
    }

    const paragraphs = DrasfzXMLUtil.getChildren(
      body,
      "w:p"
    );

    const blocks: DocxDocumentBlock[] = paragraphs.map(paragraph => {
      const paragraphElement = DrasfzXMLUtil.getChild(
        [paragraph],
        "w:p"
      );

      const properties = DrasfzXMLUtil.getChild(
        paragraphElement,
        "w:pPr"
      );

      const style = DrasfzXMLUtil.getAttribute(
        properties,
        "w:pStyle",
        "w:val"
      );

      const runs = DrasfzXMLUtil.getChildren(
        paragraphElement,
        "w:r"
      );

      const content = DrasfzXMLUtil.extractText(runs);

      return {
        type: "paragraph",
        content,
        style
      };
    });

    return new DrasfzDocx(blocks);
  }
}
