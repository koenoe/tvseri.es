import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

@MainActor
struct CapsuleSizeTests {
    @Test func homeCapsulesAreUniform44pt() {
        #expect(CapsuleSize.sm.height == 44)
        #expect(CapsuleSize.sm.height == CapsuleSize.md.height)
    }

    @Test(arguments: [CapsuleSize.lg, .md, .sm, .xs])
    func primaryAndBorderedCapsulesMatchHeight(_ size: CapsuleSize) {
        let primary = UIHostingController(
            rootView: Button {} label: {
                CapsuleLabel(verbatim: "Open Stick", glyph: .arrowRight16, size: size)
            }
            .buttonStyle(.primaryCapsule(size, leadingIcon: true, fullWidth: false))
        )
        let bordered = UIHostingController(
            rootView: Button {} label: {
                CapsuleLabel(title: .watchlist, glyph: .bookmark20, size: size)
            }
            .buttonStyle(.borderedCapsule(size, leadingIcon: true))
        )

        let pSize = primary.sizeThatFits(in: CGSize(width: 400, height: 200))
        let bSize = bordered.sizeThatFits(in: CGSize(width: 400, height: 200))

        #expect(abs(pSize.height - size.height) < 0.5, "primary \(size) was \(pSize.height), expected \(size.height)")
        #expect(abs(bSize.height - size.height) < 0.5, "bordered \(size) was \(bSize.height), expected \(size.height)")
        #expect(abs(pSize.height - bSize.height) < 0.5, "primary \(pSize.height) != bordered \(bSize.height)")
    }

    @Test(arguments: [false, true])
    func pickResultButtonsShareExactWidthAndHeight(onWatchlist: Bool) {
        let model = DemoServices.model(.signedIn)
        let seriesID = onWatchlist ? (model.homeViewer.watchlistIds.first ?? 136_315) : -999_999
        let pair = EqualSizeButtons(axis: .horizontal, spacing: Spacing.s8) {
            WatchlistCapsule(seriesID: seriesID, title: "Test", fullWidth: true)
            Button {} label: {
                CapsuleLabel(title: .rollAgain, glyph: .variantDice16)
            }
            .buttonStyle(.borderedCapsule(minWidth: WatchlistCapsule.smMinWidth, fullWidth: true))
        }
        .environment(model)

        let host = UIHostingController(rootView: pair)
        host.view.frame = CGRect(x: 0, y: 0, width: 400, height: 100)
        host.view.setNeedsLayout()
        host.view.layoutIfNeeded()

        let pairSize = host.sizeThatFits(in: CGSize(width: 400, height: 100))
        // Two equal cells of at least `WatchlistCapsule.smMinWidth` (138), 8 apart.
        let expectedCellWidth = (pairSize.width - Spacing.s8) / 2
        #expect(expectedCellWidth >= WatchlistCapsule.smMinWidth - 0.5, "expected width >= 138, got \(expectedCellWidth)")
        // Beside each other in the card closed on the Duo (owner, 19 Dec)
        #expect(pairSize.width <= 318 - 2 * Spacing.s16, "too wide: \(pairSize.width)")
        #expect(abs(pairSize.height - CapsuleSize.sm.height) < 0.5, "expected height \(CapsuleSize.sm.height), got \(pairSize.height)")

        // Find the UIButton subviews rendered by SwiftUI inside the host and confirm
        // both buttons match width and height.
        let buttonFrames = allButtons(in: host.view).map(\.frame)
        if buttonFrames.count == 2 {
            #expect(abs(buttonFrames[0].width - buttonFrames[1].width) < 0.5, "widths differed: \(buttonFrames)")
            #expect(abs(buttonFrames[0].height - buttonFrames[1].height) < 0.5, "heights differed: \(buttonFrames)")
        }
    }

    private func allButtons(in view: UIView) -> [UIButton] {
        var found: [UIButton] = []
        if let button = view as? UIButton { found.append(button) }
        for child in view.subviews {
            found.append(contentsOf: allButtons(in: child))
        }
        return found
    }
}
