import React, { useState, useRef } from "react";
import { ActivityIndicator, View } from "react-native";
import { T } from "./ui";
export function useAction() {
  const [msg, set] = useState(""),
    [busy, wait] = useState(false),
    lock = useRef(false);
  async function run(fn: () => Promise<unknown>, ok = "") {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    set("");
    try {
      await fn();
      set(ok);
    } catch (e) {
      set(e instanceof Error ? e.message : "Please retry.");
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  return {
    run,
    busy,
    status: (
      <>
        {busy && <ActivityIndicator accessibilityLabel="Working" />}
        {!!msg && (
          <View accessibilityLiveRegion="polite">
            <T bold>{msg}</T>
          </View>
        )}
      </>
    ),
  };
}
