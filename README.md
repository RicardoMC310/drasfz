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
- `.drasfz` persistence pipeline: `encode -> XML serialize -> Zstd compress -> file`.
- Restore pipeline: `file -> Zstd decompress -> XML parse -> deserialize -> decode`.
- DOCX reading pipeline: `.docx -> reader -> parser -> DrasfzDocx` document model.
- Pluggable DOCX readers/parsers (use the defaults or provide your own).
- Built-in `DrasfzDocxCodec` for encoding/decoding interpreted DOCX documents.
- TypeScript declarations included (ESM package).

## Installation

```bash
npm install @rickmc310/drasfz
```

### Requirements

- **Node.js** (ESM environment). The package is published as an ES module (`"type": "module"`).
- **TypeScript** is optional for consumers, but type declarations are included.

The package ships with its runtime dependencies (including `@mongodb-js/zstd`, `fast-xml-parser`, `yauzl`, and `zod`).

## Public exports

```ts
import {
  Drasfz,
  DrasfzDocx,
  DrasfzDocxCodec,
  DrasfzDocxFileReader,
  DrasfzDocxFileParser
} from "@rickmc310/drasfz";

import type {
  DrasfzCodec,
  DrasfzCodecConstructor,
  DrasfzValue,
  DrasfzData,
  DrasfzPrimitive,
  DrasfzFileReader,
  DrasfzFileReaderConstructor,
  DrasfzFileParser,
  DrasfzFileParserConstructor,
  DrasfzDocument
} from "@rickmc310/drasfz";
```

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

1. Instantiates the codec (`new codec(...codecArgs ?? [])`).
2. Encodes your data to `DrasfzValue`.
3. Serializes the value to Drasfz XML.
4. Compresses the XML with Zstandard.
5. Writes the result to `${filename}.drasfz`.

> **Note:** `save()` appends `.drasfz` automatically.

`save()` returns `Promise<void>`. The `data` type is inferred from the codec; you can also pass the generic explicitly when needed (e.g. `drasfz.save<User>(...)`).

### Load

```ts
const user = await drasfz.load({
  filename: "user",
  codec: UserCodec
});

console.log(user);
```

`load()` does the reverse:

1. Instantiates the codec.
2. Reads `${filename}.drasfz`.
3. Decompresses the Zstandard payload.
4. Parses and deserializes the XML into `DrasfzValue`.
5. Decodes the value with your codec and returns it.

> **Note:** `load()` also appends `.drasfz` automatically.

`load()` returns `Promise<T>`. The result type is usually inferred from the codec (`T` comes from `DrasfzCodec<T>`). If TypeScript cannot infer it in your context, type it explicitly:

```ts
const user = await drasfz.load<User>({
  filename: "user",
  codec: UserCodec
});
```

### Codec constructor arguments

Both `save()` and `load()` accept optional `codecArgs`, which are forwarded to the codec constructor:

```ts
await drasfz.save({
  filename: "user",
  data: user,
  codec: UserCodec,
  codecArgs: [/* ...constructor args */]
});
```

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

### Zstandard compression

- Compression uses `@mongodb-js/zstd`.
- The current implementation compresses with Zstandard level **22**.
- Decompression returns the UTF-8 XML payload before parsing/deserialization.

> **Format note:** the repository includes a `format.xml` example showing a possible metadata block (format version, compression info, sizes). The current serializer/deserializer implementation does **not** emit or read metadata yet; it serializes/deserializes the `data` payload shown above.

## Reading documents

Drasfz separates document ingestion into two components:

- **File Reader** (`DrasfzFileReader`) — receives the source file `Buffer` and returns an extracted `Buffer` for parsing.
- **File Parser** (`DrasfzFileParser<T>`) — receives that extracted `Buffer` and returns an interpreted result.

This separation lets you swap extraction or interpretation independently.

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

