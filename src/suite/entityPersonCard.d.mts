import { filterVisibleOfficeHistory, resolveVisiblePersonCircles } from './entityPersonCardFilters.mjs';
import { PERSON_CARD_CSS, computeClampedCardPosition, createPersonAvatarElement, createPersonChipElement, ensurePersonCardStyles, formatSwedishAgeOrBirthday, formatSwedishTenure, personInitials, renderPersonBadgeHtml, renderPersonChipHtml, resolvePersonRingColor, sanitizeAvatarUrl } from './entityPersonCardRenderer.mjs';
export { PERSON_CARD_CSS, computeClampedCardPosition, createPersonAvatarElement, createPersonChipElement, ensurePersonCardStyles, filterVisibleOfficeHistory, formatSwedishAgeOrBirthday, formatSwedishTenure, personInitials, renderPersonBadgeHtml, renderPersonChipHtml, resolvePersonRingColor, resolveVisiblePersonCircles, sanitizeAvatarUrl };
/**
 * Kopplar ett svävande Zero-Leak Person-kort (hover + fokus + LIFO Escape + tangentbordsnavigering + viewport-clamping) till `rootEl`.
 * @param {HTMLElement | ShadowRoot} rootEl
 * @param {{
 *  getContext?: (() => Record<string, unknown>) | null,
 *  themeMode?: 'dark' | 'light',
 *  delayMs?: number,
 *  leaveGraceMs?: number,
 *  onOpenProfile?: ((person: Record<string, unknown>) => void) | null,
 *  onMessagePerson?: ((person: Record<string, unknown>) => void) | null,
 *  onMentionPerson?: ((person: Record<string, unknown>) => void) | null,
 *  onSelectOffice?: ((officeEntityKey: string, person?: Record<string, unknown>) => void) | null,
 *  onOpenOffice?: ((officeEntityKey: string, person?: Record<string, unknown>) => void) | null
 * }} [opts]
 */
export declare function attachEntityPersonHoverCard(rootEl: HTMLElement | ShadowRoot, opts?: {
    getContext?: (() => Record<string, unknown>) | null;
    themeMode?: 'dark' | 'light';
    delayMs?: number;
    leaveGraceMs?: number;
    onOpenProfile?: ((person: Record<string, unknown>) => void) | null;
    onMessagePerson?: ((person: Record<string, unknown>) => void) | null;
    onMentionPerson?: ((person: Record<string, unknown>) => void) | null;
    onSelectOffice?: ((officeEntityKey: string, person?: Record<string, unknown>) => void) | null;
    onOpenOffice?: ((officeEntityKey: string, person?: Record<string, unknown>) => void) | null;
}): {
    hide: () => void;
    setThemeMode(mode: any): void;
    destroy(): void;
};
