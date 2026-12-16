import { DrasfzDefaultPipeline, type DrasfzFileTypeAllowed } from "./drasfz.js";
import { DrasfzConfigError, DrasfzValidationError } from "./errors.js";

export class DrasfzValidator {

  public validateConfig(config: unknown, operation: string): asserts config is Record<string, unknown> {
    if (
      typeof config !== "object" ||
      config === null ||
      Array.isArray(config)
    ) {
      throw new DrasfzValidationError(`${operation}: configuration must be an object`);
    }
  }

  public validateFilename(filename: unknown): asserts filename is string {
    if (
      typeof filename !== "string" ||
      filename.trim().length === 0
    ) {
      throw new DrasfzValidationError(
        "filename must be a non-empty string"
      );
    }
  }

  public validateConstructor(value: unknown, name: string): asserts value is new (...args: any[]) => any {
    if (typeof value !== "function") {
      throw new DrasfzConfigError(
        `${name} must be a constructor`
      );
    }

    try {
      Reflect.construct(String, [], value);
    } catch {
      throw new DrasfzConfigError(
        `${name} must be a constructable function`
      );
    }
  }

  public validateArgs(args: unknown, name: string): asserts args is unknown[] | undefined {
    if (args !== undefined && !Array.isArray(args)) {
      throw new DrasfzConfigError(
        `${name} must be an array`
      );
    }
  }

  public validateFileType(type: unknown): asserts type is DrasfzFileTypeAllowed {
    if (typeof type !== "string" || !(type in DrasfzDefaultPipeline)) {
      throw new DrasfzValidationError(
        `Unsupported document type: ${String(type)}`
      );
    }
  }
}