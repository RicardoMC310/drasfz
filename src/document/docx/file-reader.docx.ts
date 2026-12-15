import type { DrasfzFileReader } from "../file-reader.interface.js";
import yauzl from "yauzl";

export class DrasfzDocxFileReader implements DrasfzFileReader {

  private async openZip(buffer: Buffer): Promise<yauzl.ZipFile> {
    return new Promise((resolve, reject) => {
      yauzl.fromBuffer(buffer, {
        lazyEntries: true,
      }, (err, zip) => {
        if (err) {
          reject(err);
          return;
        }

        if (!zip) {
          reject(new Error("Unable to open DOCX"));
          return;
        }

        resolve(zip);
      });
    });

  }

  public async read(file: Buffer): Promise<Buffer> {
    const zip = await this.openZip(file);

    return new Promise((resolve, reject) => {
      let settled = false;

      const fail = (err: Error) => {
        if (settled) return;

        settled = true;
        zip.close();
        reject(err);
      };

      zip.on("error", fail);

      zip.on("entry", (entry: yauzl.Entry) => {
        if (entry.fileName !== "word/document.xml") {
          zip.readEntry();
          return;
        }

        zip.openReadStream(entry, (err, stream) => {
          if (err) {
            fail(err);
            return;
          }

          if (!stream) {
            fail(new Error("Unable to read document.xml"));
            return;
          }

          const chunks: Buffer[] = [];

          stream.on("data", (chunk: Buffer) => {
            chunks.push(chunk);
          });

          stream.on("error", fail);

          stream.on("end", () => {
            if (settled) return;

            settled = true;
            zip.close();

            resolve(
              Buffer.concat(chunks)
            );
          });
        });
      });

      zip.on("end", () => {
        fail(new Error("document.xml not found"));
      });

      zip.readEntry();
    });

  }

}