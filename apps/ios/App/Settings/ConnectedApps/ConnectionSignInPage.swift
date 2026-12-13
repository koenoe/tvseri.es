import Core
import SwiftUI
import WebKit

/// The sign-in in every pose: the service's site under a header that names
/// what it's for, and under the page how far the link is, with Done.
struct ConnectionSignInPage: View {
    let target: ConnectionSignInTarget
    let model: AppModel
    /// The header and content together (the sheet, and the card open wide)
    let whole: Bool
    let onClose: () -> Void
    let onFinished: @MainActor (ConnectionSignIn.Outcome) -> Void

    @Environment(\.dynamicTypeSize) private var typeSize

    private var session: ConnectionSignIn { target.session }
    private var page: ConnectionWebPage { target.page }

    private var refused: Bool {
        if case .refused = session.stage { true } else { false }
    }

    var body: some View {
        VStack(spacing: 0) {
            if whole {
                ConnectionSignInHeader(target: target, onClose: onClose)
            }
            content
        }
        // The sign-in's own task (the target's), not this form's: a fold
        // must not cut it off
        .task(id: target.id) { target.show(model: model) }
        // Whichever form shows it tells the shell the sign-in ended
        .onAppear { target.finished = onFinished }
    }

    /// The page, how far the link is and Done: the closed card has its own
    /// header and shows this alone.
    var content: some View {
        VStack(spacing: 0) {
            ZStack {
                Color(.ground)
                // The service's own site, dark as the app (the app is dark only)
                WebView(page.page)
                    .webViewContentBackground(.hidden)
                    .webViewLinkPreviews(.disabled)
                if page.opening {
                    ProgressView()
                        .tint(.white)
                        .accessibilityLabel(Text(.signInOpening))
                }
                if page.failed {
                    failure
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            // The page's own questions come from the page, as the system's dialogs
            .modifier(ConnectionPageQuestions(page: page))
            footer
        }
    }

    /// The page didn't open: said in its place, with Try again.
    private var failure: some View {
        VStack {
            RetryLine(message: .signInPageDidNotOpen, detail: nil, look: .row) {
                page.reload()
            }
            .padding(Spacing.s16)
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(Color(.ground))
    }

    /// How far the link is, and Done: side by side, one under the other at
    /// the largest sizes.
    private var footer: some View {
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s12))
            : AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s16))
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 0.5)
                .accessibilityHidden(true)
            layout {
                status
                    .frame(maxWidth: .infinity, alignment: .leading)
                Button {
                    Task { await press() }
                } label: {
                    Text(refused ? .tryAgain : .done)
                }
                // One press is enough: nothing to press while the link is made
                .buttonStyle(.primaryCapsule(.md, fullWidth: false))
                .disabled(session.stage == .minting || session.stage == .linking)
            }
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12)
    }

    /// What the sign-in is waiting for, or why it was refused.
    private var status: some View {
        let words: String = switch session.stage {
        case .minting:
            String(localized: .signInOpening)
        case .signingIn:
            String(localized: session.scope == nil ? .signInHint : .signInSyncHint)
        case .linking:
            String(localized: .signInLinking)
        case let .refused(notice):
            refusal(notice)
        }
        return HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
            switch session.stage {
            case .minting, .linking:
                ProgressView()
                    .controlSize(.small)
                    .alignmentGuide(.firstTextBaseline) { $0[.bottom] - 8 }
                    .accessibilityHidden(true)
            case .refused:
                GlyphIcon(glyph: .warning20, fitting: CGSize(width: 16, height: 16))
                    .foregroundStyle(Color(.danger))
                    .alignmentGuide(.firstTextBaseline) { $0[.bottom] - 4 }
                    .accessibilityHidden(true)
            case .signingIn:
                EmptyView()
            }
            Text(verbatim: words)
                .kitFont(.meta)
                .foregroundStyle(refused ? Color.white : Color.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }

    /// The refusals in the app's own words, the server's for its own.
    private func refusal(_ notice: ConnectionSignIn.Notice) -> String {
        let name = session.name
        return switch notice {
        case let .words(text):
            text
        case .notSignedIn:
            String(localized: .signInNotSignedIn(name))
        case let .storage(failure):
            switch failure {
            case .noProfile:
                String(localized: .signInNoProfile(name))
            case .signedOut:
                String(localized: .signInSignedOut(name))
            case .siteNotLoaded:
                String(localized: .signInNotLoaded(name))
            case .testReadFailed:
                String(localized: .signInUnreachableService(name))
            }
        case .unreachable:
            String(localized: .signInUnreachable)
        }
    }

    /// Done or Try again. A refusal after Done is said aloud too: it's the
    /// answer to what the member pressed.
    private func press() async {
        if refused {
            await target.retry(model: model)
        } else {
            await target.done(model: model)
            if case let .refused(notice) = session.stage {
                AccessibilityNotification.Announcement(refusal(notice)).post()
            }
        }
    }
}

