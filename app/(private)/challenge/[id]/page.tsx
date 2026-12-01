"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"

import { deleteChallenge, updateChallenge, useChallenge } from "@/lib/apis/api"
import { useConquerTargetPlaceLists } from "@/lib/apis/conquerTargetPlaceList"
import {
  AdminChallengeConquestCompletionDto,
  AdminChallengeDTO,
  AdminChallengeWelcomePopupDto,
  AdminUpdateChallengeRequestDTO,
} from "@/lib/generated-sources/openapi"

import { Contents } from "@/components/layout"

import ChallengeForm, {
  ChallengeFormValues,
  PARTNER_LABEL_NAME_REQUIRED_MESSAGE,
  actionOptions,
  defaultValues,
  isPartnerLabelNameMissing,
} from "../components/ChallengeForm"
import ConquestCompletionSection from "../components/ConquestCompletionSection"
import * as S from "./page.style"

export default function ChallengeDetail() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const { data: challenge } = useChallenge({ id })
  const { data: conquerTargetPlaceLists } = useConquerTargetPlaceLists()
  const queryClient = useQueryClient()
  const form = useForm<ChallengeFormValues>({ defaultValues })
  const [editMode, setEditMode] = useState(false)
  const originalChallenge = challenge

  // ctpl 챌린지는 goal이 서버가 리스트 크기로 덮어쓴 값이므로 마일스톤 끝에 붙이지 않는다.
  // (미선택 챌린지는 기존과 동일하게 goal을 마지막 마일스톤으로 되돌려 채운다)
  function toMilestoneOptions(c: AdminChallengeDTO) {
    const milestoneOptions = c.milestones.map((v) => ({ label: v.toString(), value: v.toString() }))
    if (c.conquerTargetPlaceListId) return milestoneOptions
    return [...milestoneOptions, { label: c.goal.toString(), value: c.goal.toString() }]
  }

  function toConquerTargetPlaceListOption(c: AdminChallengeDTO) {
    if (!c.conquerTargetPlaceListId) return { label: "(지정 안 함)", value: "" }
    const matched = conquerTargetPlaceLists?.find((l) => l.id === c.conquerTargetPlaceListId)
    return { label: matched?.name ?? c.conquerTargetPlaceListId, value: c.conquerTargetPlaceListId }
  }

  function toConquestCompletionFormValues(c: AdminChallengeDTO): ChallengeFormValues["conquestCompletion"] {
    return {
      homeCardImageUrl: c.conquestCompletion?.homeCardImageUrl ?? null,
      bannerImageUrl: c.conquestCompletion?.bannerImageUrl ?? null,
      participantUserIdsText: c.conquestCompletion?.participantUserIds.join("\n") ?? "",
      cards: c.conquestCompletion?.cards ?? [],
    }
  }

  useEffect(() => {
    if (!challenge) return
    form.reset({
      name: challenge.name,
      inviteCode: challenge.invitationCode || "",
      joinCode: challenge.passcode || "",
      startDate: new Date(challenge.startsAtMillis),
      joinStartDate: challenge.joinStartAtMillis ? new Date(challenge.joinStartAtMillis) : null,
      endDate: challenge.endsAtMillis ? new Date(challenge.endsAtMillis) : null,
      milestones: toMilestoneOptions(challenge),
      questActions: actionOptions.filter((v) => challenge.conditions[0]?.actionCondition?.types?.includes(v.value)),
      conquerTargetPlaceList: toConquerTargetPlaceListOption(challenge),
      description: challenge.description,
      isB2B: challenge.isB2B ?? false,
      isRetroactiveContributionEnabled: challenge.isRetroactiveContributionEnabled ?? false,
      b2bFormSchema: challenge.b2bFormSchema,
      crusherGroupName: challenge.crusherGroup?.name || "",
      imageUrl: challenge.crusherGroup?.icon?.url || "",
      imageWidth: challenge.crusherGroup?.icon?.width,
      imageHeight: challenge.crusherGroup?.icon?.height,
      lastMonthRankImageUrl: challenge.lastMonthRankImageUrl || null,
      modalImageUrl: challenge.modalImageUrl || null,
      welcomePopup: {
        imageUrl: challenge.welcomePopup?.imageUrl || null,
        description: challenge.welcomePopup?.description || null,
      },
      conquestCompletion: toConquestCompletionFormValues(challenge),
    })
  }, [challenge, conquerTargetPlaceLists])

  async function confirmAndDeleteChallenge() {
    if (!confirm("정말 삭제하시겠습니까?")) return
    await deleteChallenge({ id })
    queryClient.invalidateQueries({ queryKey: ["@challenges"], exact: true })
    router.back()
  }

  async function confirmAndUpdateChallenge(values: ChallengeFormValues) {
    if (isPartnerLabelNameMissing(values)) {
      alert(PARTNER_LABEL_NAME_REQUIRED_MESSAGE)
      return
    }
    if (!confirm("정말 수정하시겠습니까?")) return
    let icon
    if (values.imageUrl && values.imageUrl.trim() !== "") {
      icon = {
        url: values.imageUrl,
        width: values.imageWidth!!,
        height: values.imageHeight!!,
      }
    } else {
      icon = undefined
    }

    let crusherGroup
    if (values.crusherGroupName == null || values.crusherGroupName === "") {
      crusherGroup = undefined
    } else {
      crusherGroup = {
        name: values.crusherGroupName,
        icon: icon,
      }
    }

    const milestoneNumbers = values.milestones.map((v) => parseInt(v.value))
    // ctpl 선택 시 goal/conditions 는 서버가 리스트 기준으로 덮어쓴다 — 미선택 경로는 기존과 동일.
    const conquerTargetPlaceListId = values.conquerTargetPlaceList?.value || undefined

    // 둘 다 비면 커스텀 팝업 없음(기본 팝업 사용) — undefined로 보내면 JSON 직렬화 시 키 자체가
    // 빠져서 서버가 null로 받는 것과 동일하게 처리된다(AdminUpdateChallengeRequestDTO.welcomePopup
    // 은 Kotlin 쪽도 평범한 nullable 필드라 부재/명시적 null을 구분하지 않음 — scc-server 확인).
    const welcomePopup: AdminChallengeWelcomePopupDto | undefined =
      values.welcomePopup?.imageUrl || values.welcomePopup?.description
        ? { imageUrl: values.welcomePopup.imageUrl || undefined, description: values.welcomePopup.description || undefined }
        : undefined

    if (values.conquestCompletion.cards.some((c) => !c.placeListId.trim() || !c.title.trim())) {
      alert("정복 완료 화면 카드의 저장리스트 ID와 제목을 입력해주세요.")
      return
    }
    const homeCardImageUrl = values.conquestCompletion.homeCardImageUrl || null
    const bannerImageUrl = values.conquestCompletion.bannerImageUrl || null
    const participantUserIds = values.conquestCompletion.participantUserIdsText
      .split(/[,\n]/)
      .map((u) => u.trim())
      .filter(Boolean)
    const conquestCompletion: AdminChallengeConquestCompletionDto | null =
      homeCardImageUrl || bannerImageUrl || participantUserIds.length > 0 || values.conquestCompletion.cards.length > 0
        ? { homeCardImageUrl, bannerImageUrl, participantUserIds, cards: values.conquestCompletion.cards }
        : null

    const payload: AdminUpdateChallengeRequestDTO = {
      name: values.name,
      invitationCode: values.inviteCode || undefined,
      passcode: values.joinCode || undefined,
      startsAtMillis: values.startDate.getTime(),
      joinStartAtMillis: values.joinStartDate ? values.joinStartDate.getTime() : undefined,
      endsAtMillis: values.endDate ? values.endDate.getTime() : undefined,
      goal: conquerTargetPlaceListId ? 0 : (milestoneNumbers.at(-1) ?? 0),
      milestones: conquerTargetPlaceListId ? milestoneNumbers : milestoneNumbers.slice(0, -1),
      conditions: conquerTargetPlaceListId
        ? []
        : [
            {
              addressCondition: { rawEupMyeonDongs: values.questRegions?.map((v) => v.label.split(" ").at(-1) ?? "") || [] },
              actionCondition: { types: values.questActions.map((v) => v.value) as any },
            },
          ],
      conquerTargetPlaceListId,
      description: values.description,
      isB2B: values.isB2B,
      isRetroactiveContributionEnabled: values.isRetroactiveContributionEnabled,
      b2bFormSchema: values.isB2B ? values.b2bFormSchema : undefined,
      crusherGroup: crusherGroup,
      lastMonthRankImageUrl: values.lastMonthRankImageUrl || undefined,
      modalImageUrl: values.modalImageUrl || undefined,
      welcomePopup,
      // ponytail: 생성 타입에 `| null` 이 빠져 캐스팅 — 비우면 명시적 null 로 서버 값을 지운다.
      conquestCompletion: conquestCompletion as AdminChallengeConquestCompletionDto | undefined,
    }
    await updateChallenge({ id, payload })
    alert("챌린지가 수정되었습니다.")
    // 챌린지 상세 데이터 다시 불러오기
    await queryClient.invalidateQueries({ queryKey: ["@challenge", id] })
    // 챌린지 목록 데이터도 다시 불러오기
    await queryClient.invalidateQueries({ queryKey: ["@challenges"] })
    setEditMode(false)
  }

  function handleFormSubmit(values: ChallengeFormValues) {
    if (!editMode) return
    confirmAndUpdateChallenge(values)
  }

  return (
    <>
      <Contents.Normal>
        <ChallengeForm id="edit-challenge" form={form} onSubmit={handleFormSubmit} isEditMode={editMode} />
        <ConquestCompletionSection form={form} disabled={!editMode} />
        {editMode ? (
          <S.ButtonGroup>
            <S.SubmitButton type="submit" form="edit-challenge">
              수정 완료
            </S.SubmitButton>
            <S.CancelButton
              type="button"
              onClick={() => {
                setEditMode(false)
                if (originalChallenge) {
                  form.reset({
                    name: originalChallenge.name,
                    inviteCode: originalChallenge.invitationCode || "",
                    joinCode: originalChallenge.passcode || "",
                    startDate: new Date(originalChallenge.startsAtMillis),
                    joinStartDate: originalChallenge.joinStartAtMillis ? new Date(originalChallenge.joinStartAtMillis) : null,
                    endDate: originalChallenge.endsAtMillis ? new Date(originalChallenge.endsAtMillis) : null,
                    milestones: toMilestoneOptions(originalChallenge),
                    questActions: actionOptions.filter(
                      (v) => originalChallenge.conditions?.[0]?.actionCondition?.types?.includes(v.value) ?? false,
                    ),
                    conquerTargetPlaceList: toConquerTargetPlaceListOption(originalChallenge),
                    description: originalChallenge.description,
                    isB2B: originalChallenge.isB2B ?? false,
                    isRetroactiveContributionEnabled: originalChallenge.isRetroactiveContributionEnabled ?? false,
                    b2bFormSchema: originalChallenge.b2bFormSchema,
                    crusherGroupName: originalChallenge.crusherGroup?.name || "",
                    imageUrl: originalChallenge.crusherGroup?.icon?.url,
                    imageWidth: originalChallenge.crusherGroup?.icon?.width,
                    imageHeight: originalChallenge.crusherGroup?.icon?.height,
                    conquestCompletion: toConquestCompletionFormValues(originalChallenge),
                  })
                }
              }}
            >
              취소
            </S.CancelButton>
          </S.ButtonGroup>
        ) : (
          <S.ButtonGroup>
            <S.EditButton onClick={() => setEditMode(true)}>수정하기</S.EditButton>
          </S.ButtonGroup>
        )}
        <S.DeleteButton onClick={confirmAndDeleteChallenge}>삭제</S.DeleteButton>
      </Contents.Normal>
    </>
  )
}
