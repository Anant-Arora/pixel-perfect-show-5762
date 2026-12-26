// Never serialize framework exceptions, request bodies or arbitrary causes into SSR logs.
if (import.meta.env.PROD) {
  const report = console.error.bind(console);
  console.error = () => report("Server rendering error");
}
