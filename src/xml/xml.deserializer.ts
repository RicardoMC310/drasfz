import type { DrasfzData, DrasfzValue } from "../core/value.js";
import type { XMLNode } from "./xml.types.js";
import { DrasfzXMLUtil } from "./xml.util.js";

export class DrasfzXMLDeserializer {

  public deserialize(xml: XMLNode[]): DrasfzValue {
    const root = DrasfzXMLUtil.getChild(xml, "drasfz");
    const data = DrasfzXMLUtil.getChild(root, "data");

    if (data.length === 0)
      throw new Error("Missing Drasfz data element");

    return this.parseProperties(data);
  }

  private parseProperties(node: XMLNode[]): DrasfzValue {
    const properties = DrasfzXMLUtil.getChildren(
      node,
      "property"
    );

    const result: DrasfzValue = {};

    for (const property of properties) {
      const parsed = this.parseProperty([property]);
      result[parsed.key] = parsed.value;
    }

    return result;
  }

  private parseProperty(node: XMLNode[]): {
    key: string;
    value: DrasfzData;
  } {
    const key = DrasfzXMLUtil.getAttribute(
      node, "property", "name"
    );

    const type = DrasfzXMLUtil.getAttribute(
      node, "property", "type"
    );

    if (!key || !type)
      throw new Error("Invalid property");

    return {
      key,
      value: this.parseValue(node, type)
    };
  }

  private parseValue(
    node: XMLNode[],
    type: string
  ): DrasfzData {
    switch (type) {
      case "string":
        return this.getValueText(node);

      case "number": {
        const value = this.getValueText(node);
        const parsed = Number(value);

        if (!Number.isFinite(parsed))
          throw new Error(`Invalid number: ${value}`);

        return parsed;
      }

      case "boolean": {
        const value = this.getValueText(node);

        if (value !== "true" && value !== "false")
          throw new Error(`Invalid boolean: ${value}`);

        return value === "true";
      }

      case "null":
        return null;

      case "object": {
        const object = DrasfzXMLUtil.getChild(
          DrasfzXMLUtil.getChild(node, "property"),
          "object"
        );

        if (object.length === 0)
          throw new Error("Missing object element");

        return this.parseProperties(object);
      }

      case "array": {
        const array = DrasfzXMLUtil.getChild(
          DrasfzXMLUtil.getChild(node, "property"),
          "array"
        );

        if (array.length === 0)
          throw new Error("Missing array element");

        return this.parseArray(array);
      }

      default:
        throw new Error(`Unsupported Drasfz type: ${type}`);
    }
  }

  private parseArray(node: XMLNode[]): DrasfzData[] {
    const items = DrasfzXMLUtil.getChildren(
      node,
      "item"
    );

    return items.map((item) => this.parseItem([item]));
  }

  private parseItem(node: XMLNode[]): DrasfzData {
    const type = DrasfzXMLUtil.getAttribute(
      node, "item", "type"
    );

    if (!type)
      throw new Error("Invalid array item");

    return this.parseValueFromItem(node, type);
  }

  private parseValueFromItem(
    node: XMLNode[],
    type: string
  ): DrasfzData {
    switch (type) {
      case "string":
        return this.getValueText(node);

      case "number": {
        const value = this.getValueText(node);
        const parsed = Number(value);

        if (!Number.isFinite(parsed))
          throw new Error(`Invalid number: ${value}`);

        return parsed;
      }

      case "boolean": {
        const value = this.getValueText(node);

        if (value !== "true" && value !== "false")
          throw new Error(`Invalid boolean: ${value}`);

        return value === "true";
      }

      case "null":
        return null;

      case "object": {
        const object = DrasfzXMLUtil.getChild(
          DrasfzXMLUtil.getChild(node, "item"),
          "object"
        );

        if (object.length === 0)
          throw new Error("Missing object element");

        return this.parseProperties(object);
      }

      case "array": {
        const array = DrasfzXMLUtil.getChild(
          DrasfzXMLUtil.getChild(node, "item"),
          "array"
        );

        if (array.length === 0)
          throw new Error("Missing array element");

        return this.parseArray(array);
      }

      default:
        throw new Error(`Unsupported Drasfz type: ${type}`);
    }
  }

  private getValueText(node: XMLNode[]): string {
    const property = DrasfzXMLUtil.getChild(node, "property");
    const item = DrasfzXMLUtil.getChild(node, "item");

    const parent = property.length > 0 ? property : item;

    const value = DrasfzXMLUtil.getElement(parent, "value");

    if (value.length === 0)
      throw new Error("Missing value element");

    return DrasfzXMLUtil.extractText(value);
  }

}
