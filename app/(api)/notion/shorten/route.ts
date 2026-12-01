import { getAdminApiBaseUrl, requireAdmin } from "@/lib/notion-auth"

export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"

export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if (auth instanceof Response) return auth

  try {
    const { url } = await request.json()
    if (!url || typeof url !== "string") {
      return new Response("Missing 'url' in request body", { status: 400 })
    }

    const baseUrl = getAdminApiBaseUrl()
    const res = await fetch(`${baseUrl}/shortenUrl`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: auth.authorization,
      },
      body: JSON.stringify({ url }),
    })

    if (!res.ok) {
      const text = await res.text().catch(() => "")
      return new Response(text || "Shortening failed", { status: res.status })
    }

    const data = await res.json()
    return Response.json({ shortUrl: data.shortUrl })
  } catch {
    return new Response("Failed to shorten URL", { status: 500 })
  }
}
