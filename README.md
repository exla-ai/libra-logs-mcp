# Libra Logs MCP Server

[![Glama MCP Server](https://glama.ai/mcp/servers/exla-ai/libra-logs-mcp/badges/score.svg)](https://glama.ai/mcp/servers/exla-ai/libra-logs-mcp)
[![Libra Logs MCP Connector](https://glama.ai/mcp/connectors/io.github.exla-ai/libra-logs-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.exla-ai/libra-logs-mcp)

Connect Claude Code, Cursor, OpenAI Codex, or any Model Context Protocol (MCP) client to [Libra Logs](https://libra.exla.ai) with a scoped read-only key.

Instead of dumping thousands of ungrouped JSON lines into an LLM context window, Libra Logs groups production errors and silent HTTP 200 failures by affected customer account and returns plain-English findings backed by rerunnable log lines.

## Hosted HTTP MCP Endpoint (Recommended)

Libra Logs runs a hosted Streamable HTTP MCP endpoint at:

```text
https://libra.exla.ai/logs/api/mcp
```

Generate a scoped read-only API key from [https://libra.exla.ai/coding-agent](https://libra.exla.ai/coding-agent) or [Settings](https://libra.exla.ai/settings), then register it in your user-level config (never inside a repository file that git could commit).

### Claude Code

```bash
claude mcp add --transport http --scope user libra-logs https://libra.exla.ai/logs/api/mcp \
  --header "Authorization: Bearer YOUR_READ_ONLY_KEY"
```

### Cursor (`~/.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "libra-logs": {
      "url": "https://libra.exla.ai/logs/api/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_READ_ONLY_KEY"
      }
    }
  }
}
```

### CLI One-Liner

```bash
npx libra-logs@latest mcp add --key YOUR_READ_ONLY_KEY
```

## Local `stdio` & Docker Server

For `stdio`-only MCP clients or containerized MCP sandboxes, run `bin/libra-logs-mcp.mjs` (or build the included `Dockerfile`) and pass `LIBRA_LOGS_API_KEY`:

```json
{
  "mcpServers": {
    "libra-logs": {
      "command": "node",
      "args": ["/path/to/libra-logs-mcp/bin/libra-logs-mcp.mjs"],
      "env": {
        "LIBRA_LOGS_API_KEY": "YOUR_READ_ONLY_KEY"
      }
    }
  }
}
```

## Exposed Read-Only Tools (14)

- `whats_broken`: Tenant-wide structured report of active customer-impacting production problems, secondary issues, and known-harmless patterns.
- `list_customers`: Every customer account observed in production telemetry, sorted so impacted accounts appear first.
- `customer_problems`: Ongoing 7-day and 24-hour problems, recovery state, and sample log lines for a single customer name or domain.
- `explain_problem`: Plain-English explanation, affected accounts, code location, and live sample lines for a single `pattern_id`.
- `search_logs`: Structured filter search across OpenTelemetry (`/v1/logs`), AWS CloudWatch, Heroku Logplex, and Supabase log streams with cited `evidence_id` links.
- `count_logs`: Grouped or time-bucketed log counts by service, environment, commit, deploy, severity, pattern, or attribute.
- `top_patterns`: Most frequent normalized log message templates over a window.
- `compare_windows`: Diff log patterns across two time windows to surface newly appeared, vanished, or rate-shifted patterns.
- `trace_logs`: Chronological OpenTelemetry span summary and correlated log lines for one `trace_id`.
- `list_services`: Instrumented services, environments, active versions, and 24-hour line volume.
- `list_changes`: Recent deploys with counts of appeared, vanished, and shifted log patterns.
- `get_change`: Detailed post-deploy verification report for a `change_id`, PR number, or commit SHA.
- `get_evidence`: Fetch and optionally rerun a cited `evidence_id` to verify reproducibility.
- `ask`: Server-side multi-query investigation returning sentence-level `evidence_id` citations.

## Inspect & Test Online

Browse the server tools and quality score on the [Libra Logs Glama MCP Server page](https://glama.ai/mcp/servers/exla-ai/libra-logs-mcp), view the remote Streamable HTTP listing on the [Libra Logs Glama MCP Connector page](https://glama.ai/mcp/connectors/io.github.exla-ai/libra-logs-mcp), and test online with [MCP Inspector](https://glama.ai/mcp/inspector).

## Documentation & Comparisons

- [Libra Logs Overview](https://libra.exla.ai)
- [MCP Server for Production Logs Guide](https://libra.exla.ai/mcp-server-for-logs)
- [Managed OpenTelemetry Logs (`/v1/logs`)](https://libra.exla.ai/opentelemetry-logs)
- [Resolve AI Alternative](https://libra.exla.ai/resolve-ai-alternative)
- [Cleric AI SRE Alternative](https://libra.exla.ai/cleric-alternative)
- [SigNoz Alternative](https://libra.exla.ai/signoz-alternative)
- [PostHog Logs Alternative](https://libra.exla.ai/posthog-logs-alternative)
- [Datadog Logs Alternative](https://libra.exla.ai/datadog-logs-alternative)
- [Sentry Logs Alternative](https://libra.exla.ai/sentry-logs-alternative)
- [Axiom Alternative](https://libra.exla.ai/axiom-alternative)
- [Better Stack Alternative](https://libra.exla.ai/better-stack-alternative)
- [Interactive Log Cost Calculator](https://libra.exla.ai/log-cost-calculator)
- [Vercel & Next.js Logs Alternative](https://libra.exla.ai/vercel-logs-alternative)
- [CloudWatch, Heroku & Supabase Log Drains](https://libra.exla.ai/cloudwatch-logs-alternative)

## License

MIT
