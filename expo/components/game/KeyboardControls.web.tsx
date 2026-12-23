import { useEffect, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  onLeft: () => void;
  onRight: () => void;
  onJump: () => void;
  onSlide: () => void;
  onPause: () => void;
};

export function KeyboardControls({ children, onLeft, onRight, onJump, onSlide, onPause }: Props) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      const key = event.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "escape"].includes(key)) event.preventDefault();
      if (key === "arrowleft" || key === "a") onLeft();
      else if (key === "arrowright" || key === "d") onRight();
      else if (key === "arrowup" || key === "w" || key === " ") onJump();
      else if (key === "arrowdown" || key === "s") onSlide();
      else if (key === "escape" || key === "p") onPause();
    };

    document.addEventListener("keydown", handleKeyDown, { passive: false });
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onJump, onLeft, onPause, onRight, onSlide]);

  return children;
}