#!/usr/bin/env node
/**
 * Model Context Protocol (MCP) stdio server and Streamable-HTTP bridge for Libra Logs.
 *
 * Protocol lifecycle (`initialize`, `ping`, `tools/list`, `resources/list`, `prompts/list`)
 * is served locally over stdio without network egress so MCP inspectors and sandboxes can
 * discover all tool schemas without credentials. Executing `tools/call` forwards to the
 * hosted Libra Logs MCP endpoint using a scoped read-only `LIBRA_LOGS_API_KEY`.
 */
import readline from "node:readline";
import { MCP_TOOLS } from "./tools.mjs";

const SERVER_NAME = "libra-logs-mcp";
const SERVER_VERSION = "1.0.1";
const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
]);
const DEFAULT_PROTOCOL_VERSION = "2024-11-05";
const REQUEST_TIMEOUT_MS = 30_000;

const endpoint = (
  process.env.LIBRA_LOGS_MCP_URL || "https://libra.exla.ai/logs/api/mcp"
).trim();
const apiKey = (process.env.LIBRA_LOGS_API_KEY || "").trim();

function writeMessage(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function writeResult(id, result) {
  writeMessage({ jsonrpc: "2.0", id, result });
}

function writeError(id, code, message, data) {
  const error = data === undefined ? { code, message } : { code, message, data };
  writeMessage({ jsonrpc: "2.0", id, error });
}

async function handleRequest(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    if (msg && Object.prototype.hasOwnProperty.call(msg, "id")) {
      writeError(msg.id ?? null, -32600, "Invalid JSON-RPC 2.0 request.");
    }
    return;
  }

  const { id, method, params } = msg;
  const isNotification = !Object.prototype.hasOwnProperty.call(msg, "id");

  if (isNotification) {
    return;
  }

  switch (method) {
    case "initialize": {
      const requested =
        typeof params?.protocolVersion === "string" ? params.protocolVersion : "";
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requested)
        ? requested
        : DEFAULT_PROTOCOL_VERSION;
      writeResult(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
          prompts: { listChanged: false },
        },
        serverInfo: {
          name: SERVER_NAME,
          version: SERVER_VERSION,
        },
        instructions:
          "Read-only production log triage and OpenTelemetry search for Libra Logs. Start with whats_broken or list_customers for customer-grouped failure summaries, then drill in with customer_problems, explain_problem, search_logs, count_logs, or trace_logs.",
      });
      return;
    }

    case "ping": {
      writeResult(id, {});
      return;
    }

    case "tools/list": {
      writeResult(id, { tools: MCP_TOOLS });
      return;
    }

    case "resources/list": {
      writeResult(id, { resources: [] });
      return;
    }

    case "resources/templates/list": {
      writeResult(id, { resourceTemplates: [] });
      return;
    }

    case "prompts/list": {
      writeResult(id, { prompts: [] });
      return;
    }

    case "tools/call": {
      const toolName = typeof params?.name === "string" ? params.name : "";
      const known = MCP_TOOLS.some((t) => t.name === toolName);
      if (!known) {
        writeError(id, -32602, `Unknown tool: ${toolName || "(empty)"}`);
        return;
      }
      if (!apiKey) {
        writeResult(id, {
          isError: true,
          content: [
            {
              type: "text",
              text: "Missing LIBRA_LOGS_API_KEY environment variable. Generate a scoped read-only API key at https://libra.exla.ai/coding-agent or https://libra.exla.ai/settings and pass it via LIBRA_LOGS_API_KEY.",
            },
          ],
        });
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const resp = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(msg),
          signal: controller.signal,
        });
        const text = (await resp.text()).trim();
        if (!resp.ok) {
          writeResult(id, {
            isError: true,
            content: [
              {
                type: "text",
                text: `Libra Logs MCP HTTP ${resp.status}: ${text || resp.statusText}`,
              },
            ],
          });
          return;
        }
        if (text) {
          process.stdout.write(`${text}\n`);
        } else {
          writeError(id, -32603, "Empty response from Libra Logs MCP endpoint.");
        }
      } catch (err) {
        writeError(
          id,
          -32000,
          err instanceof Error ? err.message : "Upstream MCP request failed.",
        );
      } finally {
        clearTimeout(timer);
      }
      return;
    }

    default: {
      writeError(id, -32601, `Method not found: ${String(method)}`);
    }
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    writeError(null, -32700, "Parse error: invalid JSON on stdin.");
    return;
  }
  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      void handleRequest(item);
    }
    return;
  }
  void handleRequest(parsed);
});
