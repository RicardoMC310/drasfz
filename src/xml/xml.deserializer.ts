import { DrasfzFormatError } from "../core/errors.js";
import type { DrasfzData, DrasfzValue } from "../core/value.js";
import type { XMLNode } from "./xml.types.js";
import { DrasfzXMLUtil } from "./xml.util.js";

export class DrasfzXMLDeserializer {

  public deserialize(xml: XMLNode[]): DrasfzValue {
    const root = DrasfzXMLUtil.getChild(xml, "drasfz");

    if (root.length === 0) {
      throw new DrasfzFormatError(
        "Missing Drasfz root element."
      );
    }

    const dataElement = DrasfzXMLUtil.getElement(root, "data");

    if (dataElement.length === 0) {
      throw new DrasfzFormatError(
        "Missing Drasfz data element."
      );
    }

    const type = DrasfzXMLUtil.getAttribute(
      dataElement,
      "data",
      "type"
    );

    if (type !== "object") {
      throw new DrasfzFormatError(
        `Invalid root data type. Expected "object", received "${type}".`
      );
    }

    const data = DrasfzXMLUtil.getChild(root, "data");

    return this.parseProperties(data, "$");
  }

  private parseProperties(
    node: XMLNode[],
    path: string
  ): DrasfzValue {
    const properties = DrasfzXMLUtil.getChildren(node, "property");
    const result: DrasfzValue = {};

    for (const property of properties) {
      const parsed = this.parseProperty([property], path);

      if (Object.hasOwn(result, parsed.key)) {
        throw new DrasfzFormatError(
          `Duplicate property "${parsed.key}" at "${path}".`
        );
      }

      result[parsed.key] = parsed.value;
    }

    return result;
  }

  private parseProperty(
    node: XMLNode[],
    parentPath: string
  ): { key: string; value: DrasfzData } {
    const key = DrasfzXMLUtil.getAttribute(node, "property", "name");
    const type = DrasfzXMLUtil.getAttribute(node, "property", "type");

    if (!key || !type) {
      throw new DrasfzFormatError(
        `Invalid property at "${parentPath}". Missing name or type attribute.`
      );
    }

    const path = `${parentPath}.${key}`;

    return {
      key,
      value: this.parseValue(node, "property", type, path)
    };
  }

  private parseValue(
    node: XMLNode[],
    element: "property" | "item",
    type: string,
    path: string
  ): DrasfzData {
    switch (type) {
      case "string":
        return this.getValueText(node, element, path);

      case "number": {
        const value = this.getValueText(node, element, path);
        const parsed = Number(value);

        if (!Number.isFinite(parsed)) {
          throw new DrasfzFormatError(
            `Invalid number at "${path}": ${value}`
          );
        }

        return parsed;
      }

      case "boolean": {
        const value = this.getValueText(node, element, path);

        if (value !== "true" && value !== "false") {
          throw new DrasfzFormatError(
            `Invalid boolean at "${path}": ${value}`
          );
        }

        return value === "true";
      }

      case "null":
        return null;

      case "object": {
        const object = DrasfzXMLUtil.getChild(
          node,
          element
        );

        const content = DrasfzXMLUtil.getChild(object, "object");

        if (content.length === 0) {
          throw new DrasfzFormatError(
            `Missing object element at "${path}".`
          );
        }

        return this.parseProperties(content, path);
      }

      case "array": {
        const array = DrasfzXMLUtil.getChild(
          node,
          element
        );

        const content = DrasfzXMLUtil.getChild(array, "array");

        if (content.length === 0) {
          throw new DrasfzFormatError(
            `Missing array element at "${path}".`
          );
        }

        return this.parseArray(content, path);
      }

      default:
        throw new DrasfzFormatError(
          `Unsupported Drasfz type "${type}" at "${path}".`
        );
    }
  }

  private parseArray(
    node: XMLNode[],
    path: string
  ): DrasfzData[] {
    const items = DrasfzXMLUtil.getChildren(node, "item");

    return items.map((item, index) =>
      this.parseItem([item], `${path}[${index}]`)
    );
  }


  private parseItem(
    node: XMLNode[],
    path: string
  ): DrasfzData {
    const type = DrasfzXMLUtil.getAttribute(node, "item", "type");

    if (!type) {
      throw new DrasfzFormatError(
        `Invalid array item at "${path}". Missing type attribute.`
      );
    }

    return this.parseValue(node, "item", type, path);
  }

  private getValueText(
    node: XMLNode[],
    element: "property" | "item",
    path: string
  ): string {
    const parent = DrasfzXMLUtil.getChild(node, element);
    const value = DrasfzXMLUtil.getElement(parent, "value");

    if (value.length === 0) {
      throw new DrasfzFormatError(
        `Missing value element at "${path}".`
      );
    }

    return DrasfzXMLUtil.extractText(value);
  }

}
