import Core
import SwiftUI

/// Web Visitor `@tail` `WatchlistBlock` (`sidebar/WatchlistBlock.tsx`):
/// borderless header + 5 overlapping `72 × 108` posters (`-18 pt` overlap with
/// `-6 pt` left cast shadow) or 5 dashed placeholder slots when empty.
struct ProfileVisitorWatchlistSection: View {
    let watchlist: ProfileOverview.Watchlist
    var onOpenWatchlist: () -> Void = {}

    var body: some View {
        let posters = Array(watchlist.posters.prefix(5))

        VStack(alignment: .leading, spacing: Spacing.s16) {
            ProfileSectionHead(
                title: "Watchlist",
                size: .side,
                trailing: {
                    if watchlist.count > 0 {
                        ProfileHeadLink(title: watchlist.count.formatted(), action: onOpenWatchlist)
                    } else {
                        Text("0")
                            .kitFont(.bodySm, weight: .medium)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                    }
                }
            )

            if posters.isEmpty {
                emptyFan
            } else {
                Button(action: onOpenWatchlist) {
                    HStack(spacing: -18) {
                        ForEach(Array(posters.enumerated()), id: \.element.id) { index, poster in
                            Picture(poster.poster, .poster, radius: 8, title: poster.title)
                                .frame(width: 72, height: 108)
                                .posterDropShadow(cornerRadius: 8, opacity: 0.6, radius: 8, x: -6, y: 0)
                                .zIndex(Double(index + 1))
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .contentShape(.rect)
                }
                .buttonStyle(TileButton())
                .accessibilityLabel("Open watchlist, \(watchlist.count) series")
            }
        }
    }

    private var emptyFan: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: -18) {
                ForEach(0..<5, id: \.self) { index in
                    RoundedRectangle(cornerRadius: 8)
                        .fill(Color(.ground))
                        .frame(width: 72, height: 108)
                        .overlay {
                            RoundedRectangle(cornerRadius: 8)
                                .strokeBorder(
                                    .white.opacity(0.12),
                                    style: StrokeStyle(lineWidth: 2, dash: [6, 5])
                                )
                        }
                        .zIndex(Double(index + 1))
                }
            }

            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: .bookmark13, size: 13)
                    .foregroundStyle(.white.opacity(0.6))
                Text("Nothing saved yet.")
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
    }
}
