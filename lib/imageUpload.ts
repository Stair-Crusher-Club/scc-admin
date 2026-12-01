import { api } from "./apis/api"
import { AdminImageUploadPurposeTypeDTO } from "./generated-sources/openapi"

/** S3 POST policy 가 강제하는 상한과 같다(서버 `S3PresignedPost.MAX_UPLOAD_BYTES`). 여기 검사는 안내용이다. */
const MAX_UPLOAD_BYTES = 30 * 1024 * 1024
const EXTENSION_BY_MIME: Record<string, string> = { "image/jpeg": "jpeg", "image/png": "png" }

/**
 * 이미지를 S3 presigned POST(v2)로 올리고 최종 URL 을 돌려준다.
 * 크기(30MB)·형식(JPG/PNG)·key 는 S3 가 강제한다 — 아래 사전 검사는 친절한 안내용.
 */
export async function uploadImage({
  file,
  purposeType,
}: {
  file: File
  purposeType: AdminImageUploadPurposeTypeDTO
}): Promise<string> {
  const extension = EXTENSION_BY_MIME[file.type]
  const rejection = !extension
    ? `JPG·PNG 이미지만 올릴 수 있어요. (${file.name})`
    : file.size > MAX_UPLOAD_BYTES
      ? `이미지 용량이 너무 커요. 30MB 이하로 줄여서 올려주세요. (${file.name})`
      : null
  if (rejection) {
    alert(rejection)
    throw new Error(rejection)
  }

  const res = await api.default.adminCreateImageUploadUrlsV2({ purposeType, count: 1, filenameExtension: extension })
  const form = res.data.forms[0]

  const body = new FormData()
  Object.entries(form.fields).forEach(([name, value]) => body.append(name, value))
  body.append("file", file) // S3 는 file 뒤의 필드를 무시한다 — 반드시 마지막
  const response = await fetch(form.url, { method: "POST", body, credentials: "omit" })
  if (!response.ok) {
    const errorText = await response.text()
    console.error("S3 Upload Error:", { status: response.status, body: errorText })
    throw new Error(`S3 upload failed: ${response.status} ${response.statusText}\n${errorText}`)
  }
  return form.imageUrl
}

/**
 * Upload multiple image files to S3 and return the final URLs
 */
export async function uploadImages({
  files,
  purposeType,
}: {
  files: File[]
  purposeType: AdminImageUploadPurposeTypeDTO
}): Promise<string[]> {
  // Upload all files in parallel
  const uploadPromises = files.map((file) => uploadImage({ file, purposeType }))
  return Promise.all(uploadPromises)
}
