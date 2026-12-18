export class DrasfzError extends Error {
  public name: string;

  constructor(
    public override message: string,
    public options?: ErrorOptions
  ) {
    super(message, options);
    this.name = new.target.name;
  }

}

export class DrasfzValidationError extends DrasfzError {};

export class DrasfzConfigError extends DrasfzError {};

export class DrasfzFileError extends DrasfzError {}

export class DrasfzPipelineError extends DrasfzError {}

export class DrasfzSerializationError extends DrasfzError {}

export class DrasfzDeserializationError extends DrasfzError {}

export class DrasfzFormatError extends DrasfzError {}

export class DrasfzXMLParseError extends DrasfzError {};

export class DrasfzCompressionError extends DrasfzError {}

export class DrasfzDecompressionError extends DrasfzError {}
