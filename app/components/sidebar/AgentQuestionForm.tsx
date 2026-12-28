"use client";

import { useState } from "react";
import type { AgentQuestion } from "@/lib/ai/types";
import { formatAgentQuestionReply } from "./agent-response";

type Answer = { optionIds?: string[]; custom?: string };

export default function AgentQuestionForm({
  questions,
  disabled,
  onSubmit,
}: {
  questions: AgentQuestion[];
  disabled: boolean;
  onSubmit: (reply: string) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const reply = formatAgentQuestionReply(questions, answers);

  function updateAnswer(questionId: string, answer: Answer) {
    setAnswers((current) => ({ ...current, [questionId]: answer }));
  }

  function toggleOption(question: AgentQuestion, optionId: string) {
    const current = answers[question.id]?.optionIds ?? [];
    const optionIds = question.multiple
      ? current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId]
      : [optionId];
    updateAnswer(question.id, { optionIds });
  }

  return (
    <form
      className="mt-2 flex w-full flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!reply || disabled) return;
        onSubmit(reply);
      }}
    >
      {questions.map((question) => {
        const answer = answers[question.id] ?? {};
        return (
          <fieldset key={question.id} className="min-w-0" disabled={disabled}>
            <legend className="mb-1.5 text-xs font-semibold text-white">
              {question.prompt}
            </legend>
            {question.multiple && (
              <p className="mb-1.5 text-[10px] text-white/60">Pick one or more</p>
            )}
            <div className="flex flex-col gap-1">
              {question.options.map((option) => {
                const selected =
                  Boolean(answer.optionIds?.includes(option.id)) && !answer.custom?.trim();
                const label = option.recommended
                  ? `${option.label} (Recommended)`
                  : option.label;
                return (
                  <label
                    key={option.id}
                    className={`flex items-start gap-2 rounded-lg bg-white/10 p-2 text-xs text-white ${
                      disabled
                        ? "cursor-not-allowed opacity-40"
                        : "cursor-pointer hover:bg-white/15"
                    }`}
                  >
                    <input
                      type={question.multiple ? "checkbox" : "radio"}
                      name={question.id}
                      value={option.id}
                      checked={selected}
                      disabled={disabled}
                      onChange={() => toggleOption(question, option.id)}
                      className="mt-0.5"
                    />
                    <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                      {label}
                    </span>
                  </label>
                );
              })}
            </div>
            <label className="mt-1.5 block">
              <span className="sr-only">Explain your answer for {question.prompt}</span>
              <textarea
                rows={2}
                disabled={disabled}
                value={answer.custom ?? ""}
                placeholder="Or explain in your own words"
                className="mt-1 w-full resize-none rounded-lg bg-black/20 px-2 py-1.5 text-xs text-white outline-none placeholder:text-white/40 disabled:opacity-40"
                onChange={(event) =>
                  updateAnswer(question.id, { custom: event.currentTarget.value })
                }
              />
            </label>
          </fieldset>
        );
      })}
      <button
        type="submit"
        disabled={disabled || !reply}
        className="self-end rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-black transition-opacity disabled:cursor-not-allowed disabled:opacity-30"
      >
        Send answer
      </button>
    </form>
  );
}
