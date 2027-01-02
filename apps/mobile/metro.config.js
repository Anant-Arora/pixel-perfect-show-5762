const config = require("expo/metro-config").getDefaultConfig(__dirname);
const variant = process.env.APP_VARIANT || "demo";
config.cacheVersion = variant;
config.resolver.resolveRequest = (ctx, name, platform) =>
  ctx.resolveRequest(
    ctx,
    name === "./adapter" && ctx.originModulePath.includes("/mobile/src/")
      ? variant === "demo"
        ? "./demo"
        : "./live"
      : name,
    platform,
  );
module.exports = config;
