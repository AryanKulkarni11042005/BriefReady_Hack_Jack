import { useLayoutEffect, useRef, useState } from "react";
import { getDirection, type Direction, type TabId } from "./Tabs";

const GAP = 16;

// Keeps the page where it is when the tab changes. If the tabs are out of
// view, the new tab is shown from its start.
export function useTab() {
  const panel = useRef<HTMLDivElement>(null);
  const scroll = useRef<number | null>(null);
  const [{ tab, direction }, setState] = useState<{
    tab: TabId;
    direction: Direction;
  }>({ tab: "review", direction: 0 });

  useLayoutEffect(() => {
    const tabs = document.getElementById(`tab-${tab}`);
    if (scroll.current === null || !panel.current || !tabs) return;
    const topOf = (element: HTMLElement) =>
      element.getBoundingClientRect().top + window.scrollY;
    const isOutOfView = scroll.current > topOf(tabs);
    const target = isOutOfView ? topOf(tabs) - GAP : scroll.current;
    scroll.current = null;

    // A shorter tab must not make the browser scroll up.
    const height = target + window.innerHeight - topOf(panel.current);
    panel.current.style.minHeight = `${Math.max(0, height)}px`;
    window.scrollTo(0, target);
  }, [tab]);

  function changeTab(next: TabId) {
    if (next === tab) return;
    scroll.current = window.scrollY;
    setState({ tab: next, direction: getDirection(tab, next) });
  }

  return { tab, direction, panel, changeTab };
}
