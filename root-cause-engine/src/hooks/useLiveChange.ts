import { useEffect, useRef } from "react";
import { subscribeToChanges } from "../lib/liveEvents";

/** Runs `onChange` right when the backend says something changed (no waiting for the timed refresh). */
export function useLiveChange(onChange: () => void): void {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => subscribeToChanges(() => latest.current()), []);
}
