import type { XMLNode } from "./xml.types.js";

export class DrasfzXMLUtil {

  public static getElement(
    node: XMLNode[],
    name: string
  ): XMLNode[] {
    const element = node.find(item => Object.hasOwn(item, name));

    return element ? [element] : [];
  }


  public static getChild(
    node: XMLNode[],
    name: string
  ): XMLNode[] {
    const element = this.getElement(node, name)[0];

    if (!element) return [];

    const children = element[name];

    return Array.isArray(children) ? children as XMLNode[] : [];
  }

  public static getChildren(
    node: XMLNode[],
    name: string
  ): XMLNode[] {
    return node.filter(item => Object.hasOwn(item, name));
  }

  public static getAttribute(node: XMLNode[], elementName: string, attributeName: string): string | undefined {
    const element = node.find(
      item => Object.hasOwn(item, elementName)
    );

    if (!element) return undefined;

    const attributes = element[":@"] as Record<string, unknown> | undefined;
    const value = attributes?.[`@_${attributeName}`];

    return typeof value === "string" ? value : undefined;
  }

  public static extractText(
    node: XMLNode[],
    xmlKey = "#text"
  ): string {
    let result = "";

    for (const element of node) {
      for (const [key, value] of Object.entries(element)) {
        if (key === xmlKey) {
          if (typeof value === "string" || typeof value === "number") {
            result += String(value);
          }

          continue;
        }

        if (Array.isArray(value)) {
          result += this.extractText(value as XMLNode[], xmlKey);
        }
      }
    }

    return result;
  }

}
