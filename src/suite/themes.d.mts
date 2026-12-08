export declare const LEGACY_THEME_ALIASES: Readonly<{
    ambience: "space";
    aurora: "space";
    sky: "space";
    dark: "space";
    water: "ocean";
    light: "simple";
}>;
export declare const THEME_PALETTE_SIZE = 10;
export declare function contrastRatio(hexA: any, hexB: any): number;
export declare function pickReadableInk(bgHex: any, darkInk?: string, lightInk?: string): string;
export declare function parseThemeTone(value: any): number | null;
export declare const SUITE_THEMES: ({
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    ico: string;
    mode: string;
    surface: string;
    swatch: string;
    font: string;
    headingFont: string;
    palette: {
        hex: string;
        label: string;
    }[];
    vars: {
        bg: string;
        bgImage: string;
        atmo: string;
        bar: string;
        surface: string;
        surface2: string;
        surfaceTicket: string;
        stageSurface: string;
        surfaceStrong: string;
        glass: string;
        secBase: string;
        specular: string;
        hoverGhost: string;
        line: string;
        lineStrong: string;
        dot: string;
        ink: string;
        muted: string;
        noteInk: string;
        accent: string;
        accent2: string;
        accentSoft: string;
        cta: string;
        ctaHover: string;
        ctaInk: string;
        vote: string;
        voteBg: string;
        voteInk: string;
        danger: string;
        dangerSoft: string;
        ok?: undefined;
        okSoft?: undefined;
        warn?: undefined;
        warnSoft?: undefined;
        info?: undefined;
        infoSoft?: undefined;
        modalSurface?: undefined;
        backdrop?: undefined;
    };
} | {
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    ico: string;
    mode: string;
    surface: string;
    swatch: string;
    font: string;
    headingFont: string;
    palette: {
        hex: string;
        label: string;
    }[];
    vars: {
        bg: string;
        bgImage: string;
        atmo: string;
        bar: string;
        surface: string;
        surface2: string;
        surfaceTicket: string;
        stageSurface: string;
        surfaceStrong: string;
        glass: string;
        secBase: string;
        specular: string;
        hoverGhost: string;
        line: string;
        lineStrong: string;
        dot: string;
        ink: string;
        muted: string;
        noteInk: string;
        accent: string;
        accent2: string;
        accentSoft: string;
        cta: string;
        ctaHover: string;
        ctaInk: string;
        vote: string;
        voteBg: string;
        voteInk: string;
        ok: string;
        okSoft: string;
        warn: string;
        warnSoft: string;
        info: string;
        infoSoft: string;
        danger: string;
        dangerSoft: string;
        modalSurface: string;
        backdrop: string;
    };
})[];
export declare function resolveColorTone(color: any): any;
export declare function normalizeStudioThemeId(rawId: any): any;
export declare function listStudioThemes(): ({
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    ico: string;
    mode: string;
    surface: string;
    swatch: string;
    font: string;
    headingFont: string;
    palette: {
        hex: string;
        label: string;
    }[];
    vars: {
        bg: string;
        bgImage: string;
        atmo: string;
        bar: string;
        surface: string;
        surface2: string;
        surfaceTicket: string;
        stageSurface: string;
        surfaceStrong: string;
        glass: string;
        secBase: string;
        specular: string;
        hoverGhost: string;
        line: string;
        lineStrong: string;
        dot: string;
        ink: string;
        muted: string;
        noteInk: string;
        accent: string;
        accent2: string;
        accentSoft: string;
        cta: string;
        ctaHover: string;
        ctaInk: string;
        vote: string;
        voteBg: string;
        voteInk: string;
        danger: string;
        dangerSoft: string;
        ok?: undefined;
        okSoft?: undefined;
        warn?: undefined;
        warnSoft?: undefined;
        info?: undefined;
        infoSoft?: undefined;
        modalSurface?: undefined;
        backdrop?: undefined;
    };
} | {
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    ico: string;
    mode: string;
    surface: string;
    swatch: string;
    font: string;
    headingFont: string;
    palette: {
        hex: string;
        label: string;
    }[];
    vars: {
        bg: string;
        bgImage: string;
        atmo: string;
        bar: string;
        surface: string;
        surface2: string;
        surfaceTicket: string;
        stageSurface: string;
        surfaceStrong: string;
        glass: string;
        secBase: string;
        specular: string;
        hoverGhost: string;
        line: string;
        lineStrong: string;
        dot: string;
        ink: string;
        muted: string;
        noteInk: string;
        accent: string;
        accent2: string;
        accentSoft: string;
        cta: string;
        ctaHover: string;
        ctaInk: string;
        vote: string;
        voteBg: string;
        voteInk: string;
        ok: string;
        okSoft: string;
        warn: string;
        warnSoft: string;
        info: string;
        infoSoft: string;
        danger: string;
        dangerSoft: string;
        modalSurface: string;
        backdrop: string;
    };
})[];
export declare function getStudioTheme(themeId: any): {
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    ico: string;
    mode: string;
    surface: string;
    swatch: string;
    font: string;
    headingFont: string;
    palette: {
        hex: string;
        label: string;
    }[];
    vars: {
        bg: string;
        bgImage: string;
        atmo: string;
        bar: string;
        surface: string;
        surface2: string;
        surfaceTicket: string;
        stageSurface: string;
        surfaceStrong: string;
        glass: string;
        secBase: string;
        specular: string;
        hoverGhost: string;
        line: string;
        lineStrong: string;
        dot: string;
        ink: string;
        muted: string;
        noteInk: string;
        accent: string;
        accent2: string;
        accentSoft: string;
        cta: string;
        ctaHover: string;
        ctaInk: string;
        vote: string;
        voteBg: string;
        voteInk: string;
        danger: string;
        dangerSoft: string;
        ok?: undefined;
        okSoft?: undefined;
        warn?: undefined;
        warnSoft?: undefined;
        info?: undefined;
        infoSoft?: undefined;
        modalSurface?: undefined;
        backdrop?: undefined;
    };
} | {
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    ico: string;
    mode: string;
    surface: string;
    swatch: string;
    font: string;
    headingFont: string;
    palette: {
        hex: string;
        label: string;
    }[];
    vars: {
        bg: string;
        bgImage: string;
        atmo: string;
        bar: string;
        surface: string;
        surface2: string;
        surfaceTicket: string;
        stageSurface: string;
        surfaceStrong: string;
        glass: string;
        secBase: string;
        specular: string;
        hoverGhost: string;
        line: string;
        lineStrong: string;
        dot: string;
        ink: string;
        muted: string;
        noteInk: string;
        accent: string;
        accent2: string;
        accentSoft: string;
        cta: string;
        ctaHover: string;
        ctaInk: string;
        vote: string;
        voteBg: string;
        voteInk: string;
        ok: string;
        okSoft: string;
        warn: string;
        warnSoft: string;
        info: string;
        infoSoft: string;
        danger: string;
        dangerSoft: string;
        modalSurface: string;
        backdrop: string;
    };
};
export declare function getThemePalette(themeId: any): {
    hex: string;
    label: string;
}[] | {
    hex: string;
    label: string;
}[];
export declare function getThemePaletteHexes(themeId: any): string[];
/**
 * Registrera ett nytt eller uppdaterat tema i körning (för framtida teman & konfiguration).
 */
