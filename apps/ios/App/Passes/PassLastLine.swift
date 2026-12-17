import Core
import SwiftUI

/// "Last watched · The Bear · Today, 11:00" under its eye, one line: a
/// signed-out pass's and a paused Plex's
struct PassLastLine: View {
    let last: PassLastWatched
    let now: Date

    var body: some View {
        IconLine(.eye16, size: 14, gap: Spacing.s6) {
            Text(verbatim: [last.heading, last.title, last.at.line(now: now)].joined(separator: " · "))
                .kitFont(.meta)
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.8))
    }
}
