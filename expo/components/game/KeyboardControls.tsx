import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  onLeft: () => void;
  onRight: () => void;
  onJump: () => void;
  onSlide: () => void;
  onPause: () => void;
};

/** Native play is touch-first; a sibling web file adds keyboard play for the browser Quick view. */
export function KeyboardControls({ children }: Props) {
  return children;
}