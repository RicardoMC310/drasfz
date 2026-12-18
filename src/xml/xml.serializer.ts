import { DrasfzSerializationError } from "../core/errors.js";
import type { DrasfzData, DrasfzValue } from "../core/value.js";

export class DrasfzXMLSerializer {

  public serialize(data: DrasfzValue): string {
    this.validateRoot(data);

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

  private validateRoot(data: unknown): asserts data is DrasfzValue {
    if (!this.isPlainObject(data)) {
      throw new DrasfzSerializationError(
        "Invalid root value. Expected a plain object."
      );
    }

    this.validateValue(data, "$", new WeakSet<object>());
  }

  private validateValue(
    value: unknown,
    path: string,
    ancestors: WeakSet<object>
  ): void {
    if (value === null) return;

    switch (typeof value) {
      case "string":
      case "boolean":
        return;

      case "number":
        if (!Number.isFinite(value)) {
          throw new DrasfzSerializationError(
            `Invalid number at "${path}". Expected a finite number.`
          );
        }
        return;

      case "object":
        break;

      default:
        throw new DrasfzSerializationError(
          `Unsupported value at "${path}". Received "${typeof value}".`
        );
    }

    if (ancestors.has(value)) {
      throw new DrasfzSerializationError(
        `Circular reference detected at "${path}".`
      );
    }

    if (!Array.isArray(value) && !this.isPlainObject(value)) {
      throw new DrasfzSerializationError(
        `Unsupported object at "${path}". Expected a plain object or array.`
      );
    }

    ancestors.add(value);

    try {
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
          if (!Object.hasOwn(value, i)) {
            throw new DrasfzSerializationError(
              `Sparse array element at "${path}[${i}]".`
            );
          }

          this.validateValue(value[i], `${path}[${i}]`, ancestors);
        }

        return;
      }

      for (const key of Reflect.ownKeys(value)) {
        if (typeof key === "symbol") {
          throw new DrasfzSerializationError(
            `Symbol property at "${path}" is not supported.`
          );
        }

        const propertyPath = `${path}.${key}`;

        this.validateValue(value[key], propertyPath, ancestors);
      }
    } finally {
      ancestors.delete(value);
    }
  }

  private isPlainObject(value: unknown): value is DrasfzValue {
    if (value === null || typeof value !== "object") {
      return false;
    }

    const prototype = Object.getPrototypeOf(value);

    return prototype === Object.prototype || prototype === null;
  }
}
