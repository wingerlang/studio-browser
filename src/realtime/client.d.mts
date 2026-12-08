/**
 * Plug in a host-provided realtime connector (e.g. HTTP+CAS adapter) for all tools.
 * @param {((options: any) => any) | null} connector
 */
export declare function setRealtimeConnector(connector: ((options: any) => any) | null): void;
/** Anslut alltid direkt via inbyggd WebSocket-klient (förbi `customConnector`), användbart för hybrid-adaptrar. */
export declare function connectWebSocketRealtime({ url, room, hello, reducer, WebSocketImpl, cursorMs }: {
    WebSocketImpl?: {
        new (url: string | URL, protocols?: string | string[]): WebSocket;
        prototype: WebSocket;
        readonly CONNECTING: 0;
        readonly OPEN: 1;
        readonly CLOSING: 2;
        readonly CLOSED: 3;
    } | undefined;
    cursorMs?: number | undefined;
    hello?: {} | undefined;
    reducer: any;
    room: any;
    url: any;
}): {
    on: (event: any, fn: any) => () => any;
    op: (operation: any) => Promise<any>;
    batch: (ops: any, opts?: {}) => Promise<any>;
    undoBatch: (batchId?: null) => Promise<any>;
    redoBatch: (batchId?: null) => Promise<any>;
    cursor: (x: any, y: any) => void;
    signal: (kind: any, data: any, { self }?: {
        self?: boolean | undefined;
    }) => void;
    presence: (p: any) => void;
    crdt: (key: any, payload?: {}) => void;
    readonly doc: any;
    readonly me: any;
    readonly peers: Map<any, any>;
    readonly status: string;
    readonly rtt: number;
    readonly pendingCount: number;
    close(): void;
};
export declare function connectRealtime({ url, room, hello, reducer, WebSocketImpl, cursorMs }: {
    WebSocketImpl?: {
        new (url: string | URL, protocols?: string | string[]): WebSocket;
        prototype: WebSocket;
        readonly CONNECTING: 0;
        readonly OPEN: 1;
        readonly CLOSING: 2;
        readonly CLOSED: 3;
    } | undefined;
    cursorMs?: number | undefined;
    hello?: {} | undefined;
    reducer: any;
    room: any;
    url: any;
}): any;
