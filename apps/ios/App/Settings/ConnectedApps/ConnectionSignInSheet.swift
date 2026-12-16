import Core
import SwiftUI
import WebKit

/// Connect, in the app: the service's own sign-in in a web view, under the
/// server's words. Done is the toolbar's confirmation and the only moment
/// the session is read and linked, so the member can pick their profile
/// first; Close sends nothing. Back and Forward sit in the bottom bar. The
/// page's store is in memory only and goes with the page.
struct ConnectionSignInSheet: View {
    let done: String
    let onEnd: (ConnectionSignIn.Outcome) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    @State private var signIn: ConnectionSignIn
    /// Made at Connect's tap. Attaching it starts WebKit's web process
    /// for a fresh in-memory session, which holds the main thread about
    /// 100 ms while the cover comes up (`signInBudget`).
    let web: ConnectionWebPage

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
                .safeAreaInset(edge: .top, spacing: 0) {
                    ConnectionSignInStatus(stage: signIn.stage, words: signIn.signIn.words)
                }
        }
        .pageQuestion(web)
        // Made as the sign-in appears, not when its view is: the page's
        // processes start only for a Connect
        .onChange(of: signIn.outcome) { _, outcome in
            guard let outcome else { return }
            web.close()
            onEnd(outcome)
        }
    }

    private var content: some View {
        WebView(web.page)
            .webViewBackForwardNavigationGestures(.enabled)
            .overlay {
                if web.page.isLoading, web.page.url == nil {
                    ProgressView()
                }
            }
    }

    @ToolbarContentBuilder
    private var toolbar: some ToolbarContent {
        ToolbarItem(placement: .cancellationAction) {
            Button(role: .close) {
                signIn.cancel()
            }
        }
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
            Spacer()
        }
    }

    private func finish() {
        Task { await signIn.finish(model: model) { await web.jar() } }
    }
}