export declare function registerStudioTheme(def: any): any;
export declare function unregisterStudioTheme(themeId: any): boolean;
/**
 * Applicera ett Studio-tema på ett DOM-/Shadow-element utan omladdning (0 ms).
 * Sätter data-theme, data-theme-mode samt alla CSS-variabler för typsnitt, färg, bakgrund och palett.
 */
export declare function applyStudioTheme(targetEl: any, themeId: any): {
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    ico: string;
    mode: string;
    surface: string;
    swatch: string;
    font: string;
    headingFont: string;
    palette: {
        hex: string;
        label: string;
    }[];
    vars: {
        bg: string;
        bgImage: string;
        atmo: string;
        bar: string;
        surface: string;
        surface2: string;
        surfaceTicket: string;
        stageSurface: string;
        surfaceStrong: string;
        glass: string;
        secBase: string;
        specular: string;
        hoverGhost: string;
        line: string;
        lineStrong: string;
        dot: string;
        ink: string;
        muted: string;
        noteInk: string;
        accent: string;
        accent2: string;
        accentSoft: string;
        cta: string;
        ctaHover: string;
        ctaInk: string;
        vote: string;
        voteBg: string;
        voteInk: string;
        danger: string;
        dangerSoft: string;
        ok?: undefined;
        okSoft?: undefined;
        warn?: undefined;
        warnSoft?: undefined;
        info?: undefined;
        infoSoft?: undefined;
        modalSurface?: undefined;
        backdrop?: undefined;
    };
} | {
    id: string;
    label: string;
    shortLabel: string;
    description: string;
    ico: string;
    mode: string;
    surface: string;
    swatch: string;
    font: string;
    headingFont: string;
    palette: {
        hex: string;
        label: string;
    }[];
    vars: {
        bg: string;
        bgImage: string;
        atmo: string;
        bar: string;
        surface: string;
        surface2: string;
        surfaceTicket: string;
        stageSurface: string;
        surfaceStrong: string;
        glass: string;
        secBase: string;
        specular: string;
        hoverGhost: string;
        line: string;
        lineStrong: string;
        dot: string;
        ink: string;
        muted: string;
        noteInk: string;
        accent: string;
        accent2: string;
        accentSoft: string;
        cta: string;
        ctaHover: string;
        ctaInk: string;
        vote: string;
        voteBg: string;
        voteInk: string;
        ok: string;
        okSoft: string;
        warn: string;
        warnSoft: string;
        info: string;
        infoSoft: string;
        danger: string;
        dangerSoft: string;
        modalSurface: string;
        backdrop: string;
    };
};
/**
 * Löser upp aktivt tema-id och `'light' | 'dark'` från närmaste element, ShadowRoot-host eller dokumentrot.
 * @param {Node | Element | ShadowRoot | null | undefined} sourceEl
 * @returns {{ mode: 'light' | 'dark', themeId: string | null }}
 */
export declare function resolveElementThemeInfo(sourceEl: Node | Element | ShadowRoot | null | undefined): {
    mode: 'light' | 'dark';
    themeId: string | null;
};
/**
 * Löser upp `'light' | 'dark'` från närmaste element, ShadowRoot-host eller dokumentrot.
 * @param {Node | Element | ShadowRoot | null | undefined} sourceEl
 * @returns {'light' | 'dark'}
 */
export declare function resolveElementThemeMode(sourceEl: Node | Element | ShadowRoot | null | undefined): 'light' | 'dark';
/**
 * Synkar `data-theme-mode` och temavariabler till en fristående modal/meny.
 * @param {HTMLElement | null | undefined} overlayEl
 * @param {Node | Element | ShadowRoot | null | undefined} [sourceEl]
 * @param {'light' | 'dark' | null} [explicitMode]
 */
export declare function syncOverlayThemeMode(overlayEl: HTMLElement | null | undefined, sourceEl?: Node | Element | ShadowRoot | null | undefined, explicitMode?: 'light' | 'dark' | null): "dark" | "light";
export declare function renderThemePickerOptions(activeThemeId: any, { attrName, buttonClass }?: {
    attrName?: string | undefined;
    buttonClass?: string | undefined;
}): string;
