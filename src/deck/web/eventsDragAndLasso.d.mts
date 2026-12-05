export declare function wireDeckDragAndLassoEvents(el: any, slide: any): {
    startGroupBlockInteraction: null;
} | {
    startGroupBlockInteraction: (token: any, blockEl: any, downEvent: any, { fromGrip }?: {
        fromGrip?: boolean | undefined;
    }) => void;
};
