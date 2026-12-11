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
    var startWithDatePicker = false
    /// True while showing known facts from the season cache before `/episodes/:ep`
    /// returns rating, guest faces, and credits roll.
    var loadingExtras = false
    /// The episode's own read failed: its credits say so in their place.
    var extrasFailed = false
    var busy = false
    var onToggleWatch: (() -> Void)? = nil
    var onSetDate: ((DatePick) -> Void)? = nil
    var onToggleSkip: (() -> Void)? = nil
    var onSeeHistory: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @State private var sheetWidth: CGFloat = 0
    @State private var showingDatePanel = false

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
        let floatingRecord = !wide
        let displayCredits = loadingExtras ? Episode.placeholder.credits : episode.credits
        VStack(spacing: Spacing.s16) {
            if wide {
                EpisodeLayout(split: split, lead: Self.stillRoom, gap: Spacing.s16, minCredits: Self.minCredits) {
                    ScrollView {
                        facts(record: true)
                            .padding(.bottom, Spacing.s24)
                    }
                    .scrollIndicators(.hidden)
                    .scrollBounceBehavior(.basedOnSize)
                    .defaultScrollAnchor(.bottom)
                    CreditsRoll(credits: displayCredits, wide: true)
                        .placeholderState(loadingExtras)
                }
                .padding(.horizontal, Spacing.s24)
                .frame(maxHeight: .infinity)
            } else {
                ViewThatFits(in: .vertical) {
                    EpisodeLayout(split: nil, lead: Self.stillRoom, gap: Spacing.s16, minCredits: Self.minCredits) {
                        facts(record: false)
                        CreditsRoll(credits: displayCredits, wide: false)
                            .placeholderState(loadingExtras)
                    }
                    ScrollView {
                        VStack(alignment: .leading, spacing: Spacing.s32) {
                            facts(record: false)
                                .padding(.top, Self.stillRoom)
                            CreditBlocks(credits: displayCredits, wide: false)
                                .placeholderState(loadingExtras)
                        }
                    }
                    .scrollIndicators(.hidden)
                    .accessibilityIdentifier("episode-credits")
                }
                .padding(.horizontal, Spacing.page)
                .frame(maxHeight: .infinity)
            }

            if floatingRecord {
                EpisodeRecordRow(
                    episode: episode,
                    fill: floatingFill,
                    groundColor: Color(ink: series.art.backdropColor).mix(with: .white, by: 0.03, in: .device),
                    startWithDatePicker: startWithDatePicker,
                    showingDatePanel: $showingDatePanel,
                    onToggleWatch: onToggleWatch,
                    onSetDate: onSetDate,
                    onToggleSkip: onToggleSkip,
                    onSeeHistory: onSeeHistory,
                    busy: busy
                )
                .padding(.horizontal, Spacing.page)
                // Clears the home indicator inside the bottom-bezel card.
                .padding(.bottom, Spacing.s16)
            }
        }
        .padding(.bottom, floatingRecord ? 0 : Spacing.s16)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { sheetWidth = $0 }
    }

    private func facts(record: Bool) -> some View {
        EpisodeFacts(
            series: series,
            episode: episode,
            record: record,
            startWithDatePicker: startWithDatePicker,
            showingDatePanel: $showingDatePanel,
            loadingExtras: loadingExtras,
            extrasFailed: extrasFailed,
            busy: busy,
            onToggleWatch: onToggleWatch,
            onSetDate: onSetDate,
            onToggleSkip: onToggleSkip,
            onSeeHistory: onSeeHistory
        )
    }

    /// Open wide, the facts' width: from the bar-clearing card's leading inset
    /// (`s8` + `s24`) right up to the Duo's physical fold band (`leadingPane +
    /// Spacing.page`), so facts sit on the left display, the fold is the
    /// gutter, and rolling credits fill the right display clear of the bar.
    private var split: CGFloat {
        if let leadingPane {
            return max(0, leadingPane + Spacing.page - Spacing.s8 - Spacing.s24)
        }
        guard sheetWidth > 0 else { return 0 }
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
