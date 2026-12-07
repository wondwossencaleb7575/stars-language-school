/** Joins class names, skipping falsy values. (No class-merging magic: variants are written to not conflict.) */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
