
export type DrasfzFileReaderConstructor = new (...args: any[]) => DrasfzFileReader;

export interface DrasfzFileReader {
  read(file: Buffer): Promise<Buffer>;
}