/// The sign-in's header: what it connects, Back and Forward where the page
/// can go (a web view's navigation has controls, not only the swipe), and
/// Close. The sheet draws it over the page; the closed card's is its own.
struct ConnectionSignInHeader: View {
    let target: ConnectionSignInTarget
    let onClose: () -> Void

    var body: some View {
        OverlayHeader(title: target.title, onClose: onClose) {
            ways
        }
    }

    /// Safari's pair, each there while somewhere is to go.
    private var ways: some View {
        HStack(spacing: Spacing.s8) {
            way(target.page.ways.back, glyph: .chevronLeft16, name: .back) { target.page.goBack() }
            way(target.page.ways.forward, glyph: .chevronRight16, name: .forward) { target.page.goForward() }
        }
    }

    @ViewBuilder
    private func way(
        _ item: WebPage.BackForwardList.Item?,
        glyph: Glyph,
        name: LocalizedStringResource,
        go: @escaping () -> Void
    ) -> some View {
        if item != nil {
            Button(action: go) {
                GlyphIcon(glyph: glyph, textStyle: .subheadline)
            }
            .accessibilityLabel(Text(name))
        }
    }
}

/// The page's own questions (the web's alert, a confirm, a prompt): the
/// system's dialogs over the page, each answering the page. A confirm is an
/// alert with OK and Cancel, as Safari draws it.
struct ConnectionPageQuestions: ViewModifier {
    let page: ConnectionWebPage
    @State private var typed = ""

    func body(content: Content) -> some View {
        content
            .alert(page.askedWords, isPresented: shown(\.isTold) { page.answerTold() }) {
                Button(String(localized: .ok)) { page.answerTold() }
            }
            .alert(page.askedWords, isPresented: shown(\.isAsked) { page.answerAsked(false) }) {
                Button(String(localized: .ok)) { page.answerAsked(true) }
                Button(String(localized: .cancel), role: .cancel) { page.answerAsked(false) }
            }
            .alert(page.askedWords, isPresented: shown(\.isPrompted) { page.answerPrompted(nil) }) {
                // Named by the page's question
                TextField(text: $typed) {
                    Text(verbatim: page.askedWords)
                }
                Button(String(localized: .cancel), role: .cancel) { page.answerPrompted(nil) }
                Button(String(localized: .ok)) { page.answerPrompted(typed) }
            }
            .onChange(of: page.isPrompted) { _, on in
                if on { typed = page.promptedDefault ?? "" }
            }
    }

    /// A question is on show while it waits for its answer; dismissed
    /// without one, it's answered as Cancel.
    private func shown(_ waiting: KeyPath<ConnectionWebPage, Bool>, dismissed: @escaping () -> Void) -> Binding<Bool> {
        Binding(
            get: { page[keyPath: waiting] },
            set: { showing in
                if !showing { dismissed() }
            }
        )
    }
}
