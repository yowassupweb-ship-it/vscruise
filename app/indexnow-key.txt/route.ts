import { IS_PROD_DEPLOYMENT } from "@/lib/site";

export const dynamic = "force-dynamic";

export function GET() {
  const key = process.env.CRUISE_INDEXNOW_KEY;
  if (!IS_PROD_DEPLOYMENT || !key || !/^[a-z0-9-]{8,128}$/i.test(key)) {
    return new Response(null, { status: 404 });
  }
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
