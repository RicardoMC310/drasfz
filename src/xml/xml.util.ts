import type { XMLNode } from "./xml.types.js";

export class DrasfzXMLUtil {

  public static getElement(node: XMLNode[], name: string): XMLNode[] {
    const element = node.find((item) => name in item);

    if (!element)
      return [];

    return [element as XMLNode];
  }

  public static getChild(node: XMLNode[], name: string): XMLNode[] {
    const element = node.find((item) => name in item);

    if (!element)
      return [];

    return element[name] as XMLNode[];
  }

  public static getChildren(node: XMLNode[], name: string): XMLNode[] {
    return node
      .filter((item) => name in item);
  }

  public static getAttribute(node: XMLNode[], elementName: string, attributeName: string): string | undefined {
    const element = node.find((item) => elementName in item);

    const target = element ?? node.find((item) => ":@" in item);

    if (!target) return undefined;

    const attributes = target[":@"] as Record<string, string> | undefined;

    return attributes?.[`@_${attributeName}`];

  }

  public static extractText(node: XMLNode[], xmlKey: string = "#text"): string {
    let result = "";

    for (const element of node) {
      for (const [key, value] of Object.entries(element)) {
        if (key === xmlKey) {
          result += String(value);
          continue;
        }

        if (Array.isArray(value)) {
          result += this.extractText(value, xmlKey);
        }
      }
    }

    return result;
  }



}
