const COLORS = ["#E8E21A", "#27B59A", "#F5A524", "#8B95A1"];
export const avatarColor = (i: number) => COLORS[i % COLORS.length] ?? "#27B59A";
