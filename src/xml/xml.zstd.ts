import { compress, decompress } from "@mongodb-js/zstd";

export class DrasfzXMLZSTDCompress {
  public async compress(xml: string): Promise<Buffer> {
    const input = Buffer.from(xml);
    return compress(input, 22);
  } 

  public async decompress(buffer: Buffer): Promise<string> {
    return (await decompress(buffer)).toString("utf-8");
  }
}
