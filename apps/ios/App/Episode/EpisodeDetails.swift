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
    /// The record row's keys; none on the placeholder.
    var record: EpisodeRecordActions?

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane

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
        let displayCredits = loadingExtras ? Episode.placeholder.credits : episode.credits
        VStack(spacing: Spacing.s16) {
            if wide {
                EpisodeLayout(split: split, lead: Self.stillRoom, gap: Spacing.s16, minCredits: Self.minCredits) {
                    ScrollView {
                        VStack(alignment: .leading, spacing: Spacing.s16) {
                            facts
                            recordRow(fill: .white.opacity(0.08))
                                // With the column's 16: the web's room for a face's caption.
                                .padding(.top, Spacing.s24)
                        }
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
                        facts
                        CreditsRoll(credits: displayCredits, wide: false)
                            .placeholderState(loadingExtras)
                    }
                    ScrollView {
                        VStack(alignment: .leading, spacing: Spacing.s32) {
                            facts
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

            if !wide {
                recordRow(fill: floatingFill)
                    .padding(.horizontal, Spacing.page)
                    // Clears the home indicator inside the bottom-bezel card.
                    .padding(.bottom, Spacing.s16)
            }
        }
        .padding(.bottom, wide ? Spacing.s16 : 0)
    }

    private var facts: some View {
        EpisodeFacts(series: series, episode: episode, loadingExtras: loadingExtras, extrasFailed: extrasFailed)
    }

    private func recordRow(fill: Color) -> some View {
        EpisodeRecordRow(episode: episode, fill: fill, startWithDatePicker: startWithDatePicker, busy: busy, actions: record)
    }

    /// Open wide, the facts' width: from the bar-clearing card's leading inset
    /// (`s8` + `s24`) right up to the Duo's physical fold band (`leadingPane +
    /// Spacing.page`), so facts sit on the left display, the fold is the
    /// gutter, and rolling credits fill the right display clear of the bar.
    private var split: CGFloat {
        max(0, (leadingPane ?? 0) + Spacing.page - Spacing.s8 - Spacing.s24)
    }

    /// The floating record row's solid fill: the closed ground (page colour
    /// 70% + black) 92% + white, so the credits never show through.
    private var floatingFill: Color {
        Color(ink: series.art.backdropColor)
            .mix(with: .black, by: 0.3, in: .device)
            .mix(with: .white, by: 0.08, in: .device)
    }
}
