import type { DrasfzCodec } from "../../core/codec.js";
import type { DrasfzValue } from "../../core/value.js";
import { DrasfzDocx, type DocxDocumentBlock } from "./docx.js";

import z from "zod/v4";

const DocxSchema = z.object({
  blocks: z.array(z.object({
    type: z.literal("paragraph"),
    style: z.string().optional(),
    content: z.string()
  }))
});

export class DrasfzDocxCodec implements DrasfzCodec<DrasfzDocx> {

  decode(data: DrasfzValue): DrasfzDocx {
    const parsed = DocxSchema.parse(data);

    const blocks: DocxDocumentBlock[] = parsed.blocks.map(b => ({
      type: b.type,
      content: b.content,
      style: b.style
    }));

    return new DrasfzDocx(blocks);
  }

  encode(data: DrasfzDocx): DrasfzValue {
    return {
      blocks: data.blocks().map(b => ({
        type: b.type,
        style: b.style ?? "",
        content: b.content
      }))
    };
  }

}
