export declare function toast(root: any, text: any, { tone, ms, actionLabel, actionHref, onAction }?: {
    actionHref?: string | undefined;
    actionLabel?: string | undefined;
    onAction?: null | undefined;
    tone?: string | undefined;
}): HTMLDivElement;
/** Emojis som sprutar ut från en punkt (skärmkoordinater i root). */
export declare function burst(root: any, x: any, y: any, emoji?: string, count?: number): void;
export declare function confetti(root: any, count?: number): void;
/** Stor nedräkning mitt på skärmen: 3, 2, 1 och sedan valfri text. */
export declare function countdown(root: any, finalText?: string): Promise<any>;
