#!/usr/bin/env node
/**
 * Lightweight stdio-to-Streamable-HTTP bridge for the hosted Libra Logs MCP endpoint.
 * Clients supporting native HTTP MCP (Claude Code, Cursor, Codex) can connect directly
 * to https://libra.exla.ai/logs/api/mcp without spawning a local process.
 */
import readline from "node:readline";

const endpoint = (process.env.LIBRA_LOGS_MCP_URL || "https://libra.exla.ai/logs/api/mcp").trim();
const apiKey = (process.env.LIBRA_LOGS_API_KEY || "").trim();

if (!apiKey) {
  process.stderr.write("Missing LIBRA_LOGS_API_KEY (generate a read-only key at https://libra.exla.ai/settings).\n");
  process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return;
  }
  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(parsed),
    });
    const text = await resp.text();
    if (text.trim()) {
      process.stdout.write(`${text.trim()}\n`);
    }
  } catch (err) {
    if (parsed && parsed.id !== undefined) {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: "2.0",
          id: parsed.id,
          error: { code: -32000, message: err instanceof Error ? err.message : "Upstream MCP request failed" },
        })}\n`,
      );
    }
  }
});
