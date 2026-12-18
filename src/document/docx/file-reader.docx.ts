
import type { DrasfzFileReader } from "../file-reader.interface.js";
import { DrasfzFileError } from "../../core/errors.js";

import yauzl from "yauzl";
import { DrasfzDocxFormatError } from "./errors.docx.js";

export class DrasfzDocxFileReader implements DrasfzFileReader {

  private async openZip(buffer: Buffer): Promise<yauzl.ZipFile> {
    return new Promise((resolve, reject) => {
      yauzl.fromBuffer(
        buffer,
        { lazyEntries: true },
        (err, zip) => {
          if (err) {
            reject(
              new DrasfzDocxFormatError(
                "Invalid or unreadable DOCX ZIP archive.",
                { cause: err }
              )
            );
            return;
          }

          if (!zip) {
            reject(
              new DrasfzDocxFormatError(
                "Unable to open DOCX ZIP archive."
              )
            );
            return;
          }

          resolve(zip);
        }
      );
    });
  }

  public async read(file: Buffer): Promise<Buffer> {
    if (!Buffer.isBuffer(file) || file.length === 0) {
      throw new DrasfzFileError(
        "Invalid DOCX input. Expected a non-empty Buffer."
      );
    }

    const zip = await this.openZip(file);

    return new Promise((resolve, reject) => {
      let settled = false;

      const closeZip = () => {
        zip.close();
      };

      const fail = (error: Error, message: string) => {
        if (settled) return;

        settled = true;
        closeZip();

        reject(
          new DrasfzFileError(message, { cause: error })
        );
      };

      zip.on("error", (error: Error) => {
        fail(error, "Failed to read DOCX ZIP archive.");
      });

      zip.on("entry", (entry: yauzl.Entry) => {
        if (entry.fileName !== "word/document.xml") {
          zip.readEntry();
          return;
        }

        zip.openReadStream(entry, (err, stream) => {
          if (err) {
            fail(
              err,
              "Failed to open word/document.xml inside DOCX archive."
            );
            return;
          }

          if (!stream) {
            fail(
              new Error("Read stream was not created."),
              "Unable to read word/document.xml inside DOCX archive."
            );
            return;
          }

          const chunks: Buffer[] = [];

          stream.on("data", (chunk: Buffer) => {
            chunks.push(chunk);
          });

          stream.on("error", (error: Error) => {
            fail(
              error,
              "Failed to read word/document.xml from DOCX archive."
            );
          });

          stream.on("end", () => {
            if (settled) return;

            settled = true;
            closeZip();

            resolve(Buffer.concat(chunks));
          });
        });
      });

      zip.on("end", () => {
        if (settled) return;

        settled = true;
        closeZip();

        reject(
          new DrasfzDocxFormatError(
            'Missing required DOCX entry "word/document.xml".'
          )
        );
      });

      zip.readEntry();
    });
  }
}
