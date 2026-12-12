import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationMessage } from "./types";

type ConversationPanelProps = {
  messages: ConversationMessage[];
};

export default function ConversationPanel({ messages }: ConversationPanelProps) {
  const [hasConversationContentAbove, setHasConversationContentAbove] =
    useState(false);
  const [hasConversationOverflow, setHasConversationOverflow] = useState(false);
  const conversationRef = useRef<HTMLDivElement>(null);
  const conversationContentRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const updateConversationFades = useCallback(
    (conversation: HTMLDivElement) => {
      setHasConversationContentAbove(conversation.scrollTop > 1);
      setHasConversationOverflow(
        conversation.scrollTop + conversation.clientHeight <
          conversation.scrollHeight - 1,
      );
    },
    [],
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages]);

  useEffect(() => {
    const conversation = conversationRef.current;
    const content = conversationContentRef.current;
    if (!conversation || !content) return;

    const resizeObserver = new ResizeObserver(() =>
      updateConversationFades(conversation),
    );
    resizeObserver.observe(content);

    return () => resizeObserver.disconnect();
  }, [messages.length, updateConversationFades]);

  return (
    <div className="relative flex min-h-0 flex-1">
      <div
        ref={conversationRef}
        role="log"
        aria-label="Conversation"
        className="min-h-0 w-full overflow-y-auto px-2 py-3"
        onScroll={(event) => updateConversationFades(event.currentTarget)}
      >
        <div
          ref={conversationContentRef}
          className="flex min-h-full flex-col gap-3"
        >
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex w-full ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`rounded-xl ${
                  message.role === "user"
                    ? "max-w-[85%] px-2 py-1 font-semibold bg-[#4b4b4b] text-white"
                    : "w-full font-semibold"
                }`}
              >
                <p className="whitespace-pre-wrap font-semibold font-medium leading-tight break-words text-xs">
                  {message.content}
                </p>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>
      {hasConversationContentAbove && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-8 bg-gradient-to-b from-[#333] via-[#333]/70 to-transparent"
        />
      )}
      {hasConversationOverflow && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-8 bg-gradient-to-t from-[#333] via-[#333]/70 to-transparent"
        />
      )}
    </div>
  );
}
