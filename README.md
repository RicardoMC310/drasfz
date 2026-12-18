# Drasfz

> **Status: alpha / in active development.** The API and file format may change between minor versions. It is already usable for efficiently storing important structured data and for interpreting `.docx` documents.

**Drasfz** (*Document Reader And Storage Format with ZStandard*) is a TypeScript library for Node.js that provides an extensible infrastructure for reading documents, converting them into structured representations, and persisting application data in a compact `.drasfz` file.

It combines three capabilities:

- **Document reading** — extract and interpret external file formats through pluggable readers and parsers (currently: `.docx`).
- **Structured serialization** — encode application objects into a generic value model (`DrasfzValue`) and serialize it to a Drasfz-specific XML representation.
- **Compact storage** — compress the serialized payload with [Zstandard](https://facebook.github.io/zstd/) and write it as a `.drasfz` file.

In a real test with a ~6.6 KB `.docx` document, the interpreted content was stored in a ~1.8 KB `.drasfz` file (about **72.7% smaller**). Results depend on the input data, but the format is designed to save space while preserving structure.

## Why Drasfz exists

Applications often need to handle multiple document formats (DOCX, CSV, JSON, spreadsheets, etc.) and also persist their own domain objects. That usually means stitching together several unrelated libraries for extraction, parsing, serialization, compression, and storage.

Drasfz aims to provide a single, modular infrastructure for that workflow while keeping responsibilities separated:

- A **reader** extracts relevant bytes from an input file.
- A **parser** interprets those bytes into a usable structure.
- A **codec** maps your domain objects to/from a generic Drasfz value.
- The **XML serializer/deserializer + Zstandard compressor** handle the `.drasfz` persistence format.

The library is intentionally **independent of consumer domain models**. Drasfz does not know your classes (`User`, `Invoice`, etc.). You provide a codec that defines how your data is encoded and decoded.

## Features (current)

- Generic recursive data model: `DrasfzValue` / `DrasfzData` / `DrasfzPrimitive`.
- `DrasfzCodec<T>` contract for domain ↔ Drasfz value mapping.
- `.drasfz` persistence pipeline: `save -> codec.encode -> XML serialize -> Zstd compress -> file`.
- Restore pipeline: `load -> file -> Zstd decompress -> XML parse -> deserialize -> codec.decode`.
- DOCX reading pipeline: `.docx -> reader -> parser -> DrasfzDocx` document model.
- Generic `read<T extends DrasfzDocument = DrasfzDocument>()` with runtime validation of the `DrasfzDocument` base class.
- Pluggable DOCX readers/parsers (use the defaults or provide your own).
- Built-in `DrasfzDocxCodec` for encoding/decoding interpreted DOCX documents.
- `DrasfzDocument` abstract base class for interpreted documents (`DrasfzDocx` extends it).
- Typed errors: `DrasfzError`, `DrasfzValidationError`, `DrasfzConfigError`, `DrasfzFileError`, `DrasfzPipelineError`, `DrasfzSerializationError`, `DrasfzDeserializationError`, `DrasfzFormatError`, `DrasfzCompressionError`, `DrasfzDecompressionError`, `DrasfzXMLParseError`.
- Input validation at API boundaries (configuration, filename, file type, constructors and constructor args).
- Runtime validation in XML/Zstd/DOCX layers (XML syntax, value shape, UTF-8, Zstandard frame signature, DOCX structure, codec data).
- Stage-level error wrapping for `save`, `load` and `read` (`"<operation>: failed during <stage>"`, preserving the original error in `cause`).
- Automatic extension handling: `.drasfz` / `.docx` is appended when missing; a mismatched extension is rejected.
- TypeScript declarations included (ESM package).

## Installation

```bash
npm install @rickmc310/drasfz
```

### Requirements

- **Node.js** (ESM environment). The package is published as an ES module (`"type": "module"`).
- **TypeScript** is optional for consumers, but type declarations are included.

The package ships with its runtime dependencies (including `@mongodb-js/zstd`, `fast-xml-parser`, `fast-xml-validator`, `yauzl`, and `zod`).

## Public exports

```ts
import {
  Drasfz,
  DrasfzDocx,
  DrasfzDocxCodec,
  DrasfzDocxFileReader,
  DrasfzDocxFileParser,
  DrasfzDocument,
  DrasfzError,
  DrasfzConfigError,
  DrasfzFileError,
  DrasfzPipelineError,
  DrasfzValidationError,
  DrasfzSerializationError,
  DrasfzDeserializationError,
  DrasfzFormatError,
  DrasfzCompressionError,
  DrasfzDecompressionError,
  DrasfzXMLParseError
} from "@rickmc310/drasfz";

import type {
  DrasfzCodec,
  DrasfzCodecConstructor,
  DrasfzValue,
  DrasfzData,
  DrasfzPrimitive,
  DrasfzFileTypeAllowed,
  DrasfzFileReader,
  DrasfzFileReaderConstructor,
  DrasfzFileParser,
  DrasfzFileParserConstructor
} from "@rickmc310/drasfz";
```

`DrasfzDocument` is exported as a value, so it can be extended by custom document classes.

## Core concepts

### `DrasfzValue` (generic data model)

`DrasfzValue` is the intermediate representation used by Drasfz for serialization. It is a recursive, JSON-like structure:

```ts
export type DrasfzPrimitive = number | string | boolean | null;

export interface DrasfzValue {
  [key: string]: DrasfzData;
}

export type DrasfzData = DrasfzPrimitive | DrasfzData[] | DrasfzValue;
```

Example:

```ts
import type { DrasfzValue } from "@rickmc310/drasfz";

const data: DrasfzValue = {
  id: 10,
  title: "Devotional",
  published: true,
  author: {
    id: 1,
    name: "Ricardo"
  },
  tags: ["bible", "christianity"],
  blocks: [
    {
      type: "paragraph",
      content: "Example content"
    }
  ],
  note: null
};
```

Supported value kinds: strings, numbers, booleans, `null`, arrays, objects, and nested combinations of them.

### Codec (`DrasfzCodec<T>`)

A codec defines how your application type is converted to/from `DrasfzValue`:

```ts
import type { DrasfzCodec, DrasfzValue } from "@rickmc310/drasfz";

export interface DrasfzCodec<T = unknown> {
  encode(data: T): DrasfzValue;
  decode(data: DrasfzValue): T;
}
```

Drasfz does not auto-serialize arbitrary classes. This keeps the library decoupled from your domain model and lets you control validation and mapping.

#### Custom codec example

```ts
import type { DrasfzCodec, DrasfzValue } from "@rickmc310/drasfz";

type User = {
  id: number;
  name: string;
};

export class UserCodec implements DrasfzCodec<User> {
  encode(user: User): DrasfzValue {
    return {
      id: user.id,
      name: user.name
    };
  }

  decode(data: DrasfzValue): User {
    return {
      id: data.id as number,
      name: data.name as string
    };
  }
}
```

You can also validate input inside `decode` (for example with Zod) if your application needs stricter guarantees. Validation is the consumer's choice; Drasfz does not require a specific validator for your codecs.

## Persisting data (`save` / `load`)

The `Drasfz` class orchestrates the full persistence flow.

```ts
import { Drasfz } from "@rickmc310/drasfz";

const drasfz = new Drasfz();
```

### Save

```ts
await drasfz.save({
  filename: "user",
  data: { id: 1, name: "Ricardo" },
  codec: UserCodec
});
```

`save()` does the following:

1. Validates the configuration object, filename, codec constructor and `codecArgs` array.
2. Resolves the filename with `DrasfzPathFileSystem` (adds `.drasfz` when missing; rejects a different explicit extension).
3. Instantiates the codec and runs `encode()`.
4. Serializes the resulting `DrasfzValue` to Drasfz XML (with runtime value validation).
5. Compresses the XML with Zstandard.
6. Writes the compressed buffer to disk.
7. Wraps unexpected failures in `DrasfzPipelineError`, preserving the original error as `cause`.

> **Note:** `save()` appends `.drasfz` automatically when no extension is provided. `filename: "user"` writes `user.drasfz`, and `filename: "user.drasfz"` also writes `user.drasfz`. An explicit different extension (e.g. `user.json`) is rejected with `DrasfzValidationError`.

`save()` returns `Promise<void>`. The `data` type is inferred from the codec/data; you can also pass the generic explicitly when needed (e.g. `drasfz.save<User>(...)`).

### Load

```ts
const user = await drasfz.load({
  filename: "user",
  codec: UserCodec
});

console.log(user);
```

`load()` does the reverse:

1. Validates the configuration object, filename, codec constructor and `codecArgs`.
2. Resolves the filename to `.drasfz`.
3. Instantiates the codec.
4. Reads the file.
5. Decompresses the Zstandard payload.
6. Parses and deserializes the XML into `DrasfzValue`.
7. Decodes the value with the codec and returns it.
8. Wraps unexpected failures in `DrasfzPipelineError`, preserving the original error as `cause`.

> **Note:** `load()` uses the same filename resolution as `save()`.

`load()` returns `Promise<T>`. The result type is usually inferred from the codec (`T` comes from `DrasfzCodec<T>`). If TypeScript cannot infer it in your context, type it explicitly:

```ts
const user = await drasfz.load<User>({
  filename: "user",
  codec: UserCodec
});
```

### Codec constructor arguments

Both `save()` and `load()` accept optional `codecArgs`, which are forwarded to the codec constructor. `codecArgs` must be an array when present; otherwise a `DrasfzConfigError` is thrown.

```ts
await drasfz.save({
  filename: "user",
  data: user,
  codec: UserCodec,
  codecArgs: [/* ...constructor args */]
});
```

## Error handling and validation (current)

### Typed errors

```ts
class DrasfzError extends Error {
  constructor(message: string, options?: ErrorOptions);
}

class DrasfzValidationError extends DrasfzError {}
class DrasfzConfigError extends DrasfzError {}
class DrasfzFileError extends DrasfzError {}
class DrasfzPipelineError extends DrasfzError {}
class DrasfzSerializationError extends DrasfzError {}
class DrasfzDeserializationError extends DrasfzError {}
class DrasfzFormatError extends DrasfzError {}
class DrasfzCompressionError extends DrasfzError {}
class DrasfzDecompressionError extends DrasfzError {}
class DrasfzXMLParseError extends DrasfzError {}
```

- `DrasfzValidationError`: invalid configuration shape, filename, file type, parser output, or invalid codec data.
- `DrasfzConfigError`: invalid constructor/args passed to the library.
- `DrasfzFileError`: file input/read errors (used by DOCX reader/parser and exported for consumers).
- `DrasfzPipelineError`: a failure in one of the internal stages (constructor/encode/serialize/compress/read/decompress/parse/deserialize/decode). The original error is kept in `error.cause`.
- `DrasfzSerializationError`: invalid data passed to XML serialization (unsupported value/type, non-finite number, circular reference, sparse array, symbol key, non-plain object, invalid root).
- `DrasfzDeserializationError`: declared/exported deserialization error class.
- `DrasfzFormatError`: invalid or unsupported Drasfz/XML format/content during deserialization or DOCX parsing.
- `DrasfzCompressionError`: invalid compression input or Zstandard compression failure.
- `DrasfzDecompressionError`: invalid compressed payload (including missing Zstandard signature) or decompression/UTF-8 decode failure.
- `DrasfzXMLParseError`: invalid XML input/syntax or unexpected XML parser result.

> **Note:** when using `Drasfz.save()`, `Drasfz.load()` or `Drasfz.read()`, lower-layer errors (including the typed errors above) are wrapped by `executeStage()` into `DrasfzPipelineError` with the original error in `cause` (except errors that are already `DrasfzPipelineError`).

Example:

```ts
import {
  Drasfz,
  DrasfzError,
  DrasfzFormatError,
  DrasfzPipelineError,
  DrasfzValidationError
} from "@rickmc310/drasfz";

try {
  await drasfz.load({ filename: "user", codec: UserCodec });
} catch (error) {
  if (error instanceof DrasfzValidationError) {
    // bad input (e.g. empty filename, invalid parser output)
  } else if (error instanceof DrasfzPipelineError) {
    console.error(error.message); // "load: failed during zstd.decompress"
    console.error(error.cause);   // original error (e.g. DrasfzDecompressionError)
  } else if (error instanceof DrasfzError) {
    // other known Drasfz errors
  } else {
    throw error;
  }
}
```

### Validation performed by `Drasfz`

- `conf` must be a non-null, non-array object.
- `filename` must be a non-empty string.
- `codec`, `reader` and `parser` must be constructable functions when provided.
- `codecArgs`, `readerArgs` and `parserArgs` must be arrays when provided.
- `type` in `read()` must be a supported type (`"docx"` in this version).
- A file extension must match the operation: `.drasfz` for `save`/`load`, `.docx` for `read` (extension is added when missing).
- The value returned by a parser in `read()` must be an instance of `DrasfzDocument`; a plain object with `text()`/`type()` is rejected with:
  `Parser returned an invalid document. Expected an instance of DrasfzDocument.`

This last check happens **after** the `read` stages and throws `DrasfzValidationError` directly (it is not wrapped in `DrasfzPipelineError`).

### Validation performed by lower layers

- **XML serializer**: root must be a plain object; values must be finite numbers/strings/booleans/null/plain objects/arrays; circular references, sparse arrays, symbol keys and unsupported objects/types are rejected with `DrasfzSerializationError` (with a value path like `$`, `$.author.name`, `tags[0]`).
- **XML parser**: input must be a non-empty string; XML syntax is validated with `fast-xml-validator` before parsing; parse results must be an array; failures throw `DrasfzXMLParseError` (with parser context such as `XML` or `DOCX document.xml`).
- **XML deserializer**: validates root/data structure, root data type (`object`), property/item shape, duplicate properties, missing value/object/array elements, supported types, finite numbers and strict booleans (`"true"`/`"false"`); failures throw `DrasfzFormatError` with a path.
- **Zstandard compressor**: compress input must be a non-empty string; compressed input must be a non-empty Buffer with Zstandard frame signature (`28 B5 2F FD`); UTF-8 decode is strict (fatal); failures throw `DrasfzCompressionError` / `DrasfzDecompressionError`.
- **DOCX reader**: input must be a non-empty Buffer; invalid/unreadable ZIP archives throw `DrasfzDocxFormatError` (internal class extending `DrasfzFileError`); missing `word/document.xml` and read/stream failures throw `DrasfzFileError`/`DrasfzDocxFormatError`.
- **DOCX parser**: input must be a non-empty Buffer; content must be valid UTF-8; XML must parse; `w:document` and `w:body` are required; failures throw `DrasfzFileError` / `DrasfzFormatError`.
- **DOCX codec**: `decode()` and `encode()` validate block structure with Zod and throw `DrasfzValidationError` (the original Zod error is kept in `cause`).

### Stage names used in errors

`save`: `codec.new`, `codec.encode`, `xml.serialize`, `zstd.compress`, `filesystem.write`.

`load`: `codec.new`, `filesystem.read`, `zstd.decompress`, `xml.parse`, `xml.deserialize`, `codec.decode`.

`read`: `reader.new`, `parser.new`, `filesystem.read`, `reader.read`, `parsed.parse`.

## The `.drasfz` file format (current implementation)

A `.drasfz` file is **not plain XML**. It is a Zstandard-compressed payload whose decompressed content is a Drasfz XML document.

### Write flow

```text
Application object
  -> Codec.encode()
  -> DrasfzValue
  -> XML serializer
  -> XML string
  -> Zstandard compress
  -> .drasfz file
```

### Read flow

```text
.drasfz file
  -> Zstandard decompress
  -> XML string
  -> XML parser
  -> XML deserializer
  -> DrasfzValue
  -> Codec.decode()
  -> Application object
```

### XML representation

The serializer emits a Drasfz-specific XML structure (not a JSON copy). It preserves value types and nested structures.

Example (simplified):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<drasfz>
  <data type="object">
    <property name="id" type="number">
      <value>10</value>
    </property>

    <property name="title" type="string">
      <value>Devotional</value>
    </property>

    <property name="published" type="boolean">
      <value>true</value>
    </property>

    <property name="author" type="object">
      <object>
        <property name="name" type="string">
          <value>Ricardo</value>
        </property>
      </object>
    </property>

    <property name="tags" type="array">
      <array>
        <item type="string">
          <value>bible</value>
        </item>
        <item type="string">
          <value>christianity</value>
        </item>
      </array>
    </property>

    <property name="note" type="null"></property>
  </data>
</drasfz>
```

Supported serialized types: `string`, `number`, `boolean`, `null`, `object`, `array`.

Implementation details (current):

- The root object is serialized under `<drasfz><data type="object"> ... </data></drasfz>`.
- Object entries are serialized as `<property name="..." type="...">`.
- Array entries are serialized as `<item type="...">`.
- Primitive values are stored in `<value>...</value>`.
- `null` is represented by `type="null"` with empty content.
- XML text/attribute escaping is applied during serialization.
- The serializer validates runtime values before emitting XML (plain object root, finite numbers, no circular refs, no sparse arrays, no symbol keys, no unsupported object instances/types).
- The deserializer validates format/shape and supported types, throwing `DrasfzFormatError` with a path when data is invalid.

### Zstandard compression

- Compression uses `@mongodb-js/zstd`.
- The current implementation compresses with Zstandard level **22**.
- Decompression validates the Zstandard frame signature (`28 B5 2F FD`) before attempting to decompress.
- Decompression decodes XML as UTF-8 using a fatal decoder.
- Compression/decompression failures throw `DrasfzCompressionError` / `DrasfzDecompressionError` (wrapped as `DrasfzPipelineError` when called through `Drasfz.save()` / `Drasfz.load()`).

> **Format note:** the repository includes a `format.xml` example showing a possible metadata block (format version, compression info, sizes). The current serializer/deserializer implementation does **not** emit or read metadata yet; it serializes/deserializes the `data` payload shown above.

## Reading documents

Drasfz separates document ingestion into two components:

- **File Reader** (`DrasfzFileReader`) — receives the source file `Buffer` and returns an extracted `Buffer` for parsing.
- **File Parser** (`DrasfzFileParser<T>`) — receives that extracted `Buffer` and returns an interpreted result.

This separation lets you swap extraction or interpretation independently.

### Document contract

`DrasfzDocument` is an **abstract class** (not just an interface):

```ts
export abstract class DrasfzDocument {
  text(): string { return ""; }
  type(): string { return "<no-type>"; }
}
```

Concrete documents extend it (for example, `DrasfzDocx extends DrasfzDocument`). `read()` validates the parser output with `instanceof DrasfzDocument`, so a parser used with `read()` must return an instance of that class — a plain object with `text()`/`type()` methods is rejected.

Because `DrasfzDocument` is exported as a value, you can define your own document classes:

```ts
import { DrasfzDocument } from "@rickmc310/drasfz";

class MyDocument extends DrasfzDocument {
  constructor(private readonly lines: string[]) {
    super();
  }

  override text(): string {
    return this.lines.join("\n");
  }

  override type(): string {
    return "my-document";
  }
}
```

### Reader contract

```ts
import type { DrasfzFileReader } from "@rickmc310/drasfz";

export interface DrasfzFileReader {
  read(file: Buffer): Promise<Buffer>;
}
```

### Parser contract

```ts
import type { DrasfzFileParser } from "@rickmc310/drasfz";

export interface DrasfzFileParser<T = DrasfzDocument> {
  parse(text: Buffer): Promise<T>;
}
```

For a parser passed to `Drasfz.read()`, `T` must be a document class that extends `DrasfzDocument` (or the built-in `DrasfzDocx`), because `read()` checks the result with `instanceof DrasfzDocument`.

### Pipeline registry

The default pipelines are exported as `DrasfzDefaultPipeline` from `./core/drasfz.js` internally (it is **not** re-exported from the package root). It is currently keyed by `DrasfzFileTypeAllowed` (`"docx"`):

```ts
type DrasfzFileTypeAllowed = "docx";

export const DrasfzDefaultPipeline: {
  [key: string]: DrasfzPipeline;
} = {
  docx: {
    reader: DrasfzDocxFileReader,
    parser: DrasfzDocxFileParser
  }
};
```

### Reading a DOCX (default pipeline)

```ts
import { Drasfz } from "@rickmc310/drasfz";

const drasfz = new Drasfz();

const doc = await drasfz.read({
  filename: "genesis1",
  type: "docx"
});

console.log(doc.type()); // "docx"
console.log(doc.text()); // extracted paragraph text joined by newlines
```

`read<T extends DrasfzDocument = DrasfzDocument>()` returns `Promise<T>`. Without a generic, the type is the abstract base class `DrasfzDocument`, so DOCX-specific members like `blocks()` are not available:

```ts
const doc = await drasfz.read({ filename: "genesis1", type: "docx" });

// doc.blocks() is not available on DrasfzDocument.
```

Pass `DrasfzDocx` as the generic when you know the default DOCX pipeline produced the document:

```ts
import type { DrasfzDocx } from "@rickmc310/drasfz";

const doc = await drasfz.read<DrasfzDocx>({
  filename: "genesis1",
  type: "docx"
});

console.log(doc.blocks());
```

The generic is a **compile-time assertion only**. At runtime, `read()` checks `parsed instanceof DrasfzDocument`; it does not verify `instanceof T`. Use a specific generic only when the pipeline/parser guarantees that subclass.

How the default DOCX pipeline works:

- `Drasfz.read()` resolves `${filename}.docx` (adds the extension when missing).
- `DrasfzDocxFileReader` opens the DOCX (ZIP) and extracts `word/document.xml`.
- `DrasfzDocxFileParser` parses that XML and builds a `DrasfzDocx` document.
- `read()` then verifies `parsed instanceof DrasfzDocument`; if that fails, it throws `DrasfzValidationError`.
- Any stage failure is wrapped in `DrasfzPipelineError`, with the original error in `cause`.

### DOCX document model (`DrasfzDocx`)

`DrasfzDocx` extends the `DrasfzDocument` abstract class:

```ts
export abstract class DrasfzDocument {
  text(): string { return ""; }
  type(): string { return "<no-type>"; }
}
```

`DrasfzDocx` overrides `text()`/`type()` and exposes:

- `blocks()` — returns the parsed block array.
- `text()` — returns block contents joined with `\n`.
- `type()` — returns `"docx"`.

Current block shape (paragraph-focused):

```ts
type DocxDocumentBlock = {
  type: "paragraph";
  content: string;
  style?: string;
};
```

The default DOCX parser extracts paragraph blocks (`w:p`), reads the paragraph style (when present), concatenates run text (`w:r`), and preserves empty paragraphs as blocks. It also validates the input buffer, UTF-8 content, and required DOCX XML structure (`w:document`, `w:body`).

### Using a custom parser

You can replace only the parser while keeping the default DOCX reader. Since `read()` checks the result with `instanceof DrasfzDocument`, return a built-in document instance such as `DrasfzDocx`:

```ts
import { Drasfz, DrasfzDocx } from "@rickmc310/drasfz";
import type { DrasfzFileParser } from "@rickmc310/drasfz";

class MyDocxParser implements DrasfzFileParser<DrasfzDocx> {
  async parse(text: Buffer): Promise<DrasfzDocx> {
    const xml = text.toString("utf-8");

    return new DrasfzDocx([
      {
        type: "paragraph",
        content: xml
      }
    ]);
  }
}

const drasfz = new Drasfz();

const result = await drasfz.read({
  filename: "genesis1",
  type: "docx",
  parser: MyDocxParser
});
```

Returning a plain object like `{ text: () => ..., type: () => ... }` is not enough: `read()` will throw `DrasfzValidationError`.

When you override only the parser, the default reader still extracts `word/document.xml` and passes its bytes to your parser.

### Using a custom reader + parser

You can replace both stages. The reader and parser must be compatible with each other (the parser must understand the bytes produced by the reader).

```ts
import { Drasfz, DrasfzDocument } from "@rickmc310/drasfz";
import type { DrasfzFileReader, DrasfzFileParser } from "@rickmc310/drasfz";

class RawTextReader implements DrasfzFileReader {
  async read(file: Buffer): Promise<Buffer> {
    // Example: convert/extract content using your own strategy
    return file;
  }
}

class LinesDocument extends DrasfzDocument {
  constructor(private readonly lines: string[]) {
    super();
  }

  override text(): string {
    return this.lines.join("\n");
  }

  override type(): string {
    return "lines";
  }
}

class LinesParser implements DrasfzFileParser<LinesDocument> {
  async parse(text: Buffer): Promise<LinesDocument> {
    return new LinesDocument(text.toString("utf-8").split(/\r?\n/));
  }
}

const drasfz = new Drasfz();

const document = await drasfz.read<LinesDocument>({
  filename: "genesis1",
  type: "docx",
  reader: RawTextReader,
  parser: LinesParser
});
```

The parser must return an object that passes `instanceof DrasfzDocument`; extending the exported base class satisfies that check. Note that `read<LinesDocument>()` only types the result — the runtime check is still against `DrasfzDocument`, not `LinesDocument`.

`read()` also accepts `readerArgs` and `parserArgs` to pass constructor arguments to custom implementations. Those arrays are validated and forwarded with `new Reader(...readerArgs ?? [])` / `new Parser(...parserArgs ?? [])`.

## DOCX codec (`DrasfzDocxCodec`)

`DrasfzDocxCodec` converts a `DrasfzDocx` document to/from `DrasfzValue`. This is useful when you want to store an interpreted DOCX document in the compact `.drasfz` format.

```ts
import { Drasfz, DrasfzDocxCodec } from "@rickmc310/drasfz";
import type { DrasfzDocx } from "@rickmc310/drasfz";

const drasfz = new Drasfz();

// 1) Read and interpret a DOCX
const doc = await drasfz.read<DrasfzDocx>({
  filename: "genesis1",
  type: "docx"
});

// 2) Store the interpreted document as .drasfz
await drasfz.save({
  filename: "genesis1",
  data: doc,
  codec: DrasfzDocxCodec
});

// 3) Restore it later
const restored = await drasfz.load({
  filename: "genesis1",
  codec: DrasfzDocxCodec
});

console.log(restored.text());
```

Notes about the current DOCX codec implementation:

- `decode()` validates the input shape with Zod before rebuilding the document.
- `encode()` validates the document block structure with Zod before serializing.
- Invalid input in `decode()` / `encode()` throws `DrasfzValidationError` (with the original Zod error in `cause`).
- `encode()` serializes paragraph blocks (`type`, `content`, `style`).
- A paragraph `style` is included only when it is defined.

## API reference (summary)

### `class Drasfz`

- `save<T, C>(conf): Promise<void>`
  - `conf.data: T` — data to encode.
  - `conf.filename: string` — filename; `.drasfz` is added when missing.
  - `conf.codec: DrasfzCodecConstructor<T>` — codec class.
  - `conf.codecArgs?: ConstructorParameters<C>` — optional codec constructor args.
  - Validates config/filename/constructor/args, then runs the stages `codec.new -> codec.encode -> xml.serialize -> zstd.compress -> filesystem.write`.
  - The `T` type is normally inferred from the codec/data; you can set it explicitly with `save<T>(...)` if needed.
- `load<T, C>(conf): Promise<T>`
  - `conf.filename: string` — filename; `.drasfz` is added when missing.
  - `conf.codec: DrasfzCodecConstructor<T>` — codec class.
  - `conf.codecArgs?: ConstructorParameters<C>` — optional codec constructor args.
  - Validates config/filename/constructor/args, then runs the stages `codec.new -> filesystem.read -> zstd.decompress -> xml.parse -> xml.deserialize -> codec.decode`.
  - Returns the decoded value as `T` (inferred from the codec). If inference is not available, pass the generic explicitly: `load<User>(...)`.
- `read<T extends DrasfzDocument = DrasfzDocument>(conf): Promise<T>`
  - `conf.filename: string` — filename; the source extension is added when missing.
  - `conf.type: DrasfzFileTypeAllowed` — source file type (currently only `"docx"`).
  - `conf.reader?: DrasfzFileReaderConstructor` — optional custom reader.
  - `conf.readerArgs?: unknown[]` — optional reader constructor args.
  - `conf.parser?: DrasfzFileParserConstructor<DrasfzDocument>` — optional custom parser.
  - `conf.parserArgs?: unknown[]` — optional parser constructor args.
  - Runs stages `reader.new -> parser.new -> filesystem.read -> reader.read -> parsed.parse`.
  - After `parsed.parse`, validates `parsed instanceof DrasfzDocument` and throws `DrasfzValidationError` if it fails.
  - Returns the parser result as `T`; the default is `DrasfzDocument`. The generic is not validated at runtime (`instanceof T` is not checked). Use `read<DrasfzDocx>(...)` when the pipeline guarantees that subclass.

### Document base class

- `DrasfzDocument` — abstract class for interpreted documents; default `text()` returns `""` and default `type()` returns `"<no-type>"`. Exported as a value so custom document classes can extend it.

### Built-in DOCX classes

- `DrasfzDocxFileReader` — extracts `word/document.xml` from a DOCX buffer.
- `DrasfzDocxFileParser` — parses DOCX XML into a `DrasfzDocx` (paragraph blocks).
- `DrasfzDocx` — interpreted DOCX document (`blocks()`, `text()`, `type()`).
- `DrasfzDocxCodec` — codec for `DrasfzDocx` <-> `DrasfzValue`.

### Errors and helpers

- `DrasfzError` — base class for library errors.
- `DrasfzValidationError` — invalid input/filename/type/parser output/codec data.
- `DrasfzConfigError` — invalid constructor or args.
- `DrasfzFileError` — file input/read/format-related errors.
- `DrasfzPipelineError` — stage failure wrapper (message: `<operation>: failed during <stage>`; original error in `cause`).
- `DrasfzSerializationError` — invalid runtime value for XML serialization.
- `DrasfzDeserializationError` — exported deserialization error class.
- `DrasfzFormatError` — invalid Drasfz/XML/DOCX content format.
- `DrasfzCompressionError` — Zstandard compression error.
- `DrasfzDecompressionError` — Zstandard decompression/signature/UTF-8 decode error.
- `DrasfzXMLParseError` — XML syntax/parser error.
- `DrasfzFileTypeAllowed` — type: currently `"docx"`.

## Limitations (current alpha)

- **Alpha API/format:** breaking changes may happen in `0.x` releases.
- **Supported document reading type:** only `"docx"` is currently supported by `Drasfz.read()`.
- **Generic `read<T>()` is not runtime-validated:** `read()` only checks `instanceof DrasfzDocument`, not `instanceof T`; passing `read<DrasfzDocx>()` is a compile-time assertion.
- **DOCX parsing scope:** the default parser extracts paragraph blocks (`w:p`) and paragraph style; it does not yet model tables, images, lists, hyperlinks, headers/footers, rich inline formatting, etc.
- **No renderer layer yet:** there is no built-in HTML/Markdown renderer in the current implementation.
- **No format metadata yet:** the serializer/deserializer does not currently write/read a metadata block (version/compression metadata) in `.drasfz` files.
- **Fixed compression level:** Zstandard compression level is currently fixed to `22` in the implementation.
- **No automatic class serialization:** you must provide a codec for your domain objects.
- **Filesystem-based convenience API:** `save()`/`load()`/`read()` work with filenames/paths and Node.js filesystem APIs.
- **Validation is still evolving:** core boundaries (XML serialization/deserialization/parsing, Zstandard payloads, DOCX read/parse/codec, and public config/filename checks) now have explicit runtime validation, but some deeper format/semantic cases may still be missing in this alpha.
- **Stage wrapping:** when using `Drasfz.save/load/read`, most lower-layer errors are surfaced as `DrasfzPipelineError` (inspect `cause` for the specific typed error such as `DrasfzFormatError`, `DrasfzXMLParseError`, `DrasfzCompressionError`, etc.).

## Roadmap / planned (not implemented yet)

The following ideas are planned or being explored, but are **not available in the current alpha implementation** unless explicitly stated above:

- Support for more input formats (e.g. TXT, JSON, JSONL, CSV, XLSX, YAML, TOML).
- More document block types and richer intermediate representations (headings, tables, images, lists, links, inline styles).
- Document renderers (e.g. HTML, Markdown, plain text) with custom renderer support.
- More extensible registration/selection of readers/parsers/renderers.
- Custom source handling through a user-provided filesystem/reader abstraction (e.g. custom file system reader) and custom type support.
- `.drasfz` format evolution with explicit metadata/versioning and compatibility/migration strategies.
- Deeper validation coverage and even more granular error surfaces across all layers.

## Development (local)

```bash
npm install
npm run build
```

The TypeScript source lives in `src/` and is compiled to `dist/`.

## License

MIT (see `package.json`).
