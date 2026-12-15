import type { DrasfzDocument } from "./document.interface.js";

export type DrasfzFileParserConstructor<T = DrasfzDocument> = new (...args: any[]) => DrasfzFileParser;

export interface DrasfzFileParser<T = unknown> {
  parse(text: Buffer): Promise<T>;
}
