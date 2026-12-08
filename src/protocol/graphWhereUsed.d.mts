/** Indexerar "Var används detta?" för ett namngivet Ark-område, @konst.* eller @person/@offices tvärs över hela sviten. */
export declare function findWhereUsed(records?: any[], targetQuery?: string): {
    target: string;
    count: number;
    usages: {
        docId: any;
        tool: any;
        title: any;
        anchor: string;
        raw: any;
        ref: any;
    }[];
};
/** Returnerar öppna rums-ID:n som refererar till ett ändrat Ark-dokument, Entra eller en ändrad konstant. */
export declare function findDependentRoomEvaluations(activeRooms?: any[], changed?: {}, ctx?: {}): {
    roomId: any;
    doc: any;
    snippets: string[];
}[];
