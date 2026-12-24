import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The capsule styles stand level beside each other at every size, at the
/// token's height by default and as one at a larger or smaller type size.
@MainActor
struct CapsuleSizeTests {
    @Test func homeCapsulesAreUniform44pt() {
        #expect(CapsuleSize.sm.height == 44)
        #expect(CapsuleSize.sm.height == CapsuleSize.md.height)
    }

    @Test(arguments: [CapsuleSize.lg, .md, .sm, .xs], [DynamicTypeSize.medium, .large, .xxLarge, .accessibility2])
    func primaryBorderedAndGlassCapsulesMatchHeight(_ size: CapsuleSize, _ typeSize: DynamicTypeSize) {
        let button = Button {} label: { CapsuleLabel(verbatim: "Watchlist", glyph: .bookmark20, size: size) }
        let primary = Self.height(button.buttonStyle(.primaryCapsule(size, leadingIcon: true, fullWidth: false)), at: typeSize)
        let bordered = Self.height(button.buttonStyle(.borderedCapsule(size, leadingIcon: true)), at: typeSize)
        let glass = Self.height(button.buttonStyle(.glassCapsule(size, leadingIcon: true, fullWidth: false)), at: typeSize)

        #expect(abs(primary - bordered) <= 0.5, "primary \(primary) != bordered \(bordered)")
        #expect(abs(primary - glass) <= 0.5, "primary \(primary) != glass \(glass)")
        if typeSize == .large {
            #expect(abs(primary - size.height) < 0.5, "\(primary), not the size's \(size.height)")
        }
    }

    private static func height(_ view: some View, at typeSize: DynamicTypeSize) -> CGFloat {
        UIHostingController(rootView: view.environment(\.dynamicTypeSize, typeSize))
            .sizeThatFits(in: CGSize(width: 400, height: 200)).height
    }
}

extension WindowSuites {
    /// What to binge's result: its two buttons are one size, on the
    /// watchlist or off it, and stand beside each other in the card closed
    /// on the Duo (19 Dec).
    @MainActor
    struct PickResultButtonsTests {
        @Test(arguments: [false, true])
        func theTwoButtonsShareOneSize(onWatchlist: Bool) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            await model.homeViewer.load(model: model)
            let seriesID = onWatchlist ? try #require(model.homeViewer.watchlistIds.first) : -999_999
            // As `PickResult` draws them: at their ideal width, not the offered one.
            let pair = EqualColumns(spacing: Spacing.s8) {
                WatchlistCapsule(seriesID: seriesID, title: "Test", fullWidth: true)
                    .recordsSnapshotFrame("pick-watchlist")
                Button {} label: {
                    CapsuleLabel(title: .rollAgain, glyph: .variantDice16)
                }
                .buttonStyle(.borderedCapsule(minWidth: WatchlistCapsule.smMinWidth, fullWidth: true))
                .recordsSnapshotFrame("pick-again")
            }
            .fixedSize()
            .environment(model)

            let window = try SnapshotWindow.show(pair, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["pick-again"] != nil }, limit: 120))
            await SnapshotWindow.settle()
            let first = try #require(SnapshotFrames.frames["pick-watchlist"])
            let second = try #require(SnapshotFrames.frames["pick-again"])

            #expect(abs(first.width - second.width) < 0.5 && abs(first.height - second.height) < 0.5, "\(first.size) and \(second.size)")
            #expect(first.width >= WatchlistCapsule.smMinWidth - 0.5, "\(first.width) wide")
            #expect(abs(first.height - CapsuleSize.sm.height) < 0.5, "\(first.height) high")
            #expect(second.maxX - first.minX <= 318 - 2 * Spacing.s16, "too wide: \(second.maxX - first.minX)")
        }
    }
}
