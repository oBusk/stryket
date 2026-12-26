/** Whether two names count as the same, so that only one participant can have them. */
export function sameName(a: string, b: string): boolean {
    // Phones differ in whether they send Å as one character or as A and a ring.
    return a.normalize().toLowerCase() === b.normalize().toLowerCase();
}
