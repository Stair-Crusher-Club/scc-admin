"use client"

import { UseFormReturn, useFieldArray } from "react-hook-form"

import { css } from "@/styles/css"
import { Flex } from "@/styles/jsx"

import { ChallengeFormValues } from "./ChallengeForm"

const labelStyle = css({ fontSize: "14px", fontWeight: "500", display: "block", marginBottom: "4px" })
const inputStyle = {
  padding: "8px",
  border: "1px solid #d1d5db",
  borderRadius: "6px",
  fontSize: "14px",
  _disabled: { backgroundColor: "#f9fafb", color: "#6b7280" },
} as const
const buttonStyle = css({
  padding: "6px 10px",
  border: "1px solid #d1d5db",
  borderRadius: "6px",
  fontSize: "13px",
  cursor: "pointer",
  _disabled: { cursor: "not-allowed", opacity: 0.5 },
})

interface Props {
  form: UseFormReturn<ChallengeFormValues>
  disabled: boolean
}

/** 챌린지 정복 완료 화면(권역 카드) 데이터. 참여자·카드가 모두 비면 저장 시 null 로 보낸다. */
export default function ConquestCompletionSection({ form, disabled }: Props) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "conquestCompletion.cards" })

  return (
    <section className={css({ width: "50rem", marginTop: "24px", padding: "16px", border: "1px solid #e5e7eb", borderRadius: "8px" })}>
      <h3 className={css({ fontSize: "16px", fontWeight: "600", marginBottom: "12px" })}>정복 완료 화면</h3>

      <label htmlFor="conquestParticipantUserIds" className={labelStyle}>
        참여자 userId 목록
      </label>
      <textarea
        {...form.register("conquestCompletion.participantUserIdsText")}
        id="conquestParticipantUserIds"
        rows={4}
        placeholder="쉼표 또는 줄바꿈으로 구분"
        disabled={disabled}
        className={css(inputStyle, { width: "100%", fontFamily: "monospace" })}
      />
      <div className={css({ fontSize: "12px", color: "#6b7280", marginBottom: "16px" })}>
        「N명과 함께 정복 완료!」 배너와 정복자 닉네임 목록에 쓰입니다.
      </div>

      <span className={labelStyle}>권역 카드 (위에서부터 화면 순서)</span>
      {fields.map((field, index) => (
        <Flex key={field.id} gap="8px" marginBottom="8px" alignItems="center">
          <input
            {...form.register(`conquestCompletion.cards.${index}.placeListId`)}
            placeholder="저장리스트 ID"
            disabled={disabled}
            className={css(inputStyle, { width: "16rem", fontFamily: "monospace" })}
          />
          <input
            {...form.register(`conquestCompletion.cards.${index}.title`)}
            placeholder="제목 (예: 올리브영 서울 정복 : 서울 전체)"
            disabled={disabled}
            className={css(inputStyle, { flex: 1 })}
          />
          <input
            {...form.register(`conquestCompletion.cards.${index}.subtitle`)}
            placeholder="부제 (예: 서울 25개 자치구)"
            disabled={disabled}
            className={css(inputStyle, { width: "10rem" })}
          />
          <button type="button" className={buttonStyle} disabled={disabled || index === 0} onClick={() => move(index, index - 1)}>
            ↑
          </button>
          <button
            type="button"
            className={buttonStyle}
            disabled={disabled || index === fields.length - 1}
            onClick={() => move(index, index + 1)}
          >
            ↓
          </button>
          <button type="button" className={buttonStyle} disabled={disabled} onClick={() => remove(index)}>
            삭제
          </button>
        </Flex>
      ))}
      <button
        type="button"
        className={buttonStyle}
        disabled={disabled}
        onClick={() => append({ placeListId: "", title: "", subtitle: "" })}
      >
        + 카드 추가
      </button>
    </section>
  )
}
