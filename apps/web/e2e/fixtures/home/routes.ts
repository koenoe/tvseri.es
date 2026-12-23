export type StubReply = Readonly<{ body?: unknown; status: number }>;

/** The signed-in viewer of a token route (undefined: no or unknown token) */
export type StubViewer = 'member' | 'new' | undefined;

export type StubRoute = (url: URL, viewer: StubViewer) => StubReply;

export const ok = (body: unknown): StubReply => ({ body, status: 200 });
