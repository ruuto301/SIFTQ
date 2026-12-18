const port = Number(process.env["LHCI_PORT"] ?? "4181");
const baseUrl = `http://127.0.0.1:${port}`;
const cookie = process.env["LHCI_COOKIE"] ?? "";

const deterministicAudits = {
  // Resource size and request count budgets for the mobile presets.
  "resource-summary:script:size": ["error", { maxNumericValue: 320000 }],
  "resource-summary:stylesheet:size": ["error", { maxNumericValue: 30000 }],
  "resource-summary:image:size": ["error", { maxNumericValue: 100000 }],
  "resource-summary:total:size": ["error", { maxNumericValue: 380000 }],
  "resource-summary:total:count": ["error", { maxNumericValue: 20 }],
  "resource-summary:third-party:count": ["error", { maxNumericValue: 0 }],
  "resource-summary:third-party:size": ["error", { maxNumericValue: 0 }],
  // No external CDN/third-party scripts.
  "third-party-summary": ["error", { maxLength: 0 }],
  // Hashed assets must stay cacheable with a long TTL.
  "uses-long-cache-ttl": ["error", { maxLength: 0 }],
  // Offscreen images must stay lazy so they do not block initial paint.
  "offscreen-images": ["error", { maxLength: 0 }],
  // Timing and score audits are warn-only and never fail CI.
  "categories:performance": ["warn", { minScore: 0.8 }],
  "first-contentful-paint": ["warn", { maxNumericValue: 2000 }],
  "largest-contentful-paint": ["warn", { maxNumericValue: 2500 }],
  "speed-index": ["warn", { maxNumericValue: 3000 }],
  "total-blocking-time": ["warn", { maxNumericValue: 200 }],
  "cumulative-layout-shift": ["warn", { maxNumericValue: 0.1 }],
  "server-response-time": ["warn", { maxNumericValue: 600 }],
  "network-rtt": ["warn", { maxNumericValue: 200 }],
  "network-server-latency": ["warn", { maxNumericValue: 600 }],
};

module.exports = {
  ci: {
    collect: {
      url: [`${baseUrl}/ideas`, `${baseUrl}/tasks`, `${baseUrl}/ds`],
      numberOfRuns: 1,
      settings: {
        formFactor: "mobile",
        screenEmulation: {
          mobile: true,
          width: 412,
          height: 823,
          deviceScaleFactor: 1.75,
          disabled: false,
        },
        extraHeaders: { Cookie: cookie },
        chromeFlags: "--no-sandbox --disable-dev-shm-usage",
      },
    },
    assert: {
      assertions: deterministicAudits,
    },
  },
};
