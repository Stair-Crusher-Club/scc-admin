#!/bin/bash
# 배포 보안 지도(CI 지문 artifact 계약): scc-server 레포 infra/deployer/README.md

set -e

if [[ $1 != "dev" && $1 != "live" ]]; then
  echo 'Usage: ./docker-push.sh (dev|live) [<release-version>]; <release-version> is "latest" by default'
  exit 0
fi;

IMAGE_TAG="${2:-"latest"}"
if [[ $1 = "dev" ]]; then
  IMAGE_TAG="$IMAGE_TAG-rc"
fi;

aws ecr-public get-login-password --region us-east-1 | docker login --username AWS --password-stdin public.ecr.aws/q0g6g7m8

docker buildx build --platform linux/amd64 -t public.ecr.aws/i6n1n6v2/scc-admin-frontend:$IMAGE_TAG --build-arg="NEXT_PUBLIC_DEPLOY_TYPE=$1" .
docker push public.ecr.aws/i6n1n6v2/scc-admin-frontend:$IMAGE_TAG

# CI 는 DIGEST_FILE 을 넘겨 지문을 artifact 로 남긴다 — 배포기는 태그가 아니라 이 지문으로 배포한다
# (배포 보안 지도: scc-server 레포 infra/deployer/README.md)
if [[ -n "${DIGEST_FILE:-}" ]]; then
  DIGEST=$(docker inspect --format='{{index .RepoDigests 0}}' public.ecr.aws/i6n1n6v2/scc-admin-frontend:$IMAGE_TAG | cut -d@ -f2)
  echo "$DIGEST" | grep -Eq '^sha256:[0-9a-f]{64}$'
  mkdir -p "$(dirname "$DIGEST_FILE")" && echo "$DIGEST" > "$DIGEST_FILE"
fi
