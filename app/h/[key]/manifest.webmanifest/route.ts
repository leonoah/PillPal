import manifest from "@/app/manifest";

export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const body = { ...manifest(), id: `/h/${key}`, start_url: `/h/${key}`, scope: "/" };
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store" },
  });
}
