import Core
import SwiftUI

nonisolated struct WelcomeProfileRailFrameKey: PreferenceKey {
    static let defaultValue: CGRect = .null

    static func reduce(value: inout CGRect, nextValue: () -> CGRect) {
        let next = nextValue()
        if !next.isNull { value = next }
    }
}

/// Compact horizontal poster rail shared by Step 4 (Username live preview) and
/// Step 5 (History "On your profile so far").
struct WelcomeProfileRail: View {
    let tiles: [WelcomeTile]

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
            .background {
                GeometryReader { proxy in
                    Color.clear.preference(
                        key: WelcomeProfileRailFrameKey.self,
                        value: proxy.frame(in: .global)
                    )
                }
            }
        }
    }
}
