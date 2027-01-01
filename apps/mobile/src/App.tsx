import { Assistant } from "./Assistant";
import { Habits } from "./Habits";
import { Insights } from "./Planning";
import { Gate, Permissions, Profile } from "./Identity";
import { AccountForm, Period, Entry, Imports, Detail } from "./Posting";
import { usePalette, useScope, Palette, Scope, light, dark } from "./context";
import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  BackHandler,
  View,
  ScrollView,
  Pressable,
  RefreshControl,
  KeyboardAvoidingView,
  StatusBar,
  useColorScheme,
  Text,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Feather from "@expo/vector-icons/Feather";
import { adapter } from "./adapter";
import { Activity, Dashboard } from "./Ledger";
import { Fade, Btn, Card, Note, T, Title, Row, Stat, Bar, Load } from "./ui";
import {
  Cache,
  day,
  money,
  navigate,
  back,
  tabs,
  today,
  type Page,
  forecast,
  verify,
  query,
} from "./core";
import type { Session, Account, Grant, Range, Planning, Forecast, Twin } from "./contracts";
export default function App() {
  const system = useColorScheme(),
    [night, toggle] = useState(system === "dark"),
    c = night ? dark : light;
  const [user, sign] = useState<Session | null>(null);
  return (
    <SafeAreaProvider>
      <Palette.Provider value={c}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
          <StatusBar barStyle={night ? "light-content" : "dark-content"} />
          <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
            {!adapter.demo ? (
              <Gate>
                {(s, logout) => (
                  <Workspace user={s} key={s.id} theme={() => toggle(!night)} exit={logout} />
                )}
              </Gate>
            ) : !user ? (
              <ScrollView
                contentContainerStyle={{
                  padding: 24,
                  gap: 20,
                  flexGrow: 1,
                  justifyContent: "center",
                }}
              >
                <Card hero>
                  <Row>
                    <Feather name="layers" color="#c4ffae" size={30} />
                    <T bold size={23}>
                      Cashronicle
                    </T>
                  </Row>
                  <View
                    style={{ height: 76, gap: 7, flexDirection: "row", alignItems: "flex-end" }}
                  >
                    {[18, 29, 25, 50, 41, 67, 55, 74].map((height, i) => (
                      <View
                        key={i}
                        style={{
                          height,
                          flex: 1,
                          backgroundColor: i === 7 ? "#c4ffae" : "#398777",
                          borderRadius: 9,
                        }}
                      />
                    ))}
                  </View>
                  <T size={30} bold>
                    See where your money goes.
                  </T>
                </Card>
                <Note>
                  Offline demo · synthetic data only. Explore a sample month without signing in.
                </Note>
                <Btn
                  label="Explore demo"
                  active
                  icon="arrow-right"
                  on={() => sign({ id: "sample", name: "Guest" })}
                />
              </ScrollView>
            ) : (
              <Workspace
                key={user.id}
                user={user}
                theme={() => toggle(!night)}
                exit={() => sign(null)}
              />
            )}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Palette.Provider>
    </SafeAreaProvider>
  );
}
function Workspace({ user, theme, exit }: { user: Session; theme: () => void; exit: () => void }) {
  const c = usePalette(),
    demo = adapter.demo;
  const [stack, nav] = useState<Page[]>(["Home"]),
    page = stack[stack.length - 1]!,
    [hidden, mask] = useState(false),
    [period, dates] = useState<Range>(),
    [account, pick] = useState(""),
    [filters, drill] = useState<string[]>([]),
    [tick, reload] = useState(0),
    [budget, setBudget] = useState<number>();
  const cache = useMemo(() => new Cache(adapter.api), []),
    api = useMemo(() => cache.run.bind(cache), [cache]);
  const refresh = useCallback(() => {
    cache.clear();
    reload((x) => x + 1);
  }, [cache]);
  useEffect(() => () => cache.clear(), [cache]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      const next = back(stack);
      nav(next);
      return next !== stack;
    });
    return () => sub.remove();
  }, [stack]);
  const go = (next: Page) => {
    drill([]);
    nav(navigate(stack, next));
  };
  const filter = (category = "", merchant = "") => {
    go("Activity");
    drill([category, merchant]);
  };
  const icons = ["home", "list", "activity", "message-circle", "user"] as const;
  return (
    <View
      style={{
        flex: 1,
        paddingHorizontal: 16,
        gap: 10,
        width: "100%",
        maxWidth: 720,
        alignSelf: "center",
      }}
    >
      <Row>
        {stack.length > 1 && <Btn label="Back" on={() => nav(back(stack))} />}
        <View style={{ flex: 1 }}>
          <T bold size={21}>
            {page === "Home" ? "Cashronicle" : page}
          </T>
          {demo ? (
            <Note>DEMO · Synthetic</Note>
          ) : (
            <Pressable accessibilityRole="button" onPress={exit}>
              <Note>Sign out</Note>
            </Pressable>
          )}
        </View>
        <Btn
          label={hidden ? "Show" : "Hide"}
          icon={hidden ? "eye" : "eye-off"}
          on={() => mask(!hidden)}
        />
      </Row>
      <Scope.Provider value={{ api } as React.ContextType<typeof Scope>} key={tick}>
        <Load<Grant> path="/privacy/consent">
          {(grant) =>
            !grant.permissions.financial ? (
              <ScrollView>
                <Permissions grant={grant} refresh={refresh} />
                <Btn label="Sign out" on={exit} />
              </ScrollView>
            ) : (
              <Load<Account[]> path="/v1/accounts">
                {(accounts) => {
                  const a = account ? accounts.find((x) => x.id === account) : accounts[0];
                  if (!a)
                    return (
                      <ScrollView>
                        <AccountForm
                          user={user}
                          refresh={() => {
                            pick("");
                            refresh();
                          }}
                        />
                        <Btn label="Sign out" on={exit} />
                      </ScrollView>
                    );
                  const now = demo ? "2026-12-31" : today(a.zone),
                    p = period || { starts: now.slice(0, 8) + "01", ends: now },
                    base = "/v1/accounts/" + a.id;
                  return (
                    <Scope.Provider
                      key={a.id + p.starts + p.ends}
                      value={{
                        a,
                        api,
                        p,
                        base,
                        grant,
                        user,
                        fmt: (n) => money(n, a, hidden),
                        go,
                        filter,
                        now,
                        hidden,
                        demo,
                        refresh,
                        budget,
                        setBudget,
                      }}
                    >
                      {page === "Activity" ? (
                        <Activity
                          detail={demo ? undefined : (t) => <Detail t={t} />}
                          category={filters[0]}
                          merchant={filters[1]}
                        />
                      ) : (
                        <ScrollView
                          key={page}
                          keyboardShouldPersistTaps="handled"
                          contentContainerStyle={{ paddingBottom: 36 }}
                          refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}
                        >
                          <Fade>
                            {page === "Home" && (
                              <Row>
                                <Btn label={a.label} icon="credit-card" on={() => go("Accounts")} />
                                <Btn
                                  label={p.starts.endsWith("01") ? "Month to date" : "Last 7 days"}
                                  icon="calendar"
                                  on={() =>
                                    dates({
                                      starts: p.starts.endsWith("01")
                                        ? day(now, -6)
                                        : now.slice(0, 8) + "01",
                                      ends: now,
                                    })
                                  }
                                />
                              </Row>
                            )}
                            {!demo && page === "Accounts" && (
                              <>
                                <Period
                                  change={(p) => {
                                    dates(p);
                                    go("Home");
                                  }}
                                />
                                <AccountForm user={user} refresh={refresh} />
                              </>
                            )}
                            {!demo && page === "Entry" ? (
                              <Entry />
                            ) : !demo && page === "Import" ? (
                              <Imports />
                            ) : page === "Accounts" ? (
                              accounts.map((x) => (
                                <Card key={x.id}>
                                  <Title>{x.label}</Title>
                                  <Note>
                                    {x.zone} · {x.currency}
                                  </Note>
                                  <Btn
                                    label="Open account"
                                    on={() => {
                                      cache.clear();
                                      pick(x.id);
                                      dates(undefined);
                                      setBudget(undefined);
                                      go("Home");
                                    }}
                                  />
                                </Card>
                              ))
                            ) : page === "Profile" ? (
                              <Card>
                                <Title>{user.name}</Title>
                                <Btn label="Switch theme" icon="moon" on={theme} />
                                <Btn label="Accounts" on={() => go("Accounts")} />
                                <Btn label={demo ? "Exit demo" : "Sign out"} on={exit} />
                                {!demo && <Profile exit={exit} />}
                              </Card>
                            ) : page === "Intelligence" ? (
                              <>
                                <Card hero>
                                  <Title>Your financial twin</Title>
                                  <Note>Explore a snapshot of your assets and debt.</Note>
                                  <Btn label="See net worth" on={() => go("Twin")} />
                                </Card>
                                <Btn label="Forecast eligibility" on={() => go("Forecast")} />
                                <Btn label="Savings goals" on={() => go("Goals")} />
                                <Btn label="Recurring payments" on={() => go("Recurring")} />
                                {demo ? (
                                  <Note>
                                    Simulations, habit tracking and journal require a connected
                                    build.
                                  </Note>
                                ) : (
                                  (
                                    [
                                      "Scenarios",
                                      "Habits",
                                      "Reflection",
                                      "Journal",
                                      "Reminders",
                                    ] as const
                                  ).map((k) => <Btn key={k} label={k} on={() => go(k)} />)
                                )}
                              </>
                            ) : ["Twin", "Forecast", "Goals", "Scenarios"].includes(page) ? (
                              <Insights page={page} />
                            ) : !demo && page === "Ask" ? (
                              <Assistant />
                            ) : ["Habits", "Reflection", "Journal", "Reminders"].includes(page) ? (
                              <Habits page={page} />
                            ) : (
                              <Dashboard page={page} />
                            )}
                            <Note>
                              {p.starts} — {p.ends} · revision {a.revision}
                            </Note>
                          </Fade>
                        </ScrollView>
                      )}
                    </Scope.Provider>
                  );
                }}
              </Load>
            )
          }
        </Load>
      </Scope.Provider>
      <View
        style={{
          marginTop: "auto",
          flexDirection: "row",
          borderTopWidth: 1,
          borderColor: c.line,
          paddingVertical: 6,
        }}
      >
        {tabs.map((t, i) => {
          const selected = t === stack[0],
            color = selected ? c.accent : c.muted;
          return (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityLabel={t}
              accessibilityState={{ selected }}
              onPress={() => go(t)}
              style={{
                flex: 1,
                alignItems: "center",
                gap: 4,
                paddingVertical: 7,
                minHeight: 52,
                backgroundColor: selected ? c.card : undefined,
                borderRadius: 18,
              }}
            >
              <Feather size={21} color={color} name={icons[i]!} />
              <Text style={{ fontSize: 12, color, fontWeight: "600" }}>
                {i === 2 ? "Explore" : t}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
