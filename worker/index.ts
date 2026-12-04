// Cloudflare Worker (since 4.12.2026 instead of Vercel): static dist/ plus the mail bridge from
// api/send-verification.ts (called by the Convex backend with MAIL_BRIDGE_URL), run through a small adapter for the
// Vercel (req, res) style. Unknown paths serve index.html.
import sendVerification from "../api/send-verification";

async function runVercelHandler(handler: (req: any, res: any) => Promise<void>, request: Request) {
  const headers = Object.fromEntries([...request.headers].map(([name, value]) => [name.toLowerCase(), value]));
  let body: unknown;
  if (request.method !== "GET" && request.method !== "HEAD") {
    const text = await request.text();
    body = text;
    if ((request.headers.get("content-type") || "").includes("application/json") && text) {
      try { body = JSON.parse(text); } catch { body = text; }
    }
  }
  const outHeaders = new Headers();
  let status = 200;
  let payload: BodyInit | null = null;
  const res = {
    setHeader(name: string, value: unknown) { outHeaders.set(name, String(value)); return res; },
    status(code: number) { status = code; return res; },
    json(value: unknown) { outHeaders.set("content-type", "application/json; charset=utf-8"); payload = JSON.stringify(value); return res; },
    send(value: BodyInit) { payload = value; return res; },
    end(value?: BodyInit) { if (value !== undefined) payload = value; return res; },
  };
  await handler({ method: request.method, headers, body }, res);
  return new Response(payload, { status, headers: outHeaders });
}

export default {
  async fetch(request: Request, env: { ASSETS: { fetch(request: Request): Promise<Response> } }) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/send-verification") return runVercelHandler(sendVerification, request);
    return env.ASSETS.fetch(request);
  },
};
