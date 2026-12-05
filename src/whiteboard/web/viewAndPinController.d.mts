export declare function setBoardLocalScreenAnonymous(el: any, enabled: any): void;
export declare function getBoardParticipantsList(el: any): any;
export declare function setBoardTheme(el: any, pref: any): void;
export declare function applyBoardTheme(el: any, { force }?: {
    force?: boolean | undefined;
}): void;
export declare function loadLocalBoardDevicePins(el: any): void;
export declare function saveLocalBoardScreenPins(el: any): void;
export declare function saveLocalBoardQr(el: any): void;
export declare function toggleBoardScreenPin(el: any, id: any): void;
export declare function toggleBoardQrCard(el: any, show: any): void;
export declare function stepBoardSmoothZoom(el: any, ts: any): void;
export declare function applyBoardView(el: any, animate?: boolean): void;
export declare function centerBoardOn(el: any, { x, y, z }: {
    x: any;
    y: any;
    z: any;
}, animate?: boolean): void;
export declare function zoomBoardAt(el: any, factor: any, sx?: number, sy?: number, { raf }?: {
    raf?: boolean | undefined;
}): void;
export declare function fitBoardView(el: any, animate?: boolean): any;
export declare function checkBoardHighFive(el: any, sx: any, sy: any): void;
export declare function followBoardPeer(el: any, cid: any): void;
