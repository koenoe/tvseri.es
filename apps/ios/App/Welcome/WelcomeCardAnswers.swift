import Core
import SwiftUI

/// The series page's question and its answers: Watchlist for a series not
/// out yet; Watching's "I'm up to…" and "Just started"; Watched's "All of
/// it" and the stops that put it on Stopped: "Stopped after Sn" per season
/// but the last (past `UpToSeasonSelector.compactLimit`, one answer that
/// opens the season picker; for a series of one season "Stopped part
/// way…", which opens the episode picker), with the note that says so.
struct WelcomeCardAnswers: View {
    let part: SetupPart
    let premiere: String?
    let welcome: Welcome
    let seasons: [Int]
    /// Opens the picker page: episodes or seasons (`WelcomeAnswer.picksEpisode`).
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
            let stops = WelcomeAnswer.stops(on: part, seasons: seasons)
            answers(welcome.watched.question, note: stops ? welcome.watched.stopNote : nil) {
                answer(welcome.watched.allOfIt, glyph: .check16, primary: true) {
                    onAnswer(.seenAll)
                }
                if WelcomeAnswer.picksEpisode(on: part, seasons: seasons) {
                    // One season has no stop: its episodes are the picker.
                    answer(welcome.watched.stoppedPartWay, glyph: .season13, primary: false, action: onPick)
                } else if seasons.count > UpToSeasonSelector.compactLimit {
                    answer(welcome.watched.pickSeason, glyph: .season13, primary: false, action: onPick)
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
        note: String? = nil,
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
            if let note {
                // The pickers' quiet note (`WelcomeUpToPanel`'s dates line).
                Text(verbatim: note)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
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
