/**
 * @param {HTMLElement} root
 * @param {string} text
 * @param {{ tone?: string, ms?: number, actionLabel?: string, actionHref?: string, onAction?: (() => void) | null, key?: string }} [opts]
 */
export declare function toast(root: HTMLElement, text: string, { tone, ms, actionLabel, actionHref, onAction, key }?: {
    tone?: string;
    ms?: number;
    actionLabel?: string;
    actionHref?: string;
    onAction?: (() => void) | null;
    key?: string;
}): any;
/**
 * Emojis som sprutar ut från en punkt (skärmkoordinater i root).
 * @param {HTMLElement} root
 * @param {number} x
 * @param {number} y
 * @param {string | string[]} [emoji]
 * @param {number} [count]
 */
export declare function burst(root: HTMLElement, x: number, y: number, emoji?: string | string[], count?: number): void;
export declare function confetti(root: any, count?: number): void;
/** Stor nedräkning mitt på skärmen: 3, 2, 1 och sedan valfri text. */
export declare function countdown(root: any, finalText?: string): Promise<void | undefined>;
