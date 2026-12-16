import { extname } from "path";
import { DrasfzValidationError } from "./errors.js";

export class DrasfzPathFileSystem {

  public resolveFilename(filename: string, extension: string): string {
    const currentExtension = extname(filename);

    if (currentExtension === "") {
      return filename + extension;
    }

    if (currentExtension.toLocaleLowerCase() === extension) {
      return filename;
    }

    throw new DrasfzValidationError(
      `Expected a ${extension} file, received ${currentExtension}`
    );
  }

}
