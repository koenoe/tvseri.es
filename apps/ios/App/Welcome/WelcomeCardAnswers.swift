import Core
import SwiftUI

/// The series page's question and its answers: Watchlist for a series not
/// out yet; Watching's "I'm up to…" and "Just started"; Watched's "All of
/// it" and a stop per season (or, past `UpToSeasonSelector.compactLimit`,
/// one answer that opens the season picker).
struct WelcomeCardAnswers: View {
    let part: SetupPart
    let premiere: String?
    let welcome: Welcome
    let seasons: [Int]
    /// Opens the picker page: Watching's episodes, Watched's seasons.
    let onPick: () -> Void
    let onAnswer: (WelcomeAnswer) -> Void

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
                if seasons.count > UpToSeasonSelector.compactLimit {
                    answer(welcome.watched.pickSeason, glyph: .season13, primary: false, action: onPick)
                } else {
                    ForEach(seasons.dropLast(), id: \.self) { season in
                        answer(Welcome.fill(welcome.watched.upToSeason, ["n": String(season)]), glyph: nil, primary: false) {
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
