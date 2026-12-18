
import { XMLParser } from "fast-xml-parser";
import { SyntaxValidator } from "fast-xml-validator";

import type { XMLNode } from "./xml.types.js";
import { DrasfzXMLParseError } from "../core/errors.js";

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

  public parse(xml: string, context = "XML"): XMLNode[] {
    if (typeof xml !== "string" || xml.trim().length === 0) {
      throw new DrasfzXMLParseError(
        `${context}: XML input must be a non-empty string.`
      );
    }

    try {
      const validation = SyntaxValidator.validate(xml);

      if (validation !== true) {
        throw new DrasfzXMLParseError(
          `${context}: Invalid XML: ${JSON.stringify(validation)}`
        );
      }

      const result: unknown = this.parser.parse(xml);

      if (!Array.isArray(result)) {
        throw new DrasfzXMLParseError(
          `${context}: XML parser returned an unexpected result.`
        );
      }

      return result as XMLNode[];
    } catch (error) {
      if (error instanceof DrasfzXMLParseError) {
        throw error;
      }

      throw new DrasfzXMLParseError(
        `${context}: Failed to parse XML.`,
        { cause: error }
      );
    }
  }
}
