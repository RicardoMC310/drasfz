import { DrasfzDocument } from "../document/document.interface.js";
import { DrasfzDocxFileParser } from "../document/docx/file-parser.docx.js";
import { DrasfzDocxFileReader } from "../document/docx/file-reader.docx.js";
import type { DrasfzFileParser, DrasfzFileParserConstructor } from "../document/file-parser.interface.js";
import type { DrasfzFileReader, DrasfzFileReaderConstructor } from "../document/file-reader.interface.js";
import { DrasfzXMLDeserializer } from "../xml/xml.deserializer.js";
import { DrasfzXMLParser } from "../xml/xml.parser.js";
import { DrasfzXMLSerializer } from "../xml/xml.serializer.js";
import { DrasfzXMLZSTDCompress } from "../xml/xml.zstd.js";
import type { DrasfzCodecConstructor } from "./codec.js";
import { readFile, writeFile } from "fs/promises";
import { DrasfzValidator } from "./validation.js";
import { DrasfzPathFileSystem } from "./path.js";
import { executeStage } from "./stage.js";
import { DrasfzPipelineError, DrasfzValidationError } from "./errors.js";

type DrasfzSaveType<T, C extends DrasfzCodecConstructor<T>> = {
  data: T;
  filename: string;
  codec: C;
  codecArgs?: ConstructorParameters<C>;
};

type DrasfzLoadType<T, C extends DrasfzCodecConstructor<T>> = {
  filename: string;
  codec: C;
  codecArgs?: ConstructorParameters<C>;
};

export type DrasfzFileTypeAllowed = "docx";

const DrasfzExtFile = {
  docx: ".docx"
};

type DrasfzReadType<
  T,
  C extends DrasfzFileReaderConstructor,
  P extends DrasfzFileParserConstructor<T>
> = {
  filename: string;
  type: DrasfzFileTypeAllowed;
  reader?: C;
  readerArgs?: ConstructorParameters<C>;
  parser?: P;
  parserArgs?: ConstructorParameters<P>;
};

type DrasfzPipeline<
  T = DrasfzDocument,
  R extends DrasfzFileReaderConstructor = DrasfzFileReaderConstructor,
  P extends DrasfzFileParserConstructor<T> = DrasfzFileParserConstructor<T>
> = {
  reader: R,
  parser: P
};

export const DrasfzDefaultPipeline: { [key: string]: DrasfzPipeline } = {
  docx: {
    reader: DrasfzDocxFileReader,
    parser: DrasfzDocxFileParser
  }
}

export class Drasfz {
  private xmlParser: DrasfzXMLParser;
  private xmlDeserializer: DrasfzXMLDeserializer;
  private xmlSerializer: DrasfzXMLSerializer;
  private xmlCompressor: DrasfzXMLZSTDCompress;

  private validator: DrasfzValidator;
  private pathFileSystem: DrasfzPathFileSystem;

  constructor() {
    this.xmlParser = new DrasfzXMLParser();
    this.xmlDeserializer = new DrasfzXMLDeserializer();
    this.xmlSerializer = new DrasfzXMLSerializer();
    this.xmlCompressor = new DrasfzXMLZSTDCompress();

    this.validator = new DrasfzValidator();
    this.pathFileSystem = new DrasfzPathFileSystem();
  }

  public async save<T, C extends DrasfzCodecConstructor<T> = DrasfzCodecConstructor<T>>(conf: DrasfzSaveType<T, C>): Promise<void> {
    this.validator.validateConfig(conf, "save");
    this.validator.validateFilename(conf.filename);
    this.validator.validateConstructor(conf.codec, "codec");
    this.validator.validateArgs(conf.codecArgs, "codecArgs");

    const filename = this.pathFileSystem.resolveFilename(conf.filename, ".drasfz");

    const codec = await executeStage("save", "codec.new", () => new conf.codec(...conf.codecArgs ?? []));
    const data = await executeStage("save", "codec.encode", () => codec.encode(conf.data));
    const xmlSerialized = await executeStage("save", "xml.serialize", () => this.xmlSerializer.serialize(data));
    const compress = await executeStage("save", "zstd.compress", () => this.xmlCompressor.compress(xmlSerialized));

    await executeStage("save", "filesystem.write", () => writeFile(filename, compress));
  }

  public async load<T, C extends DrasfzCodecConstructor<T> = DrasfzCodecConstructor<T>>(conf: DrasfzLoadType<T, C>): Promise<T> {
    this.validator.validateConfig(conf, "load");
    this.validator.validateFilename(conf.filename);
    this.validator.validateConstructor(conf.codec, "codec");
    this.validator.validateArgs(conf.codecArgs, "codecArgs");

    const filename = this.pathFileSystem.resolveFilename(conf.filename, ".drasfz");

    const codec = await executeStage("load", "codec.new", () => new conf.codec(...conf.codecArgs ?? []));
    const fileBuffer = await executeStage("load", "filesystem.read", () => readFile(filename));
    const decompress = await executeStage("load", "zstd.decompress", () => this.xmlCompressor.decompress(fileBuffer));
    const xmlParsed = await executeStage("load", "xml.parse", () => this.xmlParser.parse(decompress));
    const data = await executeStage("load", "xml.deserialize", () => this.xmlDeserializer.deserialize(xmlParsed));

    return await executeStage("load", "codec.decode", () => codec.decode(data));
  }

  public async read<T extends DrasfzDocument = DrasfzDocument>(conf: DrasfzReadType<DrasfzDocument, DrasfzFileReaderConstructor, DrasfzFileParserConstructor<DrasfzDocument>>): Promise<T> {
    this.validator.validateConfig(conf, "read");
    this.validator.validateFilename(conf.filename);
    this.validator.validateFileType(conf.type);

    if (conf.reader !== undefined) {
      this.validator.validateConstructor(conf.reader, "reader");
      this.validator.validateArgs(conf.readerArgs, "readerArgs");
    }

    if (conf.parser !== undefined) {
      this.validator.validateConstructor(conf.parser, "parser");
      this.validator.validateArgs(conf.parserArgs, "parserArgs");
    }

    const pipeline = DrasfzDefaultPipeline[conf.type];
    if (!pipeline) {
      throw new DrasfzPipelineError("Pipeline is not defined for type " + conf.type);
    }

    const Reader = conf.reader ?? pipeline.reader;
    const Parser: DrasfzFileParserConstructor<DrasfzDocument> = conf.parser ?? pipeline.parser;

    const reader = await executeStage("read", "reader.new", () => new Reader(...conf.readerArgs ?? []));
    const parser: DrasfzFileParser<DrasfzDocument> = await executeStage<DrasfzFileParser<DrasfzDocument>>("read", "parser.new", () => new Parser(...conf.parserArgs ?? []));

    const filename = this.pathFileSystem.resolveFilename(conf.filename, DrasfzExtFile[conf.type]);

    const fileBuffer = await executeStage("read", "filesystem.read", () => readFile(filename));
    const document = await executeStage("read", "reader.read", () => reader.read(fileBuffer));
    const parsed = await executeStage("read", "parsed.parse", () => parser.parse(document));

    if (!(parsed instanceof DrasfzDocument)) {
      throw new DrasfzValidationError(
        "Parser returned an invalid document. Expected an instance of DrasfzDocument."
      );
    }

    return parsed as T;
  }
}