export interface DrasfzFileParser<T = unknown> {
  parse(text: Buffer): Promise<T>;
}
```

### Reading a DOCX (default pipeline)

```ts
import { Drasfz } from "@rickmc310/drasfz";
import type { DrasfzDocx } from "@rickmc310/drasfz";

const drasfz = new Drasfz();

const doc = await drasfz.read<DrasfzDocx>({
  filename: "genesis1",
  type: "docx"
});

console.log(doc.type());   // "docx"
console.log(doc.text());   // extracted paragraph text joined by newlines
console.log(doc.blocks()); // DrasfzDocx-specific (paragraph blocks)
```

`read()` returns `Promise<T>` where `T` defaults to `DrasfzDocument` (the minimal `text()`/`type()` interface). When you use the default DOCX pipeline and need DOCX-specific members like `blocks()`, pass `DrasfzDocx` as the generic type argument (as shown above). You can also type the result as any custom shape when using a custom parser.

How the default DOCX pipeline works:

- `Drasfz.read()` reads `${filename}.docx` from disk.
- `DrasfzDocxFileReader` opens the DOCX (ZIP) and extracts `word/document.xml`.
- `DrasfzDocxFileParser` parses that XML and builds a `DrasfzDocx` document.

### DOCX document model (`DrasfzDocx`)

`DrasfzDocx` implements the minimal `DrasfzDocument` interface:

```ts
export interface DrasfzDocument {
  text(): string;
  type(): string;
}
```

`DrasfzDocx` exposes:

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

The default DOCX parser extracts paragraph blocks (`w:p`), reads the paragraph style (when present), concatenates run text (`w:r`), and preserves empty paragraphs as blocks.

### Using a custom parser

You can replace only the parser while keeping the default DOCX reader:

```ts
import { Drasfz } from "@rickmc310/drasfz";
import type { DrasfzFileParser } from "@rickmc310/drasfz";

class MyDocxParser implements DrasfzFileParser<string[]> {
  async parse(text: Buffer): Promise<string[]> {
    const xml = text.toString("utf-8");
    // custom parsing logic here
    return [xml];
  }
}

const drasfz = new Drasfz();

const result = await drasfz.read({
  filename: "genesis1",
  type: "docx",
  parser: MyDocxParser
});
```

When you override only the parser, the default reader still extracts `word/document.xml` and passes its bytes to your parser.

### Using a custom reader + parser

You can replace both stages. The reader and parser must be compatible with each other (the parser must understand the bytes produced by the reader).

```ts
import { Drasfz } from "@rickmc310/drasfz";
import type { DrasfzFileReader, DrasfzFileParser } from "@rickmc310/drasfz";

class RawTextReader implements DrasfzFileReader {
  async read(file: Buffer): Promise<Buffer> {
    // Example: convert/extract content using your own strategy
    return file;
  }
}

class LinesParser implements DrasfzFileParser<string[]> {
  async parse(text: Buffer): Promise<string[]> {
    return text.toString("utf-8").split(/\r?\n/);
  }
}

const drasfz = new Drasfz();

const lines = await drasfz.read({
  filename: "genesis1",
  type: "docx",
  reader: RawTextReader,
  parser: LinesParser
});
```

`read()` also accepts `readerArgs` and `parserArgs` to pass constructor arguments to custom implementations.

## DOCX codec (`DrasfzDocxCodec`)

`DrasfzDocxCodec` converts a `DrasfzDocx` document to/from `DrasfzValue`. This is useful when you want to store an interpreted DOCX document in the compact `.drasfz` format.

```ts
import { Drasfz, DrasfzDocxCodec } from "@rickmc310/drasfz";

const drasfz = new Drasfz();

