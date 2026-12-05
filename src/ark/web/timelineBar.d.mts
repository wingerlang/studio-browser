/**
 * Skapar och styr den persistenta bottenslidern för stegvis tidsresa genom Ark-redigeringar.
 * @param {{
 *  mountEl: HTMLElement | null,
 *  onScrub?: (stepIndex: number) => void,
 *  onStep?: (delta: number) => void,
 *  onTogglePlay?: () => void,
 *  onCycleSpeed?: () => void,
 *  onJumpStart?: () => void,
 *  onJumpEnd?: () => void,
 *  onExit?: () => void
 * }} opts
 */
export declare function createTimelineBarController({ mountEl, onScrub, onStep, onTogglePlay, onCycleSpeed, onJumpStart, onJumpEnd, onExit }?: {
    mountEl: HTMLElement | null;
    onScrub?: (stepIndex: number) => void;
    onStep?: (delta: number) => void;
    onTogglePlay?: () => void;
    onCycleSpeed?: () => void;
    onJumpStart?: () => void;
    onJumpEnd?: () => void;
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
        entry?: {
            by?: string;
            summary?: string;
            at?: number;
        } | null;
    }): void;
    destroy(): void;
};
