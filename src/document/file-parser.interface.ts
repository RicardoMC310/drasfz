import type { DrasfzDocument } from "./document.interface.js";

export type DrasfzFileParserConstructor<T = DrasfzDocument> = new (...args: any[]) => DrasfzFileParser<T>;

export interface DrasfzFileParser<T = DrasfzDocument> {
  parse(text: Buffer): Promise<T>;
}
