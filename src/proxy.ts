export interface ProxyOptions {
  port?: number;
  origin?: string;
  credentials?: boolean;
}

export function createProxy(options: ProxyOptions = {}) {
  const port = options.port ?? parseInt(process.env.PORT || "8010", 10);
  const origin = options.origin ?? process.env.ORIGIN ?? "*";
  const credentials =
    options.credentials ?? process.env.CREDENTIALS === "true";

  function corsHeaders(req: Request): Record<string, string> {
    return {
      "access-control-allow-origin": origin,
      "access-control-allow-methods":
        req.headers.get("access-control-request-method") ||
        "GET,HEAD,PUT,PATCH,POST,DELETE",
      "access-control-allow-headers":
        req.headers.get("access-control-request-headers") || "*",
      ...(credentials && { "access-control-allow-credentials": "true" }),
      "access-control-max-age": "86400",
    };
  }

  const server = Bun.serve({
    port,
    async fetch(req) {
      const url = new URL(req.url);
      const encoded = url.pathname.slice(1) + url.search;

      // Health check
      if (!encoded || encoded === "favicon.ico") {
        return new Response(
          "dev-cors-proxy is running. Usage: http://localhost:" +
            port +
            "/{encoded_url}",
          { headers: { "content-type": "text/plain" } },
        );
      }

      const targetUrl = decodeURIComponent(encoded);

      if (!/^https?:\/\//i.test(targetUrl)) {
        return new Response(
          "Invalid URL: must start with http:// or https://",
          { status: 400 },
        );
      }

      console.log(`\x1b[32m→ ${req.method} ${targetUrl}\x1b[0m`);

      // Handle CORS preflight
      if (req.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: corsHeaders(req),
        });
      }

      try {
        const headers = new Headers(req.headers);
        headers.delete("host");
        headers.delete("origin");
        headers.delete("referer");

        const response = await fetch(targetUrl, {
          method: req.method,
          headers,
          body:
            req.method !== "GET" && req.method !== "HEAD"
              ? req.body
              : undefined,
          redirect: "follow",
        });

        const responseHeaders = new Headers(response.headers);

        responseHeaders.set("access-control-allow-origin", origin);
        if (credentials) {
          responseHeaders.set("access-control-allow-credentials", "true");
        }
        responseHeaders.delete("content-encoding");
        responseHeaders.delete("content-length");
        responseHeaders.delete("x-frame-options");
        responseHeaders.delete("content-security-policy");

        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers: responseHeaders,
        });
      } catch (e: any) {
        console.error(`\x1b[31m✗ ${targetUrl}: ${e.message}\x1b[0m`);
        return new Response("Proxy error: " + e.message, { status: 502 });
      }
    },
  });

  console.log(`\n\x1b[42m\x1b[30m dev-cors-proxy \x1b[0m\n`);
  console.log(`  Port:        \x1b[32m${port}\x1b[0m`);
  console.log(`  Credentials: \x1b[32m${credentials}\x1b[0m`);
  console.log(`  Origin:      \x1b[32m${origin}\x1b[0m\n`);
  console.log(
    `  Usage: \x1b[36mhttp://localhost:${port}/\x1b[1m{encoded_url}\x1b[0m\n`,
  );

  return server;
}
