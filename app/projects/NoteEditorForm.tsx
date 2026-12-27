"use client";

import type { FormEvent } from "react";

const VARIANT_CLASSES = {
  create: {
    form: "modal-dialog w-full max-w-72 rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl",
    title:
      "mt-1 h-7 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-black/15",
    body: "mt-2 font-semibold min-h-24 w-full resize-y rounded-md bg-black/10 p-2 text-xs leading-5 outline-none focus:ring-2 focus:ring-black/15",
    actions: "mt-2 flex  w-full justify-between gap-1 pt-2",
    cancel:
      "h-7 w-full font-semibold rounded bg-black/10 px-2 text-xs font-medium text-black/60 hover:bg-black/20 hover:text-black",
    submit:
      "h-7 w-full rounded font-semibold bg-black px-3 text-xs font-medium text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50",
  },
  edit: {
    form: "modal-dialog max-h-[85vh] w-full max-w-72 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl",
    title:
      "mt-1 h-7 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50",
    body: "mt-2 min-h-24 max-h-[45vh] w-full resize-y overflow-y-auto rounded-md bg-black/10 p-2 text-xs leading-5 outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50",
    actions: "mt-2 flex w-full justify-between gap-1 pt-2",
    cancel:
      "h-7 w-full rounded bg-black/10 px-2 text-xs font-medium text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50",
    submit:
      "h-7 w-full rounded bg-black px-3 text-xs font-medium text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50",
  },
} as const;

export default function NoteEditorForm({
  variant,
  titleId,
  heading,
  description,
  title,
  body,
  error,
  pending,
  closing,
  submitLabel,
  pendingLabel,
  onTitleChange,
  onBodyChange,
  onCancel,
  onSubmit,
}: {
  variant: keyof typeof VARIANT_CLASSES;
  titleId: string;
  heading: string;
  description: string;
  title: string;
  body: string;
  error: string | null;
  pending: boolean;
  closing: boolean;
  submitLabel: string;
  pendingLabel: string;
  onTitleChange: (value: string) => void;
  onBodyChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const classes = VARIANT_CLASSES[variant];
  const disabled = pending || closing;

  return (
    <form
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onSubmit={onSubmit}
      className={classes.form}
    >
      <h2
        id={titleId}
        className="my-2 px-2 text-xs font-semibold leading-tight"
      >
        {heading}
      </h2>
      <p className="my-2 px-2 text-xs font-semibold leading-tight text-black/50">
        {description}
      </p>
      <input
        autoFocus
        type="text"
        aria-label="Note title"
        placeholder="Note title"
        value={title}
        maxLength={120}
        required
        disabled={disabled}
        onChange={(event) => onTitleChange(event.target.value)}
        className={classes.title}
      />
      <textarea
        aria-label="Note body"
        placeholder="Note body"
        value={body}
        disabled={disabled}
        onChange={(event) => onBodyChange(event.target.value)}
        className={classes.body}
      />
      {error && (
        <p
          role="alert"
          className="px-2 pt-2 text-[10px] leading-4 text-red-600"
        >
          {error}
        </p>
      )}
      <div className={classes.actions}>
        <button
          type="button"
          onClick={onCancel}
          disabled={disabled}
          className={classes.cancel}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!title.trim() || disabled}
          className={classes.submit}
        >
          {pending ? pendingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}
