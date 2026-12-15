import type { DrasfzData, DrasfzValue } from "../core/value.js";

export class DrasfzXMLSerializer {

  public serialize(data: DrasfzValue): string {
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<drasfz>',
      '  <data type="object">',
      this.serializeProperties(data, 2),
      '  </data>',
      '</drasfz>'
    ].join("\n");
  }

  private serializeProperties(data: DrasfzValue, depth: number): string {
    return Object.entries(data)
      .map(([key, value]) => {
        const type = this.getType(value);
        const indent = "  ".repeat(depth);

        return [
          `${indent}<property name="${this.escapeAttribute(key)}" type="${type}">`,
          this.serializeValue(value, depth + 1),
          `${indent}</property>`
        ].join("\n");
      })
      .join("\n");
  }

  private serializeValue(
    value: DrasfzData,
    depth: number
  ): string {
    const indent = "  ".repeat(depth);

    if (value === null) {
      return "";
    }

    if (Array.isArray(value)) {
      return this.serializeArray(value, depth);
    }

    if (typeof value === "object") {
      return [
        `${indent}<object>`,
        this.serializeProperties(value, depth + 1),
        `${indent}</object>`
      ].join("\n");
    }

    return `${indent}<value>${this.escapeText(String(value))}</value>`;
  }

  private serializeArray(
    values: DrasfzData[],
    depth: number
  ): string {
    const indent = "  ".repeat(depth);

    const items = values.map(value => {
      const itemIndent = "  ".repeat(depth + 1);
      const type = this.getType(value);

      return [
        `${itemIndent}<item type="${type}">`,
        this.serializeValue(value, depth + 2),
        `${itemIndent}</item>`
      ].join("\n");
    });

    return [
      `${indent}<array>`,
      ...items,
      `${indent}</array>`
    ].join("\n");
  }

  private getType(value: DrasfzData): string {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";

    switch (typeof value) {
      case "string": return "string";
      case "number": return "number";
      case "boolean": return "boolean";
      case "object": return "object";
      default: throw new Error("Unsupported value");
    }
  }

  private escapeText(value: string): string {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  private escapeAttribute(value: string): string {
    return this.escapeText(value)
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&apos;");
  }
}
