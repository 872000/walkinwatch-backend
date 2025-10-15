import type colorsSafe from 'colors/safe';

type ColorsModule = typeof colorsSafe;

declare module 'colors' {
  const colors: ColorsModule;
  export = colors;
}
