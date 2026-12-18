import type { DrasfzCodec } from "../../core/codec.js";
import type { DrasfzValue } from "../../core/value.js";
import { DrasfzValidationError } from "../../core/errors.js";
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

  public decode(data: DrasfzValue): DrasfzDocx {
    let parsed: z.infer<typeof DocxSchema>;

    try {
      parsed = DocxSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new DrasfzValidationError(
          "Invalid DOCX data. One or more document blocks have an invalid structure.",
          { cause: error }
        );
      }

      throw error;
    }

    const blocks: DocxDocumentBlock[] = parsed.blocks.map(block => ({
      type: block.type,
      content: block.content,
      style: block.style
    }));

    return new DrasfzDocx(blocks);
  }

  public encode(data: DrasfzDocx): DrasfzValue {
    let parsed: z.infer<typeof DocxSchema>;

    try {
      parsed = DocxSchema.parse({
        blocks: data.blocks()
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new DrasfzValidationError(
          "Cannot encode invalid DOCX data. One or more document blocks have an invalid structure.",
          { cause: error }
        );
      }

      throw error;
    }

    return {
      blocks: parsed.blocks.map(block => ({
        type: block.type,
        content: block.content,
        ...(block.style !== undefined && { style: block.style })
      }))
    };
  }

}
