import type { DrasfzValue } from "./value.js";

export type DrasfzCodecConstructor<T> = new (...args: any[]) => DrasfzCodec<T>;

export interface DrasfzCodec<T = unknown> {
  encode(data: T): DrasfzValue;
  decode(data: DrasfzValue): T;
}
