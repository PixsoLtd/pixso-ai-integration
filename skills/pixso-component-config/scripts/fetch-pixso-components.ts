#!/usr/bin/env node

type JsonObject = Record<string, unknown>;

interface ComponentInventoryItem {
  id?: string;
  name?: string;
  desc?: string;
  variantPropMap?: Record<string, string[]>;
}

interface ComponentInventory {
  components?: ComponentInventoryItem[];
  componentSets?: ComponentInventoryItem[];
  instruction?: string;
  references?: Record<string, string>;
  unresolved?: Array<{ assetId?: string; id?: string; reason?: string }>;
  dependencies?: { variants?: Record<string, ComponentInventoryItem[]> };
}

interface Args {
  mcpUrl: string;
  summaryOnly: boolean;
  maxFamilies: number;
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
  desc?: string;
  variantPropMap?: Record<string, string[]>;
  classification: string;
}

function usage(): string {
  return [
    "Fetch Pixso read_components data through the local MCP HTTP endpoint.",
    "",
    "Usage:",
    "  node --experimental-strip-types fetch-pixso-components.ts [options]",
    "",
    "Options:",
    "  --mcp-url <url>          Pixso MCP endpoint. Default: http://127.0.0.1:3667/mcp",
    "  --summary-only           Print grouped family summary instead of the raw inventory",
    "  --max-families <number>  Limit summary family rows. Default: 120",
    "  --node-dsl <guid>        Fetch get_node_dsl for a single node_id/guid and print it",
    "  --node-output <path>     Write get_node_dsl JSON to a file",
    "  --raw-output <path>      Write raw read_components JSON to a file",
    "  --summary-output <path>  Write summary JSON to a file",
    "  -h, --help               Show help",
  ].join("\n");
}

function parseArgs(argv: string[]): Args {
  const args: Args = {
    mcpUrl: "http://127.0.0.1:3667/mcp",
    summaryOnly: false,
    maxFamilies: 120,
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

  // The handshake prompt is localized, but every language asks for the same tool name.
  async function ensureHandshake(): Promise<boolean> {
    if (handshakeConfirmed) return true;
    if (infoToolUnavailable) return false;
    try {
      const infoResult = await callToolWithSession(url, sessionId as string, "get_mcp_server_info", {});
      if (!toolResultIsError(infoResult)) handshakeConfirmed = true;
    } catch {
      // Older clients do not expose get_mcp_server_info; no handshake is required there.
      infoToolUnavailable = true;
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
  const desc = item.desc?.trim();
  if (desc) family.desc = desc;
  if (item.variantPropMap && Object.keys(item.variantPropMap).length > 0) {
    family.variantPropMap = item.variantPropMap;
  }
  return family;
}

function summarize(inventory: ComponentInventory, maxFamilies: number): JsonObject {
  const components = Array.isArray(inventory.components) ? inventory.components : [];
  const componentSets = Array.isArray(inventory.componentSets) ? inventory.componentSets : [];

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

  return {
    rawComponentCount: components.length,
    rawComponentSetCount: componentSets.length,
    familyCount: families.length,
    classificationCounts,
    families: families.slice(0, maxFamilies),
    truncatedFamilies: Math.max(0, families.length - maxFamilies),
  };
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
      console.error(`Original error: ${error instanceof Error ? error.message : String(error)}`);
      return 2;
    }

    const nodeDsl = extractJsonTextResult(nodeDslResult, "get_node_dsl");
    if (args.nodeOutput) await writeJsonFile(args.nodeOutput, nodeDsl);
    console.log(JSON.stringify(nodeDsl, null, 2));
    return 0;
  }

  let result: JsonObject;
  try {
    result = await callTool(args.mcpUrl, "read_components", {});
  } catch (error) {
    console.error(`Failed to fetch Pixso components from ${args.mcpUrl}.`);
    console.error("Pixso MCP connection is required before generating a component parser config. Stop here and connect Pixso MCP before continuing.");
    console.error("Confirm Pixso desktop is running, MCP is enabled, the endpoint is correct, and read_components is available.");
    console.error(`Original error: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }

  const inventory = extractJsonTextResult(result, "read_components") as ComponentInventory;
  if (!inventory || (!Array.isArray(inventory.components) && !Array.isArray(inventory.componentSets))) {
    throw new Error("Unexpected read_components payload: expected components and/or componentSets arrays");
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
