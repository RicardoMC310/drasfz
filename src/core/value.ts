
export type DrasfzPrimitive =
  | number
  | string
  | boolean
  | null;

export interface DrasfzValue {
  [key: string]: DrasfzData;
}

export type DrasfzData =
  | DrasfzPrimitive
  | DrasfzData[]
  | DrasfzValue;