// /notion 쓰기 경로용 어드민 인증. 토큰 검증은 scc-server 에 맡긴다(서명 키를 어드민이 모른다).
export function getAdminApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_DEPLOY_TYPE === "live") {
    return "https://api.staircrusher.club/admin"
  }
  if (process.env.NEXT_PUBLIC_DEPLOY_TYPE === "local") {
    return "http://localhost:8082/admin"
  }
  return "https://api.dev.staircrusher.club/admin"
}

/** 유효한 어드민 토큰이면 Authorization 헤더 값을, 아니면 에러 Response 를 돌려준다. */
export async function requireAdmin(
  request: Request,
): Promise<{ authorization: string } | Response> {
  const authorization = request.headers.get("authorization")
  if (!authorization?.startsWith("Bearer ")) {
    return new Response("Unauthorized", { status: 401 })
  }
  try {
    // 어드민 인가가 걸린 가장 가벼운 조회로 토큰을 검증한다.
    const res = await fetch(`${getAdminApiBaseUrl()}/home-announcements`, {
      headers: { Authorization: authorization },
      cache: "no-store",
    })
    if (res.ok) return { authorization }
    return new Response("Unauthorized", {
      status: res.status === 403 ? 403 : 401,
    })
  } catch {
    return new Response("Auth check failed", { status: 502 })
  }
}
