import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  Text,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  AccessibilityInfo,
  Animated,
  type TextInputProps,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";
import * as Haptics from "expo-haptics";
import { usePalette, useScope, Palette, dark } from "./context";
type Kids = { children: ReactNode };
export function T({
  children,
  size = 15,
  bold = false,
  muted = false,
  color,
}: { size?: number; bold?: boolean; muted?: boolean; color?: string } & Kids) {
  const c = usePalette();
  return (
    <Text
      selectable={false}
      accessibilityRole={size >= 22 ? "header" : undefined}
      style={{
        color: color || (muted ? c.muted : c.ink),
        fontSize: size,
        lineHeight: Math.round(size * 1.35),
        fontWeight: bold ? "700" : "400",
        letterSpacing: size > 20 ? -0.7 : 0,
        fontVariant: ["tabular-nums"],
      }}
    >
      {children}
    </Text>
  );
}
export function Title({ children }: Kids) {
  return (
    <T size={22} bold>
      {children}
    </T>
  );
}
export function Note({ children }: Kids) {
  return (
    <T muted size={14}>
      {children}
    </T>
  );
}
export function Card({ children, hero = false }: Kids & { hero?: boolean }) {
  const c = usePalette();
  return (
    <View
      style={{
        gap: 12,
        padding: 18,
        borderRadius: 24,
        backgroundColor: hero ? "#073937" : c.card,
        borderWidth: 1,
        borderColor: hero ? "#195350" : c.line,
      }}
    >
      <Palette.Provider value={hero ? { ...dark, card: "#164b45" } : c}>
        {children}
      </Palette.Provider>
    </View>
  );
}
export function Row({ children }: Kids) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      {children}
    </View>
  );
}
export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Row>
      <View style={{ flexGrow: 1 }}>
        <Note>{label}</Note>
      </View>
      <T bold>{value}</T>
    </Row>
  );
}
export function Field({ label, ...props }: { label: string } & TextInputProps) {
  const c = usePalette();
  return (
    <View style={{ gap: 5 }}>
      <Note>{label}</Note>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={{
          fontSize: 16,
          padding: 12,
          minHeight: 50,
          borderWidth: 1,
          borderRadius: 14,
          borderColor: c.muted,
          color: c.ink,
        }}
      />
    </View>
  );
}
type Icon = React.ComponentProps<typeof Feather>["name"];
export function Btn({
  label,
  on,
  active = false,
  icon,
  disabled = false,
}: {
  label: string;
  on: () => unknown;
  active?: boolean;
  icon?: Icon;
  disabled?: boolean;
}) {
  const c = usePalette(),
    color = active ? c.on : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {});
        on();
      }}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: 7,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 14,
        paddingVertical: 12,
        minHeight: 48,
        borderRadius: 16,
        backgroundColor: active ? c.action : c.bg,
        borderWidth: 1,
        borderColor: active ? c.action : c.line,
        opacity: disabled ? 0.45 : pressed ? 0.65 : 1,
      })}
    >
      {icon && <Feather name={icon} color={color} size={18} />}
      <Text style={{ fontSize: 15, color, fontWeight: "600", flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}
export function Bar({ value, max }: { value: number; max: number }) {
  const c = usePalette();
  return (
    <View accessible={false} style={{ backgroundColor: c.line, height: 8, borderRadius: 5 }}>
      <View
        style={{
          width: (Math.min(100, Math.max(0, (value / (max || 1)) * 100)) + "%") as `${number}%`,
          backgroundColor: c.accent,
          height: 8,
          borderRadius: 5,
        }}
      />
    </View>
  );
}
export function Fade({ children }: Kids) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((off) => {
      if (!off && alive) {
        opacity.setValue(0.65);
        Animated.timing(opacity, { toValue: 1, duration: 170, useNativeDriver: true }).start();
      }
    });
    return () => {
      alive = false;
    };
  }, [opacity]);
  return <Animated.View style={{ gap: 14, opacity }}>{children}</Animated.View>;
}
function useAction() {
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
export function Load<V>({
  path,
  body,
  validate,
  children,
}: {
  path: string;
  body?: object;
  validate?: (v: V) => void;
  children: (v: V) => ReactNode;
}) {
  const { api } = useScope(),
    [data, set] = useState<{ id: string; v: V } | null>(null),
    [err, error] = useState(""),
    [retry, again] = useState(0);
  const raw = JSON.stringify(body),
    id = path + raw + retry,
    c = usePalette(),
    test = useRef(validate);
  test.current = validate;
  useEffect(() => {
    const ctrl = new AbortController();
    error("");
    api<V>(path, raw ? "POST" : "GET", raw ? JSON.parse(raw) : undefined, ctrl.signal)
      .then((v) => {
        test.current?.(v);
        if (!ctrl.signal.aborted) set({ id, v });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) error(e.message);
      });
    return () => ctrl.abort();
  }, [api, id, path, raw]);
  if (err)
    return (
      <Card>
        <View accessibilityRole="alert">
          <T>{err}</T>
        </View>
        <Btn label="Retry" on={() => again(retry + 1)} />
      </Card>
    );
  return data?.id === id ? (
    <>{children(data.v)}</>
  ) : (
    <View
      accessible
      accessibilityLabel="Loading"
      style={{ height: 118, borderRadius: 20, backgroundColor: c.line, justifyContent: "center" }}
    >
      <ActivityIndicator />
    </View>
  );
}
