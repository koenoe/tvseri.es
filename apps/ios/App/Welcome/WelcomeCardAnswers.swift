import Core
import SwiftUI

/// The series page's question and its answers: Watchlist for a series not
/// out yet; Watching's "I'm up to…" and "Just started"; Watched's "All of
/// it" and the stops that put it on Stopped: "Stopped after Sn" per season
/// but the last (past `UpToSeasonSelector.compactLimit`, "Stopped part
/// way…", which opens the season picker; for a series of one season the
/// same answer opens the episode picker).
struct WelcomeCardAnswers: View {
    let part: SetupPart
    let premiere: String?
    let welcome: Welcome
    let seasons: [Int]
    /// Opens the picker page: episodes or seasons (`WelcomeAnswer.picksEpisode`).
    let focus: AccessibilityFocusState<WelcomeCardFocus?>.Binding
    let onPick: () -> Void
    let onAnswer: (WelcomeAnswer) -> Void

    static func offersPicker(part: SetupPart, premiere: String?, seasons: [Int]) -> Bool {
        premiere == nil && (WelcomeAnswer.picksEpisode(on: part, seasons: seasons) || seasons.count > UpToSeasonSelector.compactLimit)
    }

    var body: some View {
        if let premiere {
            answers(Welcome.fill(welcome.watching.notOut, ["premiere": premiere]), tone: Color.pinkLight, weight: nil) {
                answer(welcome.watching.answers.watchlist, glyph: .bookmark13, primary: true) {
                    onAnswer(.watchlist)
                }
            }
        } else if part == .watching {
            answers(welcome.watching.question) {
                answer(welcome.watching.answers.upTo, glyph: .season13, primary: true, action: onPick)
                    .accessibilityFocused(focus, equals: .answer)
                answer(welcome.watching.answers.started, glyph: .play16, primary: false) {
                    onAnswer(.started)
                }
                // No Seen it all: a series seen all of is Watched's question.
            }
        } else {
            answers(welcome.watched.question) {
                answer(welcome.watched.allOfIt, glyph: .check16, primary: true) {
                    onAnswer(.seenAll)
                }
                if Self.offersPicker(part: part, premiere: premiere, seasons: seasons) {
                    // One season has no stop (its episodes are the picker),
                    // and too many seasons don't fit as buttons.
                    answer(welcome.watched.stoppedPartWay, glyph: .season13, primary: false, action: onPick)
                    .accessibilityFocused(focus, equals: .answer)
                } else {
                    ForEach(seasons.dropLast(), id: \.self) { season in
                        answer(welcome.stoppedAfter(season: season), glyph: nil, primary: false) {
                            onAnswer(.season(season))
                        }
                    }
                }
            }
        }
    }

    private func answers(
        _ question: String,
        tone: Color = .white.opacity(0.8),
        weight: Font.Weight? = .semibold,
        @ViewBuilder buttons: () -> some View
    ) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(verbatim: question)
                .kitFont(.bodySm, weight: weight)
                .foregroundStyle(tone)
                .fixedSize(horizontal: false, vertical: true)
            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                buttons()
            }
        }
    }

    @ViewBuilder
    private func answer(_ title: String, glyph: Glyph?, primary: Bool, action: @escaping () -> Void) -> some View {
        let button = Button(action: action) {
            if let glyph {
                CapsuleLabel(verbatim: title, glyph: glyph, size: .md)
                    .fixedSize(horizontal: true, vertical: false)
            } else {
                Text(verbatim: title)
                    .fixedSize(horizontal: true, vertical: false)
            }
        }
        if primary {
            button.buttonStyle(.primaryCapsule(.md, leadingIcon: glyph != nil, fullWidth: false))
        } else {
            button.buttonStyle(.borderedCapsule(.md, leadingIcon: glyph != nil, fullWidth: false))
        }
    }
}
