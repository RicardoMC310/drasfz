import type { DrasfzDocument } from "../document/document.interface.js";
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

type DrasfzFileTypeAllowed = "docx";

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

const DrasfzDefaultPipeline = {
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

  constructor() {
    this.xmlParser = new DrasfzXMLParser();
    this.xmlDeserializer = new DrasfzXMLDeserializer();
    this.xmlSerializer = new DrasfzXMLSerializer();
    this.xmlCompressor = new DrasfzXMLZSTDCompress();
  }

  public async save<T, C extends DrasfzCodecConstructor<T> = DrasfzCodecConstructor<T>>(conf: DrasfzSaveType<T, C>): Promise<void> {
    const codec = new conf.codec(...conf.codecArgs ?? []);

    const data = codec.encode(conf.data);
    const xmlSerialized = this.xmlSerializer.serialize(data);

    const compress = await this.xmlCompressor.compress(xmlSerialized);

    await writeFile(conf.filename + ".drasfz", compress, "binary");
  }

  public async load<T, C extends DrasfzCodecConstructor<T> = DrasfzCodecConstructor<T>>(conf: DrasfzLoadType<T, C>): Promise<T> {
    const codec = new conf.codec(...conf.codecArgs ?? []);

    const fileTextBuffer = await readFile(conf.filename + ".drasfz");
    const decompress = await this.xmlCompressor.decompress(fileTextBuffer);

    const xmlParsed = this.xmlParser.parse(decompress);

    const data = this.xmlDeserializer.deserialize(xmlParsed);

    return codec.decode(data);
  }

  public async read<
    T = DrasfzDocument, 
    C extends DrasfzFileReaderConstructor = DrasfzFileReaderConstructor,
    P extends DrasfzFileParserConstructor<T> = DrasfzFileParserConstructor<T>
  >(conf: DrasfzReadType<T, C, P>): Promise<T> {
    const fileBuffer = await readFile(conf.filename + DrasfzExtFile[conf.type]);

    let reader: DrasfzFileReader = new DrasfzDefaultPipeline[conf.type].reader;
    let parser: DrasfzFileParser = new DrasfzDefaultPipeline[conf.type].parser;

    if (conf.reader) 
      reader = new conf.reader(...conf.readerArgs ?? []);

    if (conf.parser)
      parser = new conf.parser(...conf.parserArgs ?? []);

    const document = await reader.read(fileBuffer);
    const parsed = await parser.parse(document);

    return parsed as T;
  }
}
