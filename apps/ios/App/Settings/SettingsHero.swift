import Core
import SwiftUI

/// Who is signed in, at the head of Settings' list: the handle in `display`
/// and a line of facts. Each part is a ghost of its own until it loads; a
/// failed identity keeps its ghost still. The facts wait for the watched
/// series too (or its failure), so the line lands once.
struct SettingsHero: View {
    let handle: String?
    let identity: ProfileIdentity?
    let identityFailed: Bool
    /// Watched series; nil when unknown.
    var series: Int?
    /// Still asked for: the line waits.
    var seriesPending = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            if let handle {
                let at = Text(verbatim: "@").foregroundStyle(.white.opacity(0.4))
                Text("\(at)\(handle)")
                    // TWEAKED: 40/48 in every pose, as the board sets the
                    // sidebar's hero open wide (the token's 56/64 is a page's).
                    .kitFont(.display, size: 40, lineHeight: 48)
                    .foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.isHeader)
            } else {
                GhostLine(.display, size: 40, lineHeight: 48, width: .points(200), bar: 28)
                    .ghostPulse()
            }

            if let identity, !seriesPending {
                FlowLayout(spacing: Spacing.metaGap, lineSpacing: Spacing.s4) {
                    if let since = RelativeDate.memberSince(from: identity.createdAt, now: .now) {
                        MetaItem(text: "Member since \(since)", glyph: .calendar13)
                    }
                    MetaItem(text: Self.episodes(identity.episodesCount), glyph: .eye13, color: .white)
                    if let series {
                        MetaItem(text: String(localized: .heroWatchedSeries(series.formatted())), glyph: .tv13)
                    }
                }
                .accessibilityElement(children: .combine)
            } else {
                // One ghost per fact, so the line wraps where the facts will.
                FlowLayout(spacing: Spacing.metaGap, lineSpacing: Spacing.s4) {
                    GhostLine(.meta, width: .points(150))
                    GhostLine(.meta, width: .points(96))
                    GhostLine(.meta, width: .points(124))
                }
                .ghostPulse(!identityFailed)
            }
        }
    }

    /// "4,812 episodes", as the web's settings hero counts them.
    static func episodes(_ count: Int) -> String {
        count == 0 ? "No episodes yet" : "\(count.formatted()) \(count == 1 ? "episode" : "episodes")"
    }
}
