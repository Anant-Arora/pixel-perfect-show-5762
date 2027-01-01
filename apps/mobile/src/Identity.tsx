import { nativePicker } from "./security";
import React, { useState, useEffect, useRef } from "react";
import { AppState, Linking, ScrollView, Alert, View } from "react-native";
import * as vault from "expo-secure-store";
import * as lock from "expo-local-authentication";
import * as capture from "expo-screen-capture";
import * as files from "expo-file-system/legacy";
import * as sharing from "expo-sharing";
import * as notices from "expo-notifications";
import { adapter } from "./adapter";
import type { Grant, Session } from "./contracts";
import { Btn, Card, Field, Note, Title, Row } from "./ui";
import { useAction } from "./action";
import { useScope } from "./context";
const auth = adapter.auth!;
async function unlock() {
  if (
    !(await lock.isEnrolledAsync()) ||
    !(
      await lock.authenticateAsync({
        promptMessage: "Unlock Cashronicle",
        disableDeviceFallback: true,
        biometricsSecurityLevel: "strong",
      })
    ).success
  )
    throw Error("Strong biometric verification required.");
}
export function Gate({
  children,
}: {
  children: (s: Session, logout: () => void) => React.ReactNode;
}) {
  const [user, set] = useState<Session | null>(null),
    [email, mail] = useState(""),
    [pw, pass] = useState(""),
    [code, otp] = useState(""),
    [mode, change] = useState("Sign in"),
    [covered, cover] = useState(false),
    [locked, seal] = useState(true);
  const { run, status, busy } = useAction(),
    rev = useRef(0);
  function accept(s: Session | null, id: number) {
    if (id === rev.current) {
      set(s);
      pass("");
      otp("");
      seal(false);
    }
  }
  async function resume(link?: string | null) {
    const id = ++rev.current;
    if ((await vault.getItemAsync("lock")) === "on") await unlock();
    if ((await vault.getItemAsync("screens")) !== "allow")
      await capture.preventScreenCaptureAsync();
    if (link) {
      const kind = await auth.link(link);
      if (kind === "recovery") {
        change("Reset password");
        seal(false);
        return;
      }
    }
    accept(await auth.restore(), id);
  }
  function logout() {
    rev.current++;
    set(null);
    pass("");
    otp("");
    mail("");
    change("Sign in");
    seal(false);
    void notices.cancelAllScheduledNotificationsAsync().catch(() => {});
    void auth.logout().catch(() => seal(true));
  }
  const initial = useRef({ run, resume });
  useEffect(() => {
    const { run, resume } = initial.current;
    auth.expired(() => {
      rev.current++;
      set(null);
      seal(true);
    });
    void run(async () => resume(await Linking.getInitialURL()));
    const link = Linking.addEventListener("url", (e) => {
      set(null);
      seal(true);
      void run(() => resume(e.url));
    });
    const states = AppState.addEventListener("change", (state) => {
      cover(state !== "active");
      auth.refresh(state === "active");
      if (state === "background" && !nativePicker.open) {
        rev.current++;
        seal(true);
      }
    });
    return () => {
      link.remove();
      states.remove();
    };
  }, []);
  if (user && !locked)
    return (
      <View style={{ flex: 1, display: covered ? "none" : "flex" }}>{children(user, logout)}</View>
    );
  if (covered) return <View />;
  return (
    <ScrollView
      contentContainerStyle={{ gap: 14, padding: 22 }}
      keyboardShouldPersistTaps="handled"
    >
      <Title>Cashronicle</Title>
      {status}
      {locked ? (
        <>
          <Btn label="Unlock and verify session" active on={() => run(() => resume())} />
          <Btn label="Clear session" on={logout} />
        </>
      ) : (
        <Card>
          <Title>{mode}</Title>
          {mode !== "Reset password" && (
            <Field
              label="Email"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={mail}
            />
          )}
          <Field label="Password" secureTextEntry value={pw} onChangeText={pass} />
          <Btn
            active
            label={mode}
            disabled={busy}
            on={() =>
              run(
                async () => {
                  const id = ++rev.current;
                  if (mode === "Sign in") accept(await auth.login(email, pw), id);
                  else if (mode === "Register") {
                    await auth.register(email, pw);
                    change("Sign in");
                    pass("");
                  } else {
                    await auth.reset(pw);
                    change("Sign in");
                    pass("");
                  }
                },
                mode === "Register" ? "Check your inbox to verify." : "",
              )
            }
          />
          <Btn
            label={mode === "Sign in" ? "Register" : "Sign in"}
            on={() => change(mode === "Sign in" ? "Register" : "Sign in")}
          />
          <Btn
            label="Email recovery link"
            on={() => run(() => auth.recover(email), "Check your inbox on this device.")}
          />
        </Card>
      )}
      <Field
        label="Authenticator code if requested"
        keyboardType="number-pad"
        maxLength={6}
        value={code}
        onChangeText={otp}
      />
      <Btn
        label="Verify MFA"
        disabled={code.length !== 6}
        on={() =>
          run(async () => {
            const id = ++rev.current;
            accept(await auth.factor(code), id);
          })
        }
      />
    </ScrollView>
  );
}
const purposes: Record<string, string> = {
  financial: "Store and process financial records",
  external_ai: "External AI processing",
  behavioural: "Analyse spending patterns",
  journal: "Save private reflections",
  recommendations: "Personalised suggestions",
  memory: "Remember assistant topics",
  research: "Research participation",
  notifications: "Local reminders",
};
export function Permissions({ grant, refresh }: { grant: Grant; refresh: () => void }) {
  const { api } = useScope(),
    { run, status } = useAction();
  return (
    <Card>
      <Title>Processing permissions</Title>
      <Note>
        Policy {grant.policy_version} · Financial processing is required for accounts. Other choices
        are optional. Withdrawing memory removes saved topics.
      </Note>
      {status}
      {Object.entries(purposes).map(([purpose, label]) => {
        const granted = !grant.permissions[purpose];
        return (
          <Btn
            key={purpose}
            label={(granted ? "Allow · " : "Withdraw · ") + label}
            on={() =>
              Alert.alert(granted ? "Allow processing?" : "Withdraw permission?", label, [
                { text: "Cancel" },
                {
                  text: "Confirm",
                  onPress: () =>
                    run(async () => {
                      await api("/privacy/consent", "PUT", {
                        purpose,
                        granted,
                        policy_version: grant.policy_version,
                      });
                      if (!granted) await notices.cancelAllScheduledNotificationsAsync();
                      refresh();
                    }),
                },
              ])
            }
          />
        );
      })}
    </Card>
  );
}
export function Profile({ exit }: { exit: () => void }) {
  const { api, user, grant, refresh } = useScope(),
    [name, set] = useState(user.name),
    [ccy, currency] = useState(user.currency || "INR"),
    [zone, tz] = useState(user.zone || "Asia/Kolkata"),
    [password, pw] = useState(""),
    { run, status } = useAction();
  return (
    <>
      <Card>
        <Field label="Display name" value={name} onChangeText={set} />
        <Field label="Preferred currency" value={ccy} onChangeText={currency} />
        <Field label="Time zone" value={zone} onChangeText={tz} />
        <Btn
          label="Save profile"
          on={() =>
            run(() => auth.profile(name, ccy, zone), "Saved. Defaults apply at next sign-in.")
          }
        />
        {status}
        <Btn
          label="Enable biometric unlock"
          on={() =>
            run(async () => {
              await unlock();
              await vault.setItemAsync("lock", "on");
            }, "Unlock enabled")
          }
        />
        <Btn
          label="Disable biometric unlock"
          on={() =>
            run(async () => {
              await unlock();
              await vault.deleteItemAsync("lock");
            }, "Unlock disabled")
          }
        />
        <Btn
          label="Block screenshots"
          on={() =>
            run(async () => {
              await capture.preventScreenCaptureAsync();
              await vault.deleteItemAsync("screens");
            }, "Screens protected")
          }
        />
        <Btn
          label="Allow screenshots"
          on={() =>
            run(async () => {
              await capture.allowScreenCaptureAsync();
              await vault.setItemAsync("screens", "allow");
            }, "Screenshots allowed")
          }
        />
      </Card>
      <Permissions grant={grant} refresh={refresh} />
      <Card>
        <Title>Your data</Title>
        <Note>Exports contain private records. Only share with a trusted destination.</Note>
        <Btn
          label="Export and share JSON"
          on={() =>
            run(async () => {
              const data = await api("/privacy/export"),
                uri = files.cacheDirectory + "cashronicle.json";
              try {
                await files.writeAsStringAsync(uri, JSON.stringify(data));
                await sharing.shareAsync(uri);
              } finally {
                await files.deleteAsync(uri, { idempotent: true });
              }
            })
          }
        />
        <Field
          label="Password to delete account"
          secureTextEntry
          value={password}
          onChangeText={pw}
        />
        <Btn
          label="Delete account"
          disabled={!password}
          on={() =>
            Alert.alert("Delete all account data permanently?", "This cannot be undone.", [
              { text: "Cancel" },
              {
                text: "Delete permanently",
                style: "destructive",
                onPress: () =>
                  run(async () => {
                    await api("/privacy/account", "DELETE", { password });
                    exit();
                  }),
              },
            ])
          }
        />
      </Card>
    </>
  );
}
