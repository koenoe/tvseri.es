import Core
import SwiftUI
import WebKit

/// Connect, in the app: the service's own sign-in in a web view, under the
/// server's words. Done is the toolbar's confirmation and the only moment
/// the session is read and linked, so the member can pick their profile
/// first; Close stops the code. Back and Forward sit in the bottom bar.
/// The web view and its store are made only once the code came.
struct ConnectionSignInSheet: View {
    let service: String
    let name: String
    let member: String
    let onEnd: (ConnectionSignIn.Outcome) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    @State private var signIn: ConnectionSignIn
    @State private var web: ConnectionWebPage?

    init(service: String, name: String, member: String, onEnd: @escaping (ConnectionSignIn.Outcome) -> Void) {
        self.service = service
        self.name = name
        self.member = member
        self.onEnd = onEnd
        _signIn = State(initialValue: ConnectionSignIn(service: service))
    }

    var body: some View {
        NavigationStack {
            content
                .navigationTitle(Text(verbatim: signIn.signIn?.words.title ?? name))
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { toolbar }
                .safeAreaInset(edge: .top, spacing: 0) {
                    if let words = signIn.signIn?.words {
                        ConnectionSignInStatus(stage: signIn.stage, words: words)
                    }
                }
        }
        .pageQuestion(web)
        .task { await start() }
        .onChange(of: signIn.outcome) { _, outcome in
            guard let outcome else { return }
            web?.close()
            onEnd(outcome)
        }
    }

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
        ToolbarItem(placement: .cancellationAction) {
            Button(role: .close) {
                Task { await signIn.cancel(model: model) }
            }
        }
        ToolbarItem(placement: .confirmationAction) {
            Button {
                finish()
            } label: {
                if signIn.stage == .linking {
                    ProgressView()
                } else {
                    Text(verbatim: signIn.signIn?.words.done ?? "")
                }
            }
            .disabled(!signIn.canFinish || web == nil)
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
            Spacer()
        }
    }

    private func start() async {
        await signIn.start(model: model)
        guard let words = signIn.signIn, web == nil else { return }
        web = ConnectionWebPage(signIn: words, store: ConnectionWebStore.store(member: member, service: service))
    }

    private func finish() {
        guard let web else { return }
        Task { await signIn.finish(model: model) { await web.jar() } }
    }
}
