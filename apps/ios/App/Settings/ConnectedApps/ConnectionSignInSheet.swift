import Core
import SwiftUI
import WebKit

/// Connect, in the app: the service's own sign-in in a web view, under the
/// server's words. Done is the toolbar's confirmation and the only moment
/// the session is read and linked, so the member can pick their profile
/// first; Close before it sends nothing. Back and Forward sit in the bottom bar, or
/// closed in the outer display's vertical bar (`sheetChrome(fullScreen:)`),
/// nothing over the page. The page's store is in memory only and goes with the page.
struct ConnectionSignInSheet: View {
    let done: String
    let onEnd: (ConnectionSignIn.Outcome) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    @State private var signIn: ConnectionSignIn
    /// Made and attached once the cover has come to rest, never at
    /// Connect's tap: WebKit's first start in a launch (its store, the page
    /// and its web process) holds the main thread 100 to 450 ms, which at
    /// the tap held the slide back and inside it dropped frames; a prewarm
    /// on the page instead stalled what the member did there (the list
    /// folding away, 160 ms). At rest the spinner turns on the render
    /// server, and the page has its load to do anyway.
    @State private var web: ConnectionWebPage?
    private let card: ConnectionCard.SignIn

    init(service: String, signIn: ConnectionCard.SignIn, done: String, unreachable: String, onEnd: @escaping (ConnectionSignIn.Outcome) -> Void) {
        card = signIn
        self.done = done
        self.onEnd = onEnd
        _signIn = State(initialValue: ConnectionSignIn(service: service, signIn: signIn, unreachable: unreachable))
    }

    var body: some View {
        NavigationStack {
            content
                .navigationTitle(Text(verbatim: signIn.signIn.words.title))
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { toolbar }
                .sheetChrome(fullScreen: true)
                .safeAreaInset(edge: .top, spacing: 0) {
                    ConnectionSignInStatus(stage: signIn.stage, words: signIn.signIn.words)
                }
        }
        .pageQuestion(web)
        .onPresentationSettled {
            if web == nil { web = ConnectionWebPage(signIn: card) }
        }
        // A load's end checks the jar too, in case a change notice was missed
        .onChange(of: web?.page.isLoading) { _, loading in
            if loading == false, let web { Task { await web.checkSignedIn() } }
        }
        .onChange(of: signIn.outcome) { _, outcome in
            guard let outcome else { return }
            web?.close()
            onEnd(outcome)
        }
    }

    /// The page once the cover rests; until then the same quiet spinner
    /// the page shows while its first answer loads, so the two read as one
    @ViewBuilder
    private var content: some View {
        if let web {
            WebView(web.page)
                .webViewBackForwardNavigationGestures(.enabled)
                .overlay {
                    if web.page.isLoading, web.page.url == nil {
                        ProgressView()
                    }
                }
        } else {
            ProgressView()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    @ToolbarContentBuilder
    private var toolbar: some ToolbarContent {
        SheetClose { signIn.cancel() }
        ToolbarItem(placement: .confirmationAction) {
            Button {
                finish()
            } label: {
                if signIn.stage == .linking {
                    ProgressView()
                } else {
                    Text(verbatim: done)
                }
            }
            // Dimmed until the service's session cookie exists: Done then
            // links what the member signed in to
            .disabled(!signIn.canFinish || !(web?.signedIn ?? false))
        }
        ToolbarItemGroup(placement: .bottomBar) {
            let list = web?.page.backForwardList
            Button {
                if let item = list?.backList.last { _ = web?.page.load(item) }
            } label: {
                Label(.back, glyph: .chevronLeft16, bold: legibility == .bold)
            }
            .disabled(list?.backList.isEmpty ?? true)
            Button {
                if let item = list?.forwardList.first { _ = web?.page.load(item) }
            } label: {
                Label(.forward, glyph: .chevronRight16, bold: legibility == .bold)
            }
            .disabled(list?.forwardList.isEmpty ?? true)
        }
    }

    private func finish() {
        guard let web else { return }
        Task {
            let late = await signIn.finish(model: model) { await web.jar() }
            if let late { onEnd(late) }
        }
    }
}
