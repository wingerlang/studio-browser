/** @param {Date | number | string} [dateInput] */
export declare function toIsoDateStockholm(dateInput?: Date | number | string): string;
export declare function getDeckContext(stateOrRaw: any, fallbackOfficeName?: string): {
    organizationName: string;
    officeName: string;
    meetingDate: any;
    meetingTime: string;
    periodStart: any;
    periodEnd: any;
    seriesId: string | null;
    eventId: string | null;
    frozenAt: any;
    frozenValues: {
        nowIso: any;
        organizationName: string;
        officeName: string;
        meetingDate: any;
        meetingTime: string;
        periodStart: any;
        periodEnd: any;
    } | null;
};
export declare function resolveDeckTokens(text: any, stateOrContext?: null, opts?: {}): string;
export declare function computeAutoToc(state: any, { tocSlideId, fallbackOfficeName, nowDate }?: {
    fallbackOfficeName?: string | undefined;
    nowDate?: undefined;
    tocSlideId?: null | undefined;
}): {
    items: {
        slideId: any;
        index: number;
        number: number;
        title: string;
        sectionGroup: string;
        ownerName: string;
        estimatedMinutes: any;
        slideCount: number;
        isCurrent: boolean;
        isDone: boolean;
    }[];
    totalMinutes: number;
};
export declare function sanitizeZoneConfig(raw: any, defaults?: {}): {
    align: any;
    orientation: any;
    rotation: number;
    offsetX: number;
    offsetY: number;
};
export declare function sanitizeSlideNumber(raw: any): {
    mode: any;
    position: any;
    orientation: any;
    rotation: number;
    offsetX: number;
    offsetY: number;
};
export declare function sanitizeMasterStamp(raw: any): {
    text: string;
    style: any;
    position: any;
    offsetX: number;
    offsetY: number;
    rotation: number;
};
export declare function getDeckMaster(state: any): {
    header: string;
    headerRight: string;
    footer: string;
    footerCenter: string;
    footerRight: string;
    leftZone: string;
    rightZone: string;
    showDeckTitleInFooter: boolean;
    stamp: {
        text: string;
        style: any;
        position: any;
        offsetX: number;
        offsetY: number;
        rotation: number;
    };
    slideNumber: {
        mode: any;
        position: any;
        orientation: any;
        rotation: number;
        offsetX: number;
        offsetY: number;
    };
    zones: {
        header: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        headerRight: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        footer: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        footerCenter: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        footerRight: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        leftZone: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        rightZone: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        content: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
    };
    font: any;
    stageSize: {
        w: number;
        h: number;
    };
};
export declare function getSlideAutoStatus(slide: any, state?: null): {
    isAuto: boolean;
    frozen: boolean;
    kind: string;
    label: string;
    title: string;
} | null;
