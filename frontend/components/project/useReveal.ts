import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { prefersNoMotion } from "@/lib/motion";
import type { Box } from "@/lib/newProject";
import { playReveal } from "@/lib/reveal";
import type { Project } from "@/lib/types";

// Plays once for a new analysis (when "from" is given), and on replay.
export function useReveal(
  root: RefObject<HTMLElement | null>,
  { original_message: message, items }: Project,
  from?: Box,
) {
  const [isPlaying, setIsPlaying] = useState(
    () => !!from && !prefersNoMotion(),
  );
  const [landedIds, setLandedIds] = useState<string[]>([]);
  const box = useRef(from);
  const running = useRef<{ end: () => void } | null>(null);

  useLayoutEffect(() => {
    if (!isPlaying || !root.current) return;
    const reveal = playReveal({
      root: root.current,
      message,
      items,
      from: box.current,
      onLand: (id) => setLandedIds((ids) => [...ids, id]),
      onEnd: () => {
        box.current = undefined;
        setIsPlaying(false);
        setLandedIds([]);
      },
    });
    running.current = reveal;
    return reveal.stop;
  }, [isPlaying, items, message, root]);

  return {
    isPlaying,
    landedIds: isPlaying ? landedIds : null,
    play: () => setIsPlaying(true),
    skip: () => running.current?.end(),
  };
}
