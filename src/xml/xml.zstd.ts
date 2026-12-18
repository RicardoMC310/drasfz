import { compress, decompress } from "@mongodb-js/zstd";

import {
  DrasfzCompressionError,
  DrasfzDecompressionError
} from "../core/errors.js";

const COMPRESSION_LEVEL = 22;

// Zstandard standard frame magic number.
const ZSTD_MAGIC = Buffer.from([0x28, 0xB5, 0x2F, 0xFD]);

export class DrasfzXMLZSTDCompress {

  public async compress(xml: string): Promise<Buffer> {
    if (typeof xml !== "string" || xml.length === 0) {
      throw new DrasfzCompressionError(
        "Invalid XML input. Expected a non-empty string."
      );
    }

    try {
      const input = Buffer.from(xml, "utf-8");

      return await compress(input, COMPRESSION_LEVEL);
    } catch (error) {
      if (error instanceof DrasfzCompressionError) {
        throw error;
      }

      throw new DrasfzCompressionError(
        "Failed to compress Drasfz XML using Zstandard.",
        { cause: error }
      );
    }
  }

  public async decompress(buffer: Buffer): Promise<string> {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new DrasfzDecompressionError(
        "Invalid compressed input. Expected a non-empty Buffer."
      );
    }

    if (!buffer.subarray(0, 4).equals(ZSTD_MAGIC)) {
      throw new DrasfzDecompressionError(
        "Invalid Zstandard payload. Missing Zstandard frame signature."
      );
    }

    try {
      const decompressed = await decompress(buffer);

      return new TextDecoder("utf-8", { fatal: true })
        .decode(decompressed);
    } catch (error) {
      if (error instanceof DrasfzDecompressionError) {
        throw error;
      }

      throw new DrasfzDecompressionError(
        "Failed to decompress Drasfz XML using Zstandard.",
        { cause: error }
      );
    }
  }
}
