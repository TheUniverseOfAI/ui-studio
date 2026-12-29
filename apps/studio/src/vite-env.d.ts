/// <reference types="vite/client" />
declare module '*.css?raw' {
  const css: string;
  export default css;
}
declare module '*.d.ts?raw' {
  const text: string;
  export default text;
}
