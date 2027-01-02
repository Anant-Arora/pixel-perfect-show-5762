import React, { useState } from "react";
import { View, ScrollView, Pressable } from "react-native";
import { usePalette, useScope } from "./context";
import { Card, Title, Note, Stat, T } from "./ui";
type Point = { date: string; amount: number | null; detail?: string };
export function Timeline({ title, points }: { title: string; points: Point[] }) {
  const { fmt, hidden } = useScope(),
    c = usePalette(),
    [index, select] = useState(0);
  if (!points.length || hidden) return null;
  const values = points.map((x) => x.amount).filter((n): n is number => n !== null);
  if (!values.length) return <Note>No recorded values for {title.toLowerCase()}.</Note>;
  const lo = Math.min(...values, 0),
    hi = Math.max(...values, 0),
    span = hi - lo || 1;
  const chosen = points[index] || points[0]!;
  return (
    <Card>
      <Title>{title}</Title>
      <Stat label={chosen.date} value={fmt(chosen.amount)} />
      {!!chosen.detail && <Note>{chosen.detail}</Note>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {points.map(({ date, amount }, i) => {
          const picked = i === index,
            zero = (100 * hi) / span;
          return (
            <Pressable
              key={date}
              accessibilityRole="button"
              accessibilityLabel={date + " · " + fmt(amount)}
              accessibilityState={{ selected: picked }}
              onPress={() => select(i)}
              style={{
                width: 48,
                alignItems: "center",
                paddingVertical: 8,
                borderRadius: 12,
                backgroundColor: picked ? c.bg : c.card,
              }}
            >
              <View style={{ height: 104, width: "100%", alignItems: "center" }}>
                <View
                  style={{
                    position: "absolute",
                    width: "100%",
                    height: 1,
                    top: zero,
                    backgroundColor: c.line,
                  }}
                />
                {amount == null ? (
                  <T>?</T>
                ) : (
                  <View
                    style={{
                      position: "absolute",
                      top: zero - (Math.max(0, amount) * 100) / span,
                      height: Math.max(2, (Math.abs(amount) * 100) / span),
                      width: 17,
                      borderRadius: 6,
                      backgroundColor: picked ? c.accent : c.muted,
                    }}
                  />
                )}
              </View>
              <T size={12} bold={picked}>
                {date.slice(8, 10)}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>
      <Note>
        Select a day for its full date and amount. Missing values are marked with a question mark.
      </Note>
    </Card>
  );
}
