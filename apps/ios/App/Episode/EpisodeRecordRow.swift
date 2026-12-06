import AuthenticationServices
import Core
import SwiftUI

/// The record row (`RecordStub.tsx`, the board's pill): the eye in a 44 pt
/// glass circle, "Not watched yet", then the server's "Next up" when it has
/// one, Add a date and See full history. Signed out, as here, the web draws
/// it with the series' facts and asks to sign in on every action; the app
/// does the same, as the hero's circles do. The ‹ › that end the web's stub
/// live in the sheet's bar.
struct EpisodeRecordRow: View {
    let episode: Episode
    /// White/8 in the column open wide; a solid mix of the ground when it
    /// floats over the credits closed.
    let fill: Color

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        HStack(spacing: Spacing.s12) {
            Button(action: signIn) {
                Image(Glyph.eye20.image(bold: legibility == .bold))
                    .foregroundStyle(.white.opacity(0.8))
                    .frame(width: 44, height: 44)
                    .glassEffect(.regular.interactive(), in: .circle)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(.episodeMarkWatched(episode.code)))
            VStack(alignment: .leading, spacing: 0) {
                Text(.episodeNotWatchedYet)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                HStack(spacing: Spacing.s12) {
                    if let sub = episode.sub {
                        Text(sub)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                    link(.episodeAddDate, emphasised: true)
                    link(.episodeSeeFullHistory, emphasised: false)
                }
                .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, Spacing.s12)
        .padding(.leading, Spacing.s12)
        .padding(.trailing, Spacing.s16)
        .background(fill, in: .capsule)
        .disabled(model.isSigningIn)
    }

    /// A 20 pt line with a 44 pt target. Add a date is the board's
    /// underlined white link; See full history the quiet one.
    private func link(_ title: LocalizedStringResource, emphasised: Bool) -> some View {
        Button(action: signIn) {
            Text(title)
                .underline(emphasised)
                .kitFont(.meta, weight: emphasised ? .medium : nil)
                .foregroundStyle(.white.opacity(emphasised ? 1 : 0.6))
                .padding(.vertical, Spacing.s12)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .padding(.vertical, -Spacing.s12)
    }

    private func signIn() {
        Task { await model.signIn(with: webAuthenticationSession) }
    }
}
