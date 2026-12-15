import { XMLParser } from "fast-xml-parser";
import type { XMLNode } from "./xml.types.js";

export class DrasfzXMLParser {
  private parser: XMLParser;

  constructor() {
    this.parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
      preserveOrder: true,
      textNodeName: "#text",
      parseTagValue: false,
      trimValues: false
    });
  }

  public parse(xml: string): XMLNode[] {
    return this.parser.parse(xml) as XMLNode[];
  }

}
