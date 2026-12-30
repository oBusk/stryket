/** Whether two names count as the same, so that only one participant can have them. */
export function sameName(a: string, b: string): boolean {
    // Phones differ in whether they send Å as one character or as A and a ring.
    return a.normalize().toLowerCase() === b.normalize().toLowerCase();
}

/**
 * The initials of each name: its first two letters, with more only for those that are the same, until they
 * differ. A name that another one continues has no more letters to add, and stays whole.
 */
export function initialsOf(names: string[]): string[] {
    // By character, since some take up two places in a string.
    const spelled = names.map((name) => [...name.normalize()]);
    return spelled.map((letters, index) => {
        const others = spelled.filter((_, other) => other !== index);
        let length = 2;
        const start = (of: string[]) => of.slice(0, length).join("");
        // Ending with a space would look the same as ending before it.
        while (
            length < letters.length &&
            (letters[length - 1].trim() === "" ||
                others.some((other) => sameName(start(other), start(letters))))
        )
            length++;
        return start(letters);
    });
}
