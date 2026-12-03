#!/usr/bin/env node

type JsonObject = Record<string, unknown>;

interface ComponentInventoryItem {
  id?: string;
  name?: string;
  type?: string;
  key?: string;
  desc?: string;
  children?: ComponentInventoryItem[];
  propDefMap?: Record<string, { type?: string; options?: unknown[] }>;
  variantPropMap?: Record<string, string[]>;
}

interface LibraryInventoryItem {
  name?: string;
  key?: string;
  components?: Array<{ name?: string; key?: string; type?: string; variants?: unknown }>;
  styles?: Array<{ name?: string; key?: string; type?: string }>;
}

interface ComponentInventory {
  components?: ComponentInventoryItem[];
  componentSets?: ComponentInventoryItem[];
  libraries?: LibraryInventoryItem[];
  librariesError?: string;
}

interface NormalizedInventory {
  components: ComponentInventoryItem[];
  componentSets: ComponentInventoryItem[];
  libraries?: LibraryInventoryItem[];
  librariesError?: string;
}

interface Args {
  mcpUrl: string;
  summaryOnly: boolean;
  maxFamilies: number;
  includeLibraries: boolean;
  nodeDslGuid?: string;
  nodeOutput?: string;
  rawOutput?: string;
  summaryOutput?: string;
  help: boolean;
}

interface ComponentFamily {
  name: string;
  kind: "component-set" | "component";
  id: string;
  type?: string;
  desc?: string;
  variantPropMap?: Record<string, string[]>;
  classification: string;
}

function usage(): string {
  return [
    "Fetch a Pixso current-file component inventory through the local MCP HTTP endpoint.",
    "",
    "Each MCP session calls get_mcp_server_info for the required handshake, then calls",
    "eval_script with a component enumeration script and parses the returned JSON.",
    "",
    "Usage:",
    "  node --experimental-strip-types fetch-pixso-components.ts [options]",
    "",
    "Options:",
    "  --mcp-url <url>          Pixso MCP endpoint. Default: http://127.0.0.1:3667/mcp",
    "  --summary-only           Print grouped family summary instead of the raw inventory",
    "  --max-families <number>  Limit summary family rows. Default: 120",
    "  --include-libraries      Also inventory subscribed libraries (componentList/styles) in the same eval_script call",
    "  --node-dsl <guid>        Fetch get_node_dsl for a single node_id/guid and print it",
    "  --node-output <path>     Write get_node_dsl JSON to a file",
    "  --raw-output <path>      Write the raw eval_script inventory JSON to a file",
    "  --summary-output <path>  Write summary JSON to a file",
    "  -h, --help               Show help",
  ].join("\n");
}

