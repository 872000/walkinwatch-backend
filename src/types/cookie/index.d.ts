declare module 'cookie' {
  export interface CookieParseOptions {
    decode?(value: string): string;
  }

  export function parse(str: string, options?: CookieParseOptions): Record<string, string>;
}
