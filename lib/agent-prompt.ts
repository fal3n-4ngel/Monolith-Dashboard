const DEFAULT_ENDPOINT = "https://monolith-postbacks.adithyakrishnan.com/api/v1/events/postback";

export function buildAgentIntegrationPrompt(opts: {
  appId?: string;
  events?: Record<string, string[]>;
  endpoint?: string;
}): string {
  const appId = opts.appId?.trim() || "<your-app-id>";
  const endpoint = opts.endpoint?.trim() || DEFAULT_ENDPOINT;

  const domainLines = Object.entries(opts.events ?? {})
    .filter(([, evs]) => evs.length > 0)
    .map(([domain, evs]) => `  - ${domain}: ${evs.join(", ")}`);

  const eventsBlock =
    domainLines.length > 0
      ? `Registered domains & allowlisted eventType values:\n${domainLines.join("\n")}`
      : `Allowlisted eventType values: use ONLY the UPPER_SNAKE_CASE event names registered for "${appId}" in Monolith (/apps).`;

  return `Integrate Monolith audit telemetry into this application.

## Connection
- Endpoint: POST ${endpoint}
- Auth: Header \`Authorization: Bearer <MONOLITH_API_KEY>\` (read \`process.env.MONOLITH_API_KEY\` — never hardcode the key in source code; document \`MONOLITH_API_KEY=\` in \`.env.example\`)
- sourceApp: "${appId}"
- ${eventsBlock}

## Payload Contract
Send JSON with:
\`\`\`json
{
  "sourceApp": "${appId}",
  "eventId": "<uuid-v4>",
  "eventType": "<ALLOWLISTED_EVENT_TYPE>",
  "userId": "<acting-user-id>",
  "entityId": "<affected-resource-id>",
  "itemCount": 1,
  "timestamp": 1735689600000,
  "payload": {
    "userEmail": "<acting-user-email>",
    "environment": "production"
  }
}
\`\`\`

## Implementation Rules
1. Create a small reusable helper (e.g. \`lib/monolith.ts\`) with a \`recordDomainEvent(...)\` function.
2. Make it **fail-soft & non-blocking**: wrap the \`fetch\` in \`try/catch\` (never throw into user requests) and use \`after()\` in Next.js App Router or background dispatch where available.
3. Set \`payload.environment\` to \`"production"\` in prod, \`"uat"\` in staging, or \`"local"\` in dev.
4. Wire \`recordDomainEvent\` into key create/update/delete and auth mutations across the app using only the allowlisted \`eventType\` names above.`;
}
