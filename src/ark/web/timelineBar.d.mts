/**
 * Skapar och styr den persistenta bottenslidern för stegvis tidsresa genom Ark-redigeringar.
 * @param {{
 *  mountEl?: HTMLElement | null,
 *  onScrub?: (stepIndex: number) => void,
 *  onStep?: (delta: number) => void,
 *  onTogglePlay?: () => void,
 *  onCycleSpeed?: () => void,
 *  onJumpStart?: () => void,
 *  onJumpEnd?: () => void,
 *  onRestoreHere?: () => void,
 *  onExit?: () => void
 * }} opts
 */
export declare function createTimelineBarController({ mountEl, onScrub, onStep, onTogglePlay, onCycleSpeed, onJumpStart, onJumpEnd, onRestoreHere, onExit }?: {
    mountEl?: HTMLElement | null;
    onScrub?: (stepIndex: number) => void;
    onStep?: (delta: number) => void;
    onTogglePlay?: () => void;
    onCycleSpeed?: () => void;
    onJumpStart?: () => void;
    onJumpEnd?: () => void;
    onRestoreHere?: () => void;
    onExit?: () => void;
}): {
    /**
     * @param {{
     *  visible?: boolean,
     *  totalSteps?: number,
     *  stepIndex?: number,
     *  isReplay?: boolean,
     *  isPlaying?: boolean,
     *  speed?: number,
     *  canEdit?: boolean,
     *  entry?: { by?: string, summary?: string, at?: number } | null
     * }} state
     */
    sync(state?: {
        visible?: boolean;
        totalSteps?: number;
        stepIndex?: number;
        isReplay?: boolean;
        isPlaying?: boolean;
        speed?: number;
        canEdit?: boolean;
        entry?: {
            by?: string;
            summary?: string;
            at?: number;
        } | null;
    }): void;
    destroy(): void;
};
