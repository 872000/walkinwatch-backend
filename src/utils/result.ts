/**
 * Result pattern for explicit error handling
 * Inspired by Rust's Result<T, E> and functional programming patterns
 */

export type Result<T, E = Error> = Ok<T> | Err<E>;

export class Ok<T> {
  readonly ok = true;
  readonly err = false;

  constructor(public readonly value: T) {}

  isOk(): this is Ok<T> {
    return true;
  }

  isErr(): this is never {
    return false;
  }

  unwrap(): T {
    return this.value;
  }

  unwrapOr(_defaultValue: T): T {
    return this.value;
  }

  map<U>(fn: (value: T) => U): Result<U> {
    return new Ok(fn(this.value));
  }

  mapErr<F>(_fn: (error: Error) => F): Result<T, F> {
    return new Ok(this.value);
  }

  andThen<U>(fn: (value: T) => Result<U>): Result<U> {
    return fn(this.value);
  }

  orElse<F>(_fn: (error: Error) => Result<T, F>): Result<T, F> {
    return new Ok(this.value);
  }
}

export class Err<E = Error> {
  readonly ok = false;
  readonly err = true;

  constructor(public readonly error: E) {}

  isOk(): this is never {
    return false;
  }

  isErr(): this is Err<E> {
    return true;
  }

  unwrap(): never {
    throw this.error;
  }

  unwrapOr<T>(defaultValue: T): T {
    return defaultValue;
  }

  map<U>(_fn: (value: never) => U): Result<U, E> {
    return new Err(this.error);
  }

  mapErr<F>(fn: (error: E) => F): Result<never, F> {
    return new Err(fn(this.error));
  }

  andThen<U>(_fn: (value: never) => Result<U, E>): Result<U, E> {
    return new Err(this.error);
  }

  orElse<T, F>(fn: (error: E) => Result<T, F>): Result<T, F> {
    return fn(this.error);
  }
}

// Factory functions
export const ok = <T>(value: T): Ok<T> => new Ok(value);
export const err = <E = Error>(error: E): Err<E> => new Err(error);

// Type guards
export const isOk = <T, E>(result: Result<T, E>): result is Ok<T> => result.ok;
export const isErr = <T, E>(result: Result<T, E>): result is Err<E> => result.err;

// Utility functions
export const fromPromise = async <T>(
  promise: Promise<T>,
): Promise<Result<T, Error>> => {
  try {
    const value = await promise;
    return ok(value);
  } catch (error) {
    return err(error instanceof Error ? error : new Error(String(error)));
  }
};

export const fromThrowable = <T>(
  fn: () => T,
): Result<T, Error> => {
  try {
    return ok(fn());
  } catch (error) {
    return err(error instanceof Error ? error : new Error(String(error)));
  }
};

export const collect = <T, E>(
  results: Result<T, E>[],
): Result<T[], E> => {
  const values: T[] = [];

  for (const result of results) {
    if (result.isErr()) {
      return result;
    }
    values.push(result.value);
  }

  return ok(values);
};

export const collectAll = <T, E>(
  results: Result<T, E>[],
): { successes: T[]; failures: E[] } => {
  const successes: T[] = [];
  const failures: E[] = [];

  for (const result of results) {
    if (result.isOk()) {
      successes.push(result.value);
    } else {
      failures.push(result.error);
    }
  }

  return { successes, failures };
};
