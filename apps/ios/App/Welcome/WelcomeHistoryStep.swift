import Core
import SwiftUI

/// Step 5 (Bring in the rest), the web's `HistoryChromiumPanel`: Settings'
/// Connected apps list in the welcome (`ConnectedAppsList`, `.welcome`):
/// the member's own services that sync by themselves, in Your services'
/// order and never reranked, folded past the server's `shown`; Plex under
/// Media server; then "Brought in" and its posters. Read as the step shows
/// and after each of its writes.
struct WelcomeHistoryStep: View {
    let welcome: Welcome
    let data: SettingsData

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @State private var howItWorks = false

    var body: some View {
        ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                WelcomeStepHead(title: welcome.history.title, bodyText: welcome.history.body)
                content
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, Spacing.s24)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .defaultScrollAnchor(.center, for: .alignment)
        .task { await data.loadWelcomeHistory(model) }
        .sheet(isPresented: $howItWorks) {
            if let history = data.welcomeHistory {
                ScrollView {
                    HowItWorksView(words: history.howItWorks, cards: history.cards)
                        .padding(Spacing.s24)
                }
                .presentationDragIndicator(.visible)
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let history = data.welcomeHistory {
            ConnectedAppsList(
                content: ConnectionsContent(history: history),
                data: data,
                reload: { await data.loadWelcomeHistory(model, joining: false) },
                onHowItWorks: { howItWorks = true }
            )
            if !history.broughtIn.tiles.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    Text(verbatim: history.broughtIn.title.uppercased())
                        .kitFont(.overline)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                    WelcomeProfileRail(broughtIn: history.broughtIn.tiles)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, Spacing.s12)
            }
        } else if data.welcomeHistoryFailed {
            RetryLine(message: "\(welcome.history.title) didn\u{2019}t load.") {
                await data.loadWelcomeHistory(model)
            }
        } else {
            ConnectedAppsList(content: .welcomeGhost, data: data, reload: {}, onHowItWorks: {})
                .placeholderState()
                .allowsHitTesting(false)
        }
    }
}
