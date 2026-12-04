/**
 * Avgör om ett kort (lapp, rubrik, text, checklista, tabell, ticket) tillhör eller har redigerats/kommenterats av deltagaren.
 */
export declare function noteMatchesParticipant(note: any, person: any): boolean;
export declare function embedMatchesParticipant(embed: any, person: any): boolean;
/**
 * Samlar alla deltagare (online + alla som skapat, redigerat eller kommenterat på boardet).
 */
export declare function collectParticipants(doc: any, rtPeers: any, me: any): any[];
export declare function renderParticipantsDrawerHtml({ participants, selectedId, pinned, anonymousMode, followingId, isAdmin, spotlightActive, groupsOpen, tabCount, teamCount, teamsHidden }: {
    anonymousMode: any;
    followingId: any;
    groupsOpen?: boolean | undefined;
    isAdmin?: boolean | undefined;
    participants: any;
    pinned: any;
    selectedId: any;
    spotlightActive?: boolean | undefined;
    tabCount?: number | undefined;
    teamCount?: number | undefined;
    teamsHidden?: boolean | undefined;
}): string;
