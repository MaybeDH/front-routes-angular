import { computed, Signal } from '@angular/core';

/**
 * Safe accessors for Angular resources.
 *
 * A resource's `value()` THROWS `ResourceValueError` while the resource is in
 * an error state — `?? null` does not help, because the throw happens before
 * the coalesce. Reading it unguarded inside an `effect` or a template kills
 * that reactive context, which shows up as a screen stuck on "loading" while
 * the console logs `ResourceValueError`. Always go through `hasValue()`.
 */
interface ReadableResource<T> {
  hasValue: () => boolean;
  value: () => T | undefined;
}

/** The resource's value, or null while it is loading or has failed. */
export function resourceValue<T>(
  resource: ReadableResource<T>,
): Signal<T | null> {
  return computed(() => (resource.hasValue() ? (resource.value() ?? null) : null));
}

/** The resource's list value, or an empty array while loading or failed. */
export function resourceList<T>(resource: ReadableResource<T[]>): Signal<T[]> {
  return computed(() => (resource.hasValue() ? (resource.value() ?? []) : []));
}
