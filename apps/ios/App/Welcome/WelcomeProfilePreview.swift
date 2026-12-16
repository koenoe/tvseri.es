import Core
import SwiftUI

/// The username step's preview of the profile: the handle as it will read,
/// the counts the member picked on the way here in the server's words, and
/// the rail of their posters.
struct WelcomeProfilePreview: View {
    let welcome: Welcome
    let session: WelcomeSession
    /// The handle a save would keep: the typed one once it can be saved.
    let handle: String

    @Environment(\.pose) private var pose

    var body: some View {
        let tiles = session.answered.compactMap { session.tile($0) }.filter { $0.state != nil }
        let watching = tiles.count { $0.state?.kind == .watching }
        let caughtUp = tiles.count { $0.state?.isSeen == true }
        let watchlist = tiles.count { $0.state?.kind == .watchlist }
        let parts = [
            watching > 0 ? Welcome.fill(welcome.username.picked.watching, ["n": String(watching)]) : nil,
            caughtUp > 0 ? Welcome.fill(welcome.username.picked.caughtUp, ["n": String(caughtUp)]) : nil,
            watchlist > 0 ? Welcome.fill(welcome.username.picked.watchlist, ["n": String(watchlist)]) : nil,
        ].compactMap { $0 }

        VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s6) {
                Text(verbatim: "@\(handle)")
                    .kitFont(.tileTitle)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                if parts.isEmpty {
                    Text(verbatim: welcome.username.nothingPicked)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                } else {
                    Text(verbatim: parts.joined(separator: " · "))
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
            WelcomeProfileRail(tiles: tiles)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(WelcomeLayout.cardPadding(for: pose))
        .settingsCard()
    }
}
