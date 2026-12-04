const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const TIME_PROPERTIES = {
  from: {
    type: "string",
    description:
      "Start of the query window as an RFC3339 timestamp (for example '2026-12-04T00:00:00Z') or a relative lookback ending now ('15m', '1h', '24h', '7d'). Defaults to '1h'.",
    default: "1h",
  },
  to: {
    type: "string",
    description:
      "End of the query window as an RFC3339 timestamp (for example '2026-12-04T01:00:00Z'). Defaults to the current server time.",
  },
};

export const MCP_TOOLS = [
  {
    name: "whats_broken",
    description:
      "Return a tenant-wide structured report of active customer-impacting production problems right now, ranked worst first, alongside smaller secondary issues, blind spots, and known-harmless error patterns. Use this first when asked 'what is broken?' or before triaging individual accounts; use customer_problems instead when narrowing to a single customer, or search_logs for raw ad-hoc queries. Strictly read-only, invokes no LLM, and reads from a cached tenant snapshot (`cache_status`: 'fresh', 'stale', or 'generating') using a scoped LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      title: "Tenant-Wide Active Problems",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "list_customers",
    description:
      "List every customer account observed in production logs with a health status ('needs_attention', 'new', 'quieter', 'healthy') and a one-sentence summary, sorted with impacted accounts first. Use to survey account health or resolve a company name or domain before calling customer_problems; do not use to fetch raw log lines (use customer_problems or search_logs). Strictly read-only and backed by a ~30-minute cached snapshot (`cache_status`: 'fresh', 'stale', or 'generating'). Requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Optional case-insensitive substring filter matched against customer display name or domain (for example 'acme' or 'acme.com'). Omit to list all active customers.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "List Customer Health Status",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "customer_problems",
    description:
      "Return ongoing production problems for one specific customer over the last 7 days, including plain-English cause, affected field, 7-day and 24-hour counts, recovery status, and up to 5 sample log lines for the top 3 problems. Use when investigating a named customer or domain (for example 'what is broken for Acme?'); use whats_broken for a cross-tenant summary or explain_problem for a single pattern_id. Strictly read-only, merges multi-domain accounts sharing a display name, and returns `error.candidates` rather than guessing on ambiguous matches. Requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        customer: {
          type: "string",
          description:
            "Customer domain key (for example 'acme.com', or 'individual' for free-mail users) or display name ('Acme'), matched case-insensitively across names, domains, and aliases.",
        },
      },
      required: ["customer"],
      additionalProperties: false,
    },
    annotations: {
      title: "Customer-Specific Problems",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "explain_problem",
    description:
      "Explain a specific log error pattern (`pattern_id`) in plain English with affected customers, 7-day and 24-hour occurrence counts, code location when present in telemetry, and up to 5 live sample log lines. Use after obtaining a `pattern_id` from whats_broken, customer_problems, top_patterns, or search_logs; do not use without a known pattern identifier. Strictly read-only, fetches bounded live sample lines within a few seconds, and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        pattern_id: {
          type: "string",
          description:
            "Canonical log pattern identifier returned by whats_broken, customer_problems, top_patterns, trace_logs, or search_logs.",
        },
        problem_id: {
          type: "string",
          description:
            "Optional alias for pattern_id when passed from a customer report entry. Supply pattern_id when available.",
        },
        company: {
          type: "string",
          description:
            "Optional customer name or domain filter (for example 'acme.com') to scope sample lines and counts when one pattern affects multiple customers.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Explain Error Pattern",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "search_logs",
    description:
      "Search production log lines matching a structured filter query and time window, returning newest matching lines first with a rerunnable `evidence_id` and `permalink`. Use to inspect specific log events by service, severity, route, trace, pattern, or substring; prefer count_logs for volume totals or top_patterns to summarize noisy streams before fetching lines. Strictly read-only, caps results at 50 lines per call (bodies truncated to 400 characters unless attributes are requested), and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Compact log filter syntax supporting `service:api`, `env:production`, `level>=warn`, quoted phrases `\"connection reset\"`, `trace:<id>`, `pattern:<id>`, `attr.http.route:/v1/orders`, and `-` exclusions. Pass empty string `\"\"` to match all logs in the window.",
        },
        ...TIME_PROPERTIES,
        limit: {
          type: "integer",
          description:
            "Maximum number of log lines to return (1 to 50). Defaults to 20.",
          minimum: 1,
          maximum: 50,
          default: 20,
        },
        include_attributes: {
          type: "boolean",
          description:
            "When true, include structured OpenTelemetry/log attributes on each returned line. Defaults to false to keep context compact.",
          default: false,
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: {
      title: "Search Production Logs",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "count_logs",
    description:
      "Count log lines matching a filter query over a time window, optionally grouped by a dimension or bucketed into fixed time intervals. Use to measure error rates, spikes, or volume breakdowns before pulling raw lines with search_logs; do not use when exact log message text is needed. Strictly read-only, returns a cited `evidence_id`, and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Compact log filter query (for example `service:api level>=error` or `\"timeout\"`). Pass `\"\"` to count all ingested lines in the window.",
        },
        ...TIME_PROPERTIES,
        group_by: {
          type: "string",
          description:
            "Optional grouping dimension: one of `service`, `environment`, `version`, `commit_sha`, `deploy_id`, `severity`, `pattern_id`, or `attr:<key>` (for example `attr:http.status_code`).",
        },
        bucket_seconds: {
          type: "integer",
          description:
            "Optional time-series bucket width in positive integer seconds (for example 60 for per-minute counts or 3600 for hourly counts).",
          minimum: 1,
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: {
      title: "Count and Group Logs",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "top_patterns",
    description:
      "Aggregate matching logs into their most frequent normalized message templates (`pattern_id`) for a time window. Use to get oriented on a chatty service without reading thousands of individual lines, then pass an interesting `pattern_id` to explain_problem or search_logs; use compare_windows instead when diffing before and after a deploy. Strictly read-only and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Optional log filter query to scope pattern extraction (for example `service:worker level>=warn`). Defaults to `\"\"` (all logs).",
          default: "",
        },
        ...TIME_PROPERTIES,
        limit: {
          type: "integer",
          description:
            "Maximum number of top log patterns to return (1 to 50). Defaults to 20.",
          minimum: 1,
          maximum: 50,
          default: 20,
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Top Log Patterns",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "compare_windows",
    description:
      "Diff log patterns between a baseline window (`before_from`..`before_to`) and a comparison window (`after_from`..`after_to`), returning patterns that newly appeared, vanished, or significantly shifted rate with cited evidence. Use to diagnose regressions across an incident start time or release window; prefer get_change when a tracked deploy ID or PR number is already known. Strictly read-only and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Optional log filter query applied equally to both windows (for example `service:api env:production`). Defaults to `\"\"`.",
          default: "",
        },
        before_from: {
          type: "string",
          description:
            "Baseline window start as RFC3339 timestamp or relative offset (for example '2h').",
        },
        before_to: {
          type: "string",
          description:
            "Baseline window end as RFC3339 timestamp or relative offset (for example '1h').",
        },
        after_from: {
          type: "string",
          description:
            "Comparison window start as RFC3339 timestamp or relative offset (for example '1h').",
        },
        after_to: {
          type: "string",
          description:
            "Comparison window end as RFC3339 timestamp or relative offset (for example 'now' or current RFC3339 time).",
        },
      },
      required: ["before_from", "before_to", "after_from", "after_to"],
      additionalProperties: false,
    },
    annotations: {
      title: "Compare Log Time Windows",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "trace_logs",
    description:
      "Retrieve the complete timeline for a single distributed `trace_id`, combining compact OpenTelemetry span summaries (service, operation name, duration, parent, status, exception) with every correlated log line ordered chronologically. Use when you have a `trace_id` from search_logs or customer_problems and want end-to-end request flow; do not use for cross-request searches (use search_logs). Strictly read-only and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        trace_id: {
          type: "string",
          description:
            "Exact OpenTelemetry or request trace identifier (for example '4bf92f3577b34da6a3ce929d0e0e4736').",
        },
      },
      required: ["trace_id"],
      additionalProperties: false,
    },
    annotations: {
      title: "Inspect Trace Timeline and Logs",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "list_services",
    description:
      "List every instrumented service and environment sending telemetry, along with its active version/commit and 24-hour log line volume. Use to discover valid `service:` and `env:` filter values before calling search_logs, count_logs, or list_changes; does not return individual log entries. Strictly read-only and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      title: "List Instrumented Services",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "list_changes",
    description:
      "List recent production deploys (`change_id`) with headline summaries and counts of newly appeared, vanished, and rate-shifted log patterns plus telemetry blind spots. Use to check whether an incident correlates with a recent release before drilling into one deploy with get_change. Strictly read-only and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        service: {
          type: "string",
          description:
            "Optional service name from list_services to filter deploys to a single service.",
        },
        limit: {
          type: "integer",
          description:
            "Maximum number of recent deploys to return (1 to 50). Defaults to 10.",
          minimum: 1,
          maximum: 50,
          default: 10,
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "List Recent Deploys",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "get_change",
    description:
      "Fetch the full post-deploy verification report for a single deploy, including commits, pull request metadata, cited behavioral summary, appeared/vanished/shifted log patterns, touch points, and telemetry blind spots. Use when verifying a specific `change_id`, PR number, or commit SHA; use list_changes first if the identifier is unknown. Strictly read-only and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        change_id: {
          type: "string",
          description:
            "Deploy identifier (`chg_...`), pull request number (for example '2896'), or Git commit SHA prefix (7 or more hex characters).",
        },
      },
      required: ["change_id"],
      additionalProperties: false,
    },
    annotations: {
      title: "Get Deploy Change Report",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "get_evidence",
    description:
      "Retrieve a stored `evidence_id` citation produced by search_logs, count_logs, compare_windows, or ask, optionally rerunning the underlying query to verify reproducibility. Use to inspect or audit the exact log lines backing an earlier tool citation; do not use for new ad-hoc searches (use search_logs). Strictly read-only and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        evidence_id: {
          type: "string",
          description:
            "Evidence identifier (`ev_...`) returned by a previous Libra Logs MCP tool call.",
        },
        rerun: {
          type: "boolean",
          description:
            "When true, re-executes the stored query against retention storage to confirm identical log lines are returned. Defaults to false.",
          default: false,
        },
      },
      required: ["evidence_id"],
      additionalProperties: false,
    },
    annotations: {
      title: "Fetch or Verify Cited Evidence",
      ...READ_ONLY_ANNOTATIONS,
    },
  },
  {
    name: "ask",
    description:
      "Run a server-side multi-query production investigation for a plain-English question and return an answer where every sentence cites reproducible `evidence_id` references (or explicitly sets `inconclusive: true` when telemetry cannot prove a claim). Use only when you want Libra Logs to orchestrate the investigation end to end; inside coding agents that prefer direct control over each query step, call whats_broken, customer_problems, and search_logs directly instead. Strictly read-only, invokes server-side reasoning, and requires LIBRA_LOGS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        question: {
          type: "string",
          description:
            "Plain-English question about production behavior, customer errors, or deploy impact (for example 'Did errors on /v1/checkout increase after the last deploy?').",
        },
      },
      required: ["question"],
      additionalProperties: false,
    },
    annotations: {
      title: "Ask Cited Production Question",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
];
