import Core
import SwiftUI

/// The episode sheet's content, from the board's three Episode frames
/// (`EpisodeView.tsx` for the parts):
/// - open wide: the facts at the foot of the left display with the record
///   row under them, the credits rolling on the right, the fold as the
///   gutter;
/// - closed and tall: room for the still, then the facts, the credits as a
///   masked scroller filling the rest, and the record row floating at the
///   foot (the web's phone bar).
///
/// The credits box is the only vertical scroller, so nothing above it
/// competes for the finger; when the facts alone outgrow the sheet the whole
/// sheet becomes one scroller instead.
struct EpisodeDetails: View {
    let series: Series
    let episode: Episode

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @State private var sheetWidth: CGFloat = 0

    /// Closed and tall, the room above the words where the still shows
    /// (the board's 150 pt under the bar; the web's 300 px band less its
    /// 100 px overlap, less the bar). It shrinks first when the sheet is
    /// short (`EpisodeLayout`).
    private static let stillRoom: CGFloat = 150
    /// The least the credits box keeps before the sheet falls back to one
    /// scroller: four of its lines.
    private static let minCredits: CGFloat = Spacing.s64 + Spacing.s32

    var body: some View {
        let wide = pose == .wide
        // Signed out the web draws its record stub too (seeded with the
        // series' facts); every action in it asks to sign in, as the hero's
        // circles do. Signed in it waits for the marking routes.
        let record = model.phase != .signedIn
        let floatingRecord = record && !wide
        ViewThatFits(in: .vertical) {
            EpisodeLayout(split: wide ? split : nil, lead: Self.stillRoom, gap: Spacing.s16, minCredits: Self.minCredits) {
                facts(record: record && wide)
                    // With the layout's 16 below: the web's 44 px foot margin.
                    .padding(.bottom, wide ? Spacing.s24 : 0)
                CreditsRoll(credits: episode.credits, wide: wide)
                    // The board's 358 pt roll in the 424 pt right pane.
                    .padding(.trailing, wide ? Spacing.s64 : 0)
            }
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s32) {
                    facts(record: record && wide)
                        .padding(.top, wide ? 0 : Self.stillRoom)
                    CreditBlocks(credits: episode.credits, wide: false)
                }
            }
            .scrollIndicators(.hidden)
            .accessibilityIdentifier("episode-credits")
        }
        .padding(.horizontal, wide ? Spacing.s24 : Spacing.page)
        .padding(.bottom, floatingRecord ? 0 : Spacing.s16)
        .safeAreaInset(edge: .bottom, spacing: Spacing.s16) {
            if floatingRecord {
                EpisodeRecordRow(episode: episode, fill: floatingFill)
                    .padding(.horizontal, Spacing.page)
                    // With the home indicator's inset, about the board's
                    // 32 pt from the sheet's foot.
                    .padding(.bottom, Spacing.s12)
            }
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { sheetWidth = $0 }
    }

    private func facts(record: Bool) -> some View {
        EpisodeFacts(series: series, episode: episode, record: record)
    }

    /// Open wide, the facts' width: from the sheet's leading padding to the
    /// fold band. The window's `leadingPane` is for content at the window's
    /// page margin; the sheet has its own origin, centred on the window, so
    /// the fold is its middle. The window's value stands in until the sheet
    /// has been measured.
    private var split: CGFloat {
        guard sheetWidth > 0 else { return leadingPane ?? 0 }
        return max(0, sheetWidth / 2 - Spacing.foldGap / 2 - Spacing.s24)
    }

    /// The floating record row's solid fill: the closed ground (page colour
    /// 70% + black) 92% + white, so the credits never show through.
    private var floatingFill: Color {
        Color(ink: series.art.backdropColor)
            .mix(with: .black, by: 0.3, in: .device)
            .mix(with: .white, by: 0.08, in: .device)
    }
}
