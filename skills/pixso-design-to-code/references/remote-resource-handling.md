# Remote D2C Resource Handling

Use this reference for `design_to_code` responses containing inline code and a compact `resourceManifest`. Desktop responses with `pageEntries/codeEntries` and temporary URLs continue to use the existing workflow in `resource-handling.md`; this reference does not change that workflow.

## Response shape

This example illustrates the structure; arrays do not all have to be non-empty:

```json
{
  "status": "success",
  "data": {
    "pages": [{ "guid": "2:3610", "path": "src/views/Frame.vue", "code": "..." }],
    "componentsPages": [],
    "extraPages": [{ "path": "src/main.ts", "code": "..." }],
    "resourceManifest": {
      "resources": { "Icon.svg": { "guid": "25:2792", "type": "svg" } },
      "total": 1,
      "unmaterialized": 1
    },
    "fonts": [{ "name": "Noto Sans SC", "fileName": "NotoSansSC.ttf", "fontFamily": "Noto Sans SC", "fontStyle": "Regular", "weight": "400" }]
  },
  "resources": []
}
```

- `data.pages/componentsPages/extraPages` contain code files, not download URLs.
- `data.resourceManifest.resources` maps filenames to resource descriptors. Only entries with `guid` and `type: svg/png` represent layers awaiting export. Do not pass font or image metadata entries to the layer export tool.
- Top-level `resources` contains delivered resources and is distinct from the manifest mapping. Images may use `inline: {encoding: "base64", data: "..."}`; if the host converts them to actual resource URIs, retrieve those returned URIs without guessing endpoints.
- `data.fonts` describes font requirements, not font files. Manifest font entries do not replace the family/style/weight information in this array; one file can serve multiple weights.
- Do not use `total/unmaterialized` as a requirement to fetch everything. Use actual code references and per-file processing status.

## 1. Save generated files

1. Process `pages`, `componentsPages`, and `extraPages` together. Save each original `code` value at its `path`, preserving extensions such as Vue, TS, and CSS. Do not request `/code/:batch` or save everything as HTML.
2. Inspect existing project files before writing, especially `package.json`, entry points, and routes; do not blindly overwrite them. Paths must stay within the user-approved output directory. Reject absolute paths, directory traversal, and symlink escapes. Record and confirm missing or conflicting paths rather than silently overwriting files.
3. Track the relationship between output files, original GUIDs, asset references, and processing status. Shared files may be reused, but no page may be omitted.

## 2. Process returned images

1. Scan image imports, `src` attributes, CSS `url()` references, and similar references in the code. Match them to returned resource `id/name` values and manifest filenames. Leave uncertain dynamic references pending clarification rather than guessing ownership.
2. Save available image binaries directly without calling `get_export_image` again. Decode images with `inline.encoding === "base64"` into bytes; do not save the base64 string as an image. Check that decoded content is non-empty and its format matches the extension.
3. If only a URI is available, retrieve it using the returned access mechanism. Record unreadable, missing, or mismatched content in the failure list; do not invent download URLs.
4. Prefer the asset directories and filenames expected by the generated code. If directories need adaptation, create an explicit path mapping and update the corresponding references rather than performing indiscriminate string replacement. A matching filename alone does not prove that an existing file has matching content.

## 3. Export SVG / PNG layers on demand

Process only manifest layers referenced by the code whose files have not yet been obtained. Do not export the entire manifest or perform unverified visual-content deduplication.

The agent calls the existing `get_export_image` tool through the current MCP connection without adding tools or parameters. Check the current tool schema first:

- Map descriptor `guid` to tool `guid`. Preserve its value; do not replace it with the selected root node GUID.
- Map `type: "svg"` to `exportSettings.imageType: 3`.
- Map `type: "png"` to `exportSettings.imageType: 1`.
- Explicitly pass `exportSettings.constraint: { "type": 1, "value": 4 }` to retain the D2C layer export scale.
- Do not pass `{guid,type}` directly as tool arguments or send parameters absent from the schema, such as `svgIDMode/ignoreMask/isMask`.

For example, `Icon.svg: {guid: "25:2792", type: "svg"}` maps to:

```json
{
  "guid": "25:2792",
  "exportSettings": {
    "constraint": { "type": 1, "value": 4 },
    "imageType": 3
  }
}
```

1. Export one referenced layer in the same design file and current session, inspect its content, then continue with the remaining resources. Do not proactively switch files or recreate the session.
2. Preserve the mapping from manifest filename to GUID to export result. Within one task, verified results with the same GUID, format, and export settings may be reused, but every referenced filename must still be satisfied.
3. Check tool success before reading content. The current frontend result may contain normalized `data: "<base64>"` or a legacy wrapper retained by the host, `{isSuccess: true, result: "<base64>"}`; do not look only in top-level `resources`. If the host converts the result to resource content or a URI, follow the declared format. Do not decode error text, an entire JSON object, or unidentified text as base64.
4. After decoding, save using the manifest filename: SVG must contain valid SVG text, and PNG must contain valid PNG bytes. Treat empty or invalid-format results as failures rather than creating fake assets.
5. If a GUID cannot be resolved, record the filename, GUID, arguments, and error, then check the current file/session. Do not repeatedly regenerate all code or mix GUIDs from a new generation into an old manifest. If regeneration is necessary, associate the new code with its own manifest.
6. Export settings are limited to the existing tool's capabilities. Do not claim byte-for-byte equivalence with the old eager D2C export; check visual differences during subsequent screenshot verification.

Node scripts may assist with local file saving, base64 decoding, path validation, and manifest organization, but must not manage MCP authentication or sessions. This initial workflow uses the steps above; do not pass Remote responses to `resource-fetch.mjs`, which only accepts `host/batch/nodes`.

## 4. Record font requirements only

- Save `data.fonts` as a font-requirements manifest in the project, such as `font-requirements.json`. Preserve returned names, filenames, family/style/weight, and variable-font information; do not invent missing fields.
- Do not download fonts, construct CDN, localhost, or private download URLs from `fileName/hash`, or add a font retrieval tool.
- Regular and Bold entries for the same file represent distinct usage requirements. Do not discard either entry merely because their filenames match.
- Preserve the font families and weights declared by the code; do not substitute other fonts without permission. Report: "Font requirements recorded; font files have not been delivered. Rendering depends on fonts available in the environment." This is not a `design_to_code` failure, and it does not mean fonts have been localized.
- If an entry point imports a `font.css` file absent from the response, first check whether it already exists in the project and preserve it if it does. If genuinely missing, a CSS file containing only an explanatory comment may be created at that path to prevent the missing import from blocking the build; report this necessary adaptation. Do not fabricate `@font-face` URLs, overwrite existing font configuration, or present an empty file as a real font.

## 5. Pre-delivery checks

- All returned code files have been saved, or reasons for not writing them are stated; unrelated project files have not been overwritten.
- Referenced images and SVG/PNG assets have been verified and saved. Report unavailable items individually; a successful export call alone does not prove the file is usable.
- No Desktop `/code/` or `/assets/` endpoints were called, and no `host/batch` values were guessed.
- Font requirements have been recorded, with undelivered font files and potential visual differences explicitly disclosed.
- Failed resources are recorded with filenames, GUIDs or resource IDs, errors, and details needed to retry. Do not include large base64 payloads or authentication credentials in reports.
- Continue through the main skill's screenshot context, Phase A / Phase B cleanup, and per-file verification. Completing resource handling does not complete the overall task.
