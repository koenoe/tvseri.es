import Core
import SwiftUI
import WebKit

/// Connect, in the app: the service's own sign-in in a web view, under the
/// server's words. Done is the toolbar's confirmation and the only moment
/// the session is read and linked, so the member can pick their profile
/// first; Close sends nothing. Back and Forward sit in the bottom bar, or
/// closed in the outer display's vertical bar (`sheetChrome(fullScreen:)`),
/// nothing over the page. The page's store is in memory only and goes with the page.
struct ConnectionSignInSheet: View {
    let done: String
    let onEnd: (ConnectionSignIn.Outcome) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    @State private var signIn: ConnectionSignIn
    /// Made at Connect's tap; attached once the cover has come to rest.
    /// Attaching starts WebKit's web process for a fresh in-memory session,
    /// which holds the main thread about 100 ms: inside the cover's slide it
    /// dropped frames, after it the page is still loading anyway.
    let web: ConnectionWebPage
    @State private var attached = false

    init(service: String, signIn: ConnectionCard.SignIn, web: ConnectionWebPage, done: String, unreachable: String, onEnd: @escaping (ConnectionSignIn.Outcome) -> Void) {
        self.web = web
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
        .onPresentationSettled { attached = true }
        .onChange(of: signIn.outcome) { _, outcome in
            guard let outcome else { return }
            web.close()
            onEnd(outcome)
        }
    }

    /// The page once the cover rests; until then the same quiet spinner
    /// the page shows while its first answer loads, so the two read as one
    @ViewBuilder
    private var content: some View {
        if attached {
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
            .disabled(!signIn.canFinish)
        }
        ToolbarItemGroup(placement: .bottomBar) {
            let list = web.page.backForwardList
            Button {
                if let item = list.backList.last { _ = web.page.load(item) }
            } label: {
                Label(.back, glyph: .chevronLeft16, bold: legibility == .bold)
            }
            .disabled(list.backList.isEmpty)
            Button {
                if let item = list.forwardList.first { _ = web.page.load(item) }
            } label: {
                Label(.forward, glyph: .chevronRight16, bold: legibility == .bold)
            }
            .disabled(list.forwardList.isEmpty)
        }
    }

    private func finish() {
        Task { await signIn.finish(model: model) { await web.jar() } }
    }
}
