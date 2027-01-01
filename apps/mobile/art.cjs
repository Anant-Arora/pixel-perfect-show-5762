// Rasterise the launcher mark from concentric arcs and rising account bars.
const { PNG } = require("pngjs"),
  fs = require("node:fs");
fs.mkdirSync("generated", { recursive: true });
for (const type of ["icon", "foreground", "splash"]) {
  const width = 1024,
    img = new PNG({ width, height: width });
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const u = (x - 512) * (type === "foreground" ? 1.26 : 1),
        v = y - 512,
        r = Math.hypot(u, v * (type === "foreground" ? 1.26 : 1)),
        index = 4 * (y * width + x);
      const h = v * (type === "foreground" ? 1.26 : 1);
      const arc = r > 232 && r < 315 && (u < 0 || Math.abs(h) > 155);
      const bars = [-62, 38, 138].some(
        (cx, i) => Math.abs(u - cx) < 35 && h < 93 && h > 18 - i * 72,
      );
      img.data.set(
        arc
          ? [194, 248, 168, 255]
          : bars
            ? [250, 255, 252, 255]
            : [7, 57, 55, type === "icon" ? 255 : 0],
        index,
      );
    }
  fs.writeFileSync("generated/" + type + ".png", PNG.sync.write(img));
}
