/**
 * Infogar kritisk host-CSS, en tillfällig opacity-spärr samt <link rel="stylesheet">-element
 * i en ShadowRoot, och tar bort spärren först när alla nya stilmallar laddat.
 * @param {ShadowRoot} root
 * @param {{hrefs?: string[], hostCss?: string, revealEl?: Element | null, timeoutMs?: number}} [options]
 */
export declare function attachToolStyles(root: ShadowRoot, { hrefs, hostCss, revealEl, timeoutMs }?: {
    hrefs?: string[];
    hostCss?: string;
    revealEl?: Element | null;
    timeoutMs?: number;
}): {
    links: HTMLLinkElement[];
    ready: Promise<void>;
};
