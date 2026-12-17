import Core
import SwiftUI

/// Lightweight non-observable scroll guard shared with `WelcomeCover` so
/// horizontal rail drags never trigger step-swipe navigation, without any
/// `GeometryReader` or per-frame preference-key loop.
@MainActor
final class WelcomeRailScrollGuard {
    private var isScrolling = false
    private var lastEndedAt: ContinuousClock.Instant?

    func phaseChanged(_ phase: ScrollPhase) {
        if phase == .idle {
            isScrolling = false
            lastEndedAt = .now
        } else {
            isScrolling = true
        }
    }

    var shouldBlockSwipe: Bool {
        if isScrolling { return true }
        if let lastEndedAt, lastEndedAt.duration(to: .now) < .milliseconds(250) {
            return true
        }
        return false
    }
}

extension EnvironmentValues {
    @Entry var welcomeRailScrollGuard: WelcomeRailScrollGuard?
}

/// Compact horizontal poster rail shared by Step 4 (Username live preview) and
/// Step 5 (History "On your profile so far").
struct WelcomeProfileRail: View {
    struct Tile: Identifiable {
        let id: Int
        let poster: String?
        let title: String
    }

    let tiles: [Tile]

    init(tiles: [WelcomeTile]) {
        self.tiles = tiles.map { Tile(id: $0.seriesId, poster: $0.poster, title: $0.title) }
    }

    /// The connect step's "Brought in"
    init(broughtIn: [WelcomeHistory.BroughtIn.Tile]) {
        tiles = broughtIn.map { Tile(id: $0.seriesId, poster: $0.poster, title: $0.title) }
    }

    @Environment(\.welcomeRailScrollGuard) private var railGuard

    var body: some View {
        if !tiles.isEmpty {
            ScrollView(.horizontal) {
                HStack(spacing: Spacing.s8) {
                    ForEach(tiles.prefix(12)) { tile in
                        Picture(tile.poster ?? "", .poster, radius: 8, title: tile.title)
                            .frame(width: 56, height: 84)
                    }
                }
            }
            .scrollIndicators(.hidden)
            .onScrollPhaseChange { _, phase in
                railGuard?.phaseChanged(phase)
            }
        }
    }
}
