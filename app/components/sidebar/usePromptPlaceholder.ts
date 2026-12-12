import { useCallback, useEffect, useState } from "react";
import { promptSuggestions } from "./constants";

export function usePromptPlaceholder(isPromptEmpty: boolean) {
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [placeholderText, setPlaceholderText] = useState("");
  const [isPlaceholderDeleting, setIsPlaceholderDeleting] = useState(false);

  const resetPlaceholder = useCallback(() => {
    setPlaceholderText("");
    setIsPlaceholderDeleting(false);
  }, []);

  useEffect(() => {
    if (!isPromptEmpty) return;

    const suggestion = promptSuggestions[placeholderIndex];
    const typingDelay = 55;
    const deletingDelay = 25;
    const suggestionDuration = 15000;
    const isFullyTyped = placeholderText === suggestion;
    const holdDelay = Math.max(
      500,
      suggestionDuration - suggestion.length * (typingDelay + deletingDelay),
    );
    const delay = isPlaceholderDeleting
      ? deletingDelay
      : isFullyTyped
        ? holdDelay
        : typingDelay;

    const timeout = setTimeout(() => {
      if (isPlaceholderDeleting) {
        if (placeholderText.length === 0) {
          setIsPlaceholderDeleting(false);
          setPlaceholderIndex((index) => (index + 1) % promptSuggestions.length);
        } else {
          setPlaceholderText((text) => text.slice(0, -1));
        }
      } else if (isFullyTyped) {
        setIsPlaceholderDeleting(true);
      } else {
        setPlaceholderText(suggestion.slice(0, placeholderText.length + 1));
      }
    }, delay);

    return () => clearTimeout(timeout);
  }, [isPlaceholderDeleting, isPromptEmpty, placeholderIndex, placeholderText]);

  return { placeholderText, resetPlaceholder };
}