// 1) Read and interpret a DOCX
const doc = await drasfz.read({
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
- `encode()` serializes paragraph blocks (`type`, `content`, `style`).
- Missing paragraph styles are encoded as an empty string (`""`) by the current codec.

## API reference (summary)

### `class Drasfz`

- `save<T, C>(conf): Promise<void>`
  - `conf.data: T` — data to encode.
  - `conf.filename: string` — base filename (".drasfz" is appended).
  - `conf.codec: DrasfzCodecConstructor<T>` — codec class.
  - `conf.codecArgs?: ConstructorParameters<C>` — optional codec constructor args.
  - The `T` type is normally inferred from the codec/data; you can set it explicitly with `save<T>(...)` if needed.
- `load<T, C>(conf): Promise<T>`
  - `conf.filename: string` — base filename (".drasfz" is appended).
  - `conf.codec: DrasfzCodecConstructor<T>` — codec class.
  - `conf.codecArgs?: ConstructorParameters<C>` — optional codec constructor args.
  - Returns the decoded value as `T` (inferred from the codec). If inference is not available, pass the generic explicitly: `load<User>(...)`.
- `read<T, C, P>(conf): Promise<T>` (`T` defaults to `DrasfzDocument`)
  - `conf.filename: string` — base filename (source extension is appended from `type`).
  - `conf.type: "docx"` — source file type (currently only `"docx"`).
  - `conf.reader?: DrasfzFileReaderConstructor` — optional custom reader.
  - `conf.readerArgs?: ConstructorParameters<C>` — optional reader constructor args.
  - `conf.parser?: DrasfzFileParserConstructor<T>` — optional custom parser.
  - `conf.parserArgs?: ConstructorParameters<P>` — optional parser constructor args.
  - Returns the parser result typed as `T`. Use a generic (e.g. `read<DrasfzDocx>(...)`) when you need members not present on `DrasfzDocument`.

### Built-in DOCX classes

- `DrasfzDocxFileReader` — extracts `word/document.xml` from a DOCX buffer.
- `DrasfzDocxFileParser` — parses DOCX XML into a `DrasfzDocx` (paragraph blocks).
- `DrasfzDocx` — interpreted DOCX document (`blocks()`, `text()`, `type()`).
- `DrasfzDocxCodec` — codec for `DrasfzDocx` <-> `DrasfzValue`.

## Limitations (current alpha)

- **Alpha API/format:** breaking changes may happen in `0.x` releases.
- **Supported document reading type:** only `"docx"` is currently supported by `Drasfz.read()`.
- **DOCX parsing scope:** the default parser extracts paragraph blocks (`w:p`) and paragraph style; it does not yet model tables, images, lists, hyperlinks, headers/footers, rich inline formatting, etc.
- **No renderer layer yet:** there is no built-in HTML/Markdown renderer in the current implementation.
- **No format metadata yet:** the serializer/deserializer does not currently write/read a metadata block (version/compression metadata) in `.drasfz` files.
- **Fixed compression level:** Zstandard compression level is currently fixed to `22` in the implementation.
- **No automatic class serialization:** you must provide a codec for your domain objects.
- **Filesystem-based convenience API:** `save()`/`load()`/`read()` work with filenames/paths and Node.js filesystem APIs.
- **Error handling/validation is minimal in some areas:** invalid inputs may throw low-level or generic errors depending on the stage.

## Roadmap / planned (not implemented yet)

The following ideas are planned or being explored, but are **not available in the current alpha implementation** unless explicitly stated above:

- Support for more input formats (e.g. TXT, JSON, JSONL, CSV, XLSX, YAML, TOML).
- More document block types and richer intermediate representations (headings, tables, images, lists, links, inline styles).
- Document renderers (e.g. HTML, Markdown, plain text) with custom renderer support.
- More extensible registration/selection of readers/parsers/renderers.
- Custom source handling through a user-provided filesystem/reader abstraction (e.g. custom file system reader) and custom type support.
- `.drasfz` format evolution with explicit metadata/versioning and compatibility/migration strategies.
- Better validation and error surfaces.

## Development (local)

```bash
npm install
npm run build
```

The TypeScript source lives in `src/` and is compiled to `dist/`.

## License

MIT (see `package.json`).
