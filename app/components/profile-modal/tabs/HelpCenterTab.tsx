"use client";

import { useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import ProfileTabLayout from "../ProfileTabLayout";

const questions = [
  {
    question: "How do I start a new project?",
    answer:
      "Open Projects and use the create button. A new canvas opens so you can add images, links, text, notes, and shapes.",
  },
  {
    question: "What is included on the Free plan?",
    answer:
      "Free includes 3 projects, 2 GB of storage, the Qwen model, and 40 AI credits each month.",
  },
  {
    question: "How do AI credits work?",
    answer:
      "Monthly credits reset each billing period. Unused monthly credits do not roll over. Pro and Studio can buy extra credit packs.",
  },
  {
    question: "How do I upgrade or change plans?",
    answer:
      "Open Billing & Usage in your profile, or visit the Pricing page. Checkout is handled through Polar.",
  },
  {
    question: "How do I cancel a paid plan?",
    answer:
      "Open Billing & Usage and choose Manage billing. Your paid plan stays active until the end of the current period.",
  },
  {
    question: "Can I share a project?",
    answer:
      "Project sharing is included on Pro and Studio. Open a project and use the share controls to invite people.",
  },
  {
    question: "What can I import onto the canvas?",
    answer:
      "You can add images, videos, links, and files. Pro and Studio also include imports from Pinterest, Instagram, and Behance.",
  },
  {
    question: "How do I crop or grade an image?",
    answer:
      "Select an image on the canvas, then use the styles panel. Cropping is available on every plan. Colour grading is included on Pro and Studio.",
  },
  {
    question: "What happens when I run out of credits?",
    answer:
      "AI actions stop until credits reset or you upgrade. Pro and Studio can top up credits from Billing & Usage.",
  },
  {
    question: "Where do unused credits go?",
    answer:
      "Monthly credits reset at the end of each billing period. Top-up credits stay on the account until they are used.",
  },
  {
    question: "How do I sign out?",
    answer:
      "Use Sign Out in this profile window, or the sign-out button in the projects sidebar.",
  },
  {
    question: "Can I delete my account?",
    answer:
      "Account deletion is not available from this window yet. Contact support if you need the account removed.",
  },
];

export default function HelpCenterTab({ user }: { user: User }) {
  const [openQuestion, setOpenQuestion] = useState<number | null>(null);

  return (
    <ProfileTabLayout user={user}>
      <div className="grid grid-cols-1 gap-1 md:grid-cols-2 lg:grid-cols-3">
        {questions.map(({ question, answer }, index) => {
          const isOpen = openQuestion === index;
          const answerId = `help-answer-${index}`;

          return (
            <div
              key={question}
              className="rounded border border-dashed border-black/20"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={answerId}
                onClick={() => setOpenQuestion(isOpen ? null : index)}
                className="flex w-full items-center justify-between gap-4 p-2 text-left text-sm font-semibold"
              >
                <span>{question}</span>
              </button>
              <div
                id={answerId}
                className="border-gray-300 p-3 text-xs font-semibold leading-relaxed mute"
              >
                {answer}
              </div>
            </div>
          );
        })}
        <Link
          href="/pricing"
          className="rounded border border-dashed border-black p-3 hover:border-black/50"
        >
          <h2 className="text-sm font-semibold">Still need more clarification?</h2>
          <p className="mt-1 text-xs font-semibold leading-relaxed mute">
            Compare Free, Pro, and Studio on the pricing page.
          </p>
        </Link>
        <Link
          href="/projects"
          className="rounded border border-dashed border-black p-3 hover:border-black/50"
        >
          <h2 className="text-sm font-semibold">Having an issue?</h2>
          <p className="mt-1 text-xs font-semibold leading-relaxed mute">
            Return to your projects and try the action again.
          </p>
        </Link>
      </div>
    </ProfileTabLayout>
  );
}
