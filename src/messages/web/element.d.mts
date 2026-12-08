import { ConceptToolElement } from '../../suite/toolElementBase.mjs';
export declare class EmergensMessagesElement extends ConceptToolElement {
    _doc: {
        kind: string;
        id: string;
        title: string;
        starred: boolean;
        createdAt: number;
        seq: number;
        theme: string;
        surface: string;
        template: string;
        objects: {};
        readStateByActor: {};
        broadcastDrafts: {};
        views: {
            id: any;
            name: string;
            layout: any;
            sort: any;
            limit: number;
            filter: {
                status: any;
                visibility: any;
                category: string;
                kind: any;
                tags: string[];
                search: string;
                starred: boolean;
            };
        }[];
        rules: never[];
        activeViewId: string;
    };
    _actor: {
        id: string;
        role: string;
        isGuest: boolean;
    };
    _activeTab: string;
    _query: string;
    _audienceView: boolean;
    _composeMode: any;
    _selectedThreadId: any;
    _allowExternalImagesByMsg: Set<any>;
    _rawHtmlProvider: any;
    _client: any;
    _closeClient: (() => void) | null;
    _connectionStatus: string;
    _errorMessage: string;
    _stylesAttached: boolean;
    _boundCollect: (e: any) => void;
    _localTheme: any;
    constructor();
    static get observedAttributes(): string[];
    activeThemeId(): any;
    setThemeInstant(id: any): void;
    _applyTheme(themeId?: any): void;
    attributeChangedCallback(name: any, oldVal: any, newVal: any): void;
    connectedCallback(): void;
    disconnectedCallback(): void;
    /** Stänger aktiv WebSocket-klient säkert. */
    _disconnectClient(): void;
    /** Sätter eller uppdaterar dokumenttillstånd direkt (för värdappar/tester utan WS). */
    setDoc(doc: any): void;
    /** Sätter aktuell aktörsidentitet för Zero-Leak-filtrering och `ReadStateMap`. */
    setActor(actor: any): void;
    /** Kopplar in valfri säker HTML-hämtare för "Visa externa bilder". */
    setRawHtmlProvider(providerFn: any): void;
    /** Fokuserar sökrutan (anropas bl.a. via Ctrl+K). */
    openSearch(): void;
    /** Växlar Audience View ("Dela skärm tryggt") programmatiskt. */
    setAudienceView(enabled: any): void;
    _handleCommandCollect(e: any): void;
    _ensureStyles(): void;
    _connect(room: any): void;
    _dispatchOp(op: any): Promise<void>;
    _handleAction(action: any, msg: any, thread?: null): void;
    _submitCompose({ mode, to, subject, body }?: {
        body?: string | undefined;
        subject?: string | undefined;
        to?: string | undefined;
    }): void;
    render(): void;
}
