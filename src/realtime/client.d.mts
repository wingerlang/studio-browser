/**
 * Plug in a host-provided realtime connector (e.g. HTTP+CAS adapter) for all tools.
 * @param {((options: any) => any) | null} connector
 */
export declare function setRealtimeConnector(connector: ((options: any) => any) | null): void;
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