function parseArgs(argv: string[]): Args {
  const args: Args = {
    mcpUrl: "http://127.0.0.1:3667/mcp",
    summaryOnly: false,
    maxFamilies: 120,
    includeLibraries: false,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const readValue = (): string => {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error(`Missing value for ${arg}`);
      }
      index += 1;
      return value;
    };

    if (arg === "-h" || arg === "--help") {
      args.help = true;
    } else if (arg === "--mcp-url") {
      args.mcpUrl = readValue();
    } else if (arg === "--summary-only") {
      args.summaryOnly = true;
    } else if (arg === "--max-families") {
      args.maxFamilies = Number(readValue());
      if (!Number.isFinite(args.maxFamilies) || args.maxFamilies < 0) {
        throw new Error("--max-families must be a non-negative number");
      }
    } else if (arg === "--include-libraries") {
      args.includeLibraries = true;
    } else if (arg === "--node-dsl") {
      args.nodeDslGuid = readValue();
    } else if (arg === "--node-output") {
      args.nodeOutput = readValue();
    } else if (arg === "--raw-output") {
      args.rawOutput = readValue();
    } else if (arg === "--summary-output") {
      args.summaryOutput = readValue();
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return args;
}

/**
 * Plugin-script source executed by eval_script. The script only uses read Plugin APIs:
 * getLocalComponents / getNodeByIdAsync plus, when requested, the subscribed-library
 * inventory. It returns a JSON-compatible component inventory.
 */
function buildInventoryScript(includeLibraries: boolean): string {
  const parts: string[] = [
    "const items = (await pixso.getLocalComponents()) || [];",
    "const components = [];",
    "const componentSets = [];",
    "for (const item of items) {",
    "  const id = item && (item.nodeId || item.id);",
    "  if (!id) continue;",
    "  const node = await pixso.getNodeByIdAsync(id);",
    '  const type = String((node && node.type) || (item && item.type) || "");',
    "  const entry = {",
    "    id,",
    '    name: String((item && item.name) || (node && node.name) || "").trim(),',
    "    type,",
    '    key: String((item && item.key) || ""),',
    "  };",
    '  if (type === "COMPONENT_SET") {',
    "    entry.children = ((node && node.children) || []).map((child) => ({",
    "      id: child.id,",
    "      name: child.name,",
    "      type: child.type,",
    "    }));",
    "    componentSets.push(entry);",
    "  } else {",
    "    components.push(entry);",
    "  }",
    "}",
  ];

  if (includeLibraries) {
    parts.push(
      "let libraries = [];",
      'let librariesError = "";',
      "try {",
      "  const libraryList = (await pixso.getLibraryListAsync()) || [];",
      "  for (const library of libraryList) {",
      "    const detail = library && library.key ? await pixso.getLibraryByKeyAsync(library.key) : library;",
      "    libraries.push({",
      '      name: String((detail && detail.name) || (library && library.name) || ""),',
      '      key: String((library && library.key) || (detail && detail.key) || ""),',
      "      components: ((detail && detail.componentList) || []).map((item) => ({",
      "        name: item.name,",
      "        key: item.key,",
      "        type: item.type,",
      "        variants: item.variants,",
      "      })),",
      "      styles: ((detail && detail.styles) || []).map((item) => ({",
      "        name: item.name,",
      "        key: item.key,",
      "        type: item.type,",
      "      })),",
      "    });",
      "  }",
      "} catch (error) {",
      "  libraries = [];",
      "  librariesError = String(error && error.message ? error.message : error);",
      "}",
      "return { components, componentSets, libraries, librariesError };",
    );
  } else {
    parts.push("return { components, componentSets };");
  }

  return parts.join("\n");
}

async function postJson(url: string, body: JsonObject, sessionId?: string): Promise<{ headers: Headers; text: string }> {
  const headers: Record<string, string> = {
    Accept: "application/json, text/event-stream",
    "Content-Type": "application/json",
  };
  if (sessionId) {
    headers["mcp-session-id"] = sessionId;
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}: ${text.slice(0, 300)}`);
  }
  return { headers: response.headers, text };
}

function parseSseJson(text: string): JsonObject {
  const line = text.split(/\r?\n/).find((entry) => entry.startsWith("data: "));
  if (!line) {
    throw new Error(`No SSE data line in response: ${text.slice(0, 200)}`);
  }
  return JSON.parse(line.slice("data: ".length)) as JsonObject;
}

async function callToolWithSession(
  url: string,
  sessionId: string,
  toolName: string,
  toolArguments: JsonObject,
): Promise<JsonObject> {
  const response = await postJson(
    url,
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: toolName, arguments: toolArguments },
    },
    sessionId,
  );
  const payload = parseSseJson(response.text);
  if ("error" in payload) {
    throw new Error(JSON.stringify(payload.error));
  }
  return payload.result as JsonObject;
}

function toolResultIsError(result: JsonObject | undefined): boolean {
  return !!result && (result as { isError?: boolean }).isError === true;
}

function toolResultText(result: JsonObject | undefined): string {
  const content = result && (result.content as Array<{ type?: string; text?: string }> | undefined);
  if (!Array.isArray(content)) return "";
  return content.filter((item) => item.type === "text").map((item) => item.text ?? "").join("\n");
}

interface HandshakeOutcome {
  confirmed: boolean;
  unavailable: boolean;
  errorText?: string;
}

let lastHandshakeOutcome: HandshakeOutcome = { confirmed: false, unavailable: false };

/** Extra diagnostic text for a failed call, so the handshake failure is not hidden. */
function handshakeDetail(): string {
  if (!lastHandshakeOutcome.errorText) return "";
  return `\nHandshake detail: ${lastHandshakeOutcome.errorText}`;
}

async function callTool(url: string, toolName: string, toolArguments: JsonObject): Promise<JsonObject> {
  const init = await postJson(url, {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "pixso-component-config", version: "1.0.0" },
    },
  });
  const sessionId = init.headers.get("mcp-session-id");
  if (!sessionId) {
    throw new Error("Pixso MCP initialize response did not include mcp-session-id");
  }

  try {
    await postJson(url, { jsonrpc: "2.0", method: "notifications/initialized", params: {} }, sessionId);
  } catch {
    // Some servers return an empty response for notifications; continue.
  }

  let handshakeConfirmed = false;
  let infoToolUnavailable = false;
  lastHandshakeOutcome = { confirmed: false, unavailable: false };

  // The handshake prompt is localized, but every language asks for the same tool name.
  // A fresh MCP session must call get_mcp_server_info before eval_script or any other
  // non-info tool call.
  async function ensureHandshake(): Promise<boolean> {
    if (handshakeConfirmed) return true;
    if (infoToolUnavailable) return false;
    try {
      const infoResult = await callToolWithSession(url, sessionId as string, "get_mcp_server_info", {});
      if (!toolResultIsError(infoResult)) {
        handshakeConfirmed = true;
        lastHandshakeOutcome = { confirmed: true, unavailable: false };
      } else {
        lastHandshakeOutcome = {
          confirmed: false,
          unavailable: false,
          errorText: toolResultText(infoResult),
        };
      }
    } catch (error) {
      // Some clients (including Remote MCP) do not expose get_mcp_server_info.
      infoToolUnavailable = true;
      lastHandshakeOutcome = {
        confirmed: false,
        unavailable: true,
        errorText: error instanceof Error ? error.message : String(error),
      };
    }
    return handshakeConfirmed;
  }

  async function invoke(): Promise<JsonObject> {
    return callToolWithSession(url, sessionId as string, toolName, toolArguments);
  }

  // Newer clients require the session handshake before any other tool call.
  if (toolName !== "get_mcp_server_info") {
    await ensureHandshake();
  }

  let result = await invoke();
  // Locale-agnostic retry: every localized handshake message names get_mcp_server_info.
  // Also retry once when the first non-info call failed before the handshake was confirmed.
  const handshakeHint =
    toolResultIsError(result) &&
    (toolResultText(result).includes("get_mcp_server_info") || (!handshakeConfirmed && !infoToolUnavailable));
  if (handshakeHint) {
    await ensureHandshake();
    result = await invoke();
  }
  return result;
}

function stripAngleBracketName(name: string): string {
  const trimmed = name.trim();
  const angleMatch = trimmed.match(/^<\s*([^<>]+?)\s*>$/);
  return angleMatch?.[1]?.trim() || trimmed;
}

function toValidComponentName(name?: string): string {
  if (!name) return "";
  return stripAngleBracketName(name).replace(/[^a-zA-Z0-9_]+/g, "").replace(/^[0-9]+/, "") || "";
}

function classifyFamily(name: string): string {
  const lowered = name.toLowerCase();
  if (lowered.startsWith(".") || lowered.startsWith("_") || lowered.includes("legacy")) {
    return "private-helper-or-legacy";
  }
  if (lowered.includes("/components/") || lowered.startsWith("components/")) {
    return "internal-component";
  }
  return "candidate";
}

/** Derive variant axes from component property definitions first, then from variant child names. */
function collectVariantPropMap(item: ComponentInventoryItem): Record<string, string[]> | undefined {
  const map: Record<string, string[]> = {};

  const definitions = item.propDefMap;
  if (definitions && typeof definitions === "object") {
    for (const [axis, definition] of Object.entries(definitions)) {
      if (!definition || String(definition.type ?? "").toUpperCase() !== "VARIANT") continue;
      const options = Array.isArray(definition.options) ? definition.options.map(String) : [];
      if (options.length > 0) map[axis] = options;
    }
  }

  if (Object.keys(map).length === 0) {
    for (const child of item.children ?? []) {
      const childName = (child.name ?? "").trim();
      if (!childName) continue;
      for (const pair of childName.split(",")) {
        const separator = pair.indexOf("=");
        if (separator < 0) continue;
        const axis = pair.slice(0, separator).trim();
        const value = pair.slice(separator + 1).trim();
        if (!axis || !value) continue;
        const values = map[axis] ?? (map[axis] = []);
        if (!values.includes(value)) values.push(value);
      }
    }
  }

  return Object.keys(map).length > 0 ? map : undefined;
}

function buildFamily(
  item: ComponentInventoryItem,
  kind: "component-set" | "component",
): ComponentFamily | null {
  const rawName = item.name?.trim() ?? "";
  const id = item.id?.trim() ?? "";
  const name = toValidComponentName(rawName) || toValidComponentName(id);
  if (!name) return null;

  const family: ComponentFamily = {
    name,
    kind,
    id,
    classification: classifyFamily(name),
  };
  const type = item.type?.trim();
  if (type) family.type = type;
  const desc = item.desc?.trim();
  if (desc) family.desc = desc;
  const variantPropMap = item.variantPropMap ?? collectVariantPropMap(item);
  if (variantPropMap && Object.keys(variantPropMap).length > 0) {
    family.variantPropMap = variantPropMap;
  }
  return family;
}

function summarize(inventory: NormalizedInventory, maxFamilies: number): JsonObject {
  const components = inventory.components;
  const componentSets = inventory.componentSets;

  const families: ComponentFamily[] = [];
  for (const item of componentSets) {
    const family = buildFamily(item, "component-set");
    if (family) families.push(family);
  }
  for (const item of components) {
    const family = buildFamily(item, "component");
    if (family) families.push(family);
  }
  families.sort((left, right) => left.name.localeCompare(right.name));

  const classificationCounts: Record<string, number> = {};
  for (const family of families) {
    classificationCounts[family.classification] = (classificationCounts[family.classification] ?? 0) + 1;
  }

  const summary: JsonObject = {
    rawComponentCount: components.length,
    rawComponentSetCount: componentSets.length,
    familyCount: families.length,
    classificationCounts,
    families: families.slice(0, maxFamilies),
    truncatedFamilies: Math.max(0, families.length - maxFamilies),
  };

  if (Array.isArray(inventory.libraries)) {
    summary.libraryCount = inventory.libraries.length;
    summary.libraries = inventory.libraries.map((library) => ({
      name: library.name ?? "",
      key: library.key ?? "",
      componentCount: Array.isArray(library.components) ? library.components.length : 0,
      styleCount: Array.isArray(library.styles) ? library.styles.length : 0,
    }));
    if (inventory.librariesError) summary.librariesError = inventory.librariesError;
  }

  return summary;
}

async function writeJsonFile(path: string, value: unknown): Promise<void> {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function extractJsonTextResult(result: JsonObject, toolName: string): unknown {
  const content = result.content as Array<{ type?: string; text?: string }> | undefined;
  if (!content?.length || content[0].type !== "text" || typeof content[0].text !== "string") {
    throw new Error(`Unexpected ${toolName} response shape`);
  }

  try {
    return JSON.parse(content[0].text);
  } catch {
    return result;
  }
}

function normalizeInventory(raw: unknown): NormalizedInventory {
  const inventory: NormalizedInventory = { components: [], componentSets: [] };
  if (!raw || typeof raw !== "object") return inventory;
  const source = raw as ComponentInventory;
  if (Array.isArray(source.components)) inventory.components = source.components;
  if (Array.isArray(source.componentSets)) inventory.componentSets = source.componentSets;
  if (Array.isArray(source.libraries)) inventory.libraries = source.libraries;
  if (typeof source.librariesError === "string" && source.librariesError) {
    inventory.librariesError = source.librariesError;
  }
  return inventory;
}

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return 0;
  }

  if (args.nodeDslGuid) {
    let nodeDslResult: JsonObject;
    try {
      nodeDslResult = await callTool(args.mcpUrl, "get_node_dsl", { guid: args.nodeDslGuid });
    } catch (error) {
      console.error(`Failed to fetch Pixso node DSL for ${args.nodeDslGuid} from ${args.mcpUrl}.`);
      console.error("Pixso MCP connection and get_node_dsl are required before inspecting component layers. Stop here and connect Pixso MCP before continuing.");
      console.error("Confirm Pixso desktop is running, the current file is open, MCP is enabled, the endpoint is correct, and get_node_dsl is available.");
      console.error(`Original error: ${error instanceof Error ? error.message : String(error)}${handshakeDetail()}`);
      return 2;
    }

    const nodeDsl = extractJsonTextResult(nodeDslResult, "get_node_dsl");
    if (args.nodeOutput) await writeJsonFile(args.nodeOutput, nodeDsl);
    console.log(JSON.stringify(nodeDsl, null, 2));
    return 0;
  }

  const script = buildInventoryScript(args.includeLibraries);
  let result: JsonObject;
  try {
    result = await callTool(args.mcpUrl, "eval_script", { script });
  } catch (error) {
    console.error(`Failed to fetch the Pixso component inventory from ${args.mcpUrl} with eval_script.`);
    console.error("Pixso MCP connection is required before generating a component parser config. Stop here and connect Pixso MCP before continuing.");
    console.error("Confirm Pixso desktop is running, the current file is open, MCP is enabled, the endpoint is correct, the get_mcp_server_info handshake succeeds, and eval_script is available.");
    console.error(`Original error: ${error instanceof Error ? error.message : String(error)}${handshakeDetail()}`);
    return 2;
  }

  if (toolResultIsError(result)) {
    throw new Error(
      `eval_script component inventory failed: ${toolResultText(result) || "unknown error"}${handshakeDetail()}`,
    );
  }

  const rawInventory = extractJsonTextResult(result, "eval_script");
  if (!rawInventory || typeof rawInventory !== "object") {
    throw new Error(
      "Unexpected eval_script payload: expected a JSON object with components and/or componentSets arrays. " +
        "Confirm the current file is open in Pixso desktop and that pixso.getLocalComponents() is available in this client.",
    );
  }
  const payload = rawInventory as Record<string, unknown>;
  if (typeof payload.error === "string" && payload.error) {
    throw new Error(`eval_script component inventory failed: ${payload.error}${handshakeDetail()}`);
  }

  const inventory = normalizeInventory(rawInventory);
  if (inventory.components.length === 0 && inventory.componentSets.length === 0) {
    console.error(
      "Warning: the current file returned no local components and no component sets. " +
        "Confirm the target file is open in Pixso desktop before generating a component parser config.",
    );
  }

  const summary = summarize(inventory, args.maxFamilies);
  if (args.rawOutput) await writeJsonFile(args.rawOutput, inventory);
  if (args.summaryOutput) await writeJsonFile(args.summaryOutput, summary);

  console.log(JSON.stringify(args.summaryOnly ? summary : inventory, null, 2));
  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
