import { DrasfzPipelineError } from "./errors.js";

export async function executeStage<T>(operation: string, stage: string, callback: () => T | Promise<T>): Promise<T> {
  try {
    return await callback();
  } catch (error) {
    if (error instanceof DrasfzPipelineError) {
      throw error;
    }

    throw new DrasfzPipelineError(
      `${operation}: failed during ${stage}`,
      { cause: error }
    );
  }

}
