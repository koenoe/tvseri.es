import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct ClosedBottomCardTests {
        @Test func cappedHeightLayoutHugsShortContentWithoutExpanding() {
            let layout = CappedHeightLayout(maxHeight: 600) {
                VStack(spacing: 0) {
                    Color.clear.frame(height: 52)
                    Text("A four-line synopsis that should hug its own height cleanly instead of stretching to 600 pt.")
                        .kitFont(.body)
                        .padding(20)
                }
                .frame(maxWidth: .infinity)
            }

            let host = UIHostingController(rootView: layout)
            let size = host.sizeThatFits(in: CGSize(width: 384, height: 678))

            #expect(size.height > 100 && size.height < 260, "Expected hugged height < 260, got \(size.height)")
        }

        @Test func cappedHeightLayoutCapsOversizedContentAtMaxHeight() {
            let layout = CappedHeightLayout(maxHeight: 300) {
                Color.clear.frame(height: 900)
            }

            let host = UIHostingController(rootView: layout)
            let size = host.sizeThatFits(in: CGSize(width: 384, height: 678))

            #expect(abs(size.height - 300) < 0.5, "Expected capped height 300, got \(size.height)")
        }

        /// The closed card's height is its content's, capped at the card's
        /// `maxHeight`: the Remote and a long synopsis, below and above the cap.
        @Test(arguments: [false, true])
        func closedCardIsItsContentHeightCappedAtMaxHeight(synopsis: Bool) {
            let model = DemoServices.model(.signedOut)
            let content = VStack(spacing: 0) {
                Color.clear.frame(height: 48)
                if synopsis {
                    Text(String(repeating: "A synopsis long enough to run past the card's cap. ", count: 40))
                        .kitFont(.synopsis)
                        .padding(20)
                } else {
                    RemoteKeys()
                        .padding(.horizontal, Spacing.s16)
                        .padding(.bottom, Spacing.s16)
                        .environment(\.remoteDensity, .compactSheet)
                }
            }
            .frame(maxWidth: .infinity)
            .environment(model)
            let width: CGFloat = 450
            let natural = UIHostingController(rootView: content)
                .sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude)).height

            for maxHeight in [natural + 200, natural / 2] {
                let card = CappedHeightLayout(maxHeight: maxHeight) { content }
                let size = UIHostingController(rootView: card).sizeThatFits(in: CGSize(width: width, height: 678))
                #expect(abs(size.height - min(natural, maxHeight)) < 0.5, "cap \(maxHeight): \(size.height), content \(natural)")
            }
        }

        @Test func remoteCardHugsKeysInsteadOfFillingScreen() {
            let model = DemoServices.model(.signedOut)
            let card = CappedHeightLayout(maxHeight: 620) {
                VStack(spacing: 0) {
                    Color.clear.frame(height: 48)
                    RemoteKeys()
                        .padding(.horizontal, Spacing.s16)
                        .padding(.bottom, Spacing.s16)
                        .environment(\.remoteDensity, .compactSheet)
                }
                .frame(maxWidth: .infinity)
            }
            .environment(model)

            let host = UIHostingController(rootView: card)
            let size = host.sizeThatFits(in: CGSize(width: 384, height: 678))

            #expect(size.height > 220 && size.height < 340, "Expected hugged Remote height < 340, got \(size.height)")
        }

        @Test func cappedScrollHugsShortContent() {
            let model = DemoServices.model(.signedOut)
            let keys = RemoteKeys()
                .padding(.horizontal, Spacing.s16)
                .padding(.top, Spacing.s4)
                .padding(.bottom, Spacing.s16)
                .environment(\.remoteDensity, .compactSheet)
            let card = CappedHeightLayout(maxHeight: 620) {
                VStack(spacing: 0) {
                    Color.clear.frame(height: 65)
                    CappedScroll(maxHeight: 548) {
                        keys
                    }
                }
            }
            .environment(model)

            let host = UIHostingController(rootView: card)
            let size = host.sizeThatFits(in: CGSize(width: 384, height: 678))

            #expect(size.height > 240 && size.height < 360, "Expected CappedScroll Remote card < 360, got \(size.height)")
        }

        @Test func cappedScrollCapsTallContentAtMaxHeight() {
            let scroll = CappedScroll(maxHeight: 300) {
                Color.clear.frame(height: 900)
            }

            let host = UIHostingController(rootView: scroll)
            let size = host.sizeThatFits(in: CGSize(width: 384, height: 678))

            #expect(abs(size.height - 300) < 0.5, "Expected capped height 300, got \(size.height)")
        }

        /// While its content fits, a `CappedScroll` doesn't scroll, so a closed
        /// card's swipe-down reaches its content (`cappedScrollFits`), but the
        /// content's own scrollers (season tabs) keep scrolling. Past its cap it
        /// scrolls, and the swipe-down leaves the content alone.
        @Test(arguments: [(CGFloat(120), true), (CGFloat(900), false)])
        func cappedScrollSaysWhenItFitsAndKeepsNestedScrollersOn(height: CGFloat, fits: Bool) async throws {
            let seen = CappedScrollProbe.Seen()
            let root = CappedScroll(maxHeight: 300) {
                CappedScrollProbe(height: height, seen: seen)
            }
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            window.layoutIfNeeded()
            try await Task.sleep(for: .milliseconds(300))

            #expect(seen.fits == fits)
            #expect(seen.nestedScrollEnabled == true)
        }

        @Test func watchHistoryOverlayAvoidsNestedNavigationController() {
            let model = DemoServices.model(.signedOut)
            let page = SeriesPage(id: DemoRecordedSeries.stickID, region: "US", model: model)
            let sheet = WatchHistorySheet(
                page: page,
                series: .placeholder,
                toast: ToastCenter(),
                asSheet: false,
                onClose: {}
            )
            .environment(model)

            let host = UIHostingController(rootView: sheet)
            let size = host.sizeThatFits(in: CGSize(width: 384, height: 650))
            host.view.frame = CGRect(origin: .zero, size: CGSize(width: 384, height: 650))
            host.view.setNeedsLayout()
            host.view.layoutIfNeeded()

            #expect(size.height > 100)
            #expect(!hasNavigationController(in: host), "WatchHistorySheet(asSheet: false) must not nest a NavigationStack")
        }

        @Test(arguments: [true, false])
        func continueWatchingGhostMeasuresCleanly(wide: Bool) throws {
            let ghost = ContinueWatchingGhost(data: try #require(HomeMe.placeholderFull.continueWatching))
                .environment(\.kitWide, wide)
                .environment(\.leadingPane, wide ? 440 : nil)
            let host = UIHostingController(rootView: ghost)
            let width: CGFloat = wide ? 885 : 336
            let size = host.sizeThatFits(in: CGSize(width: width, height: 900))
            #expect(size.height >= (wide ? 420 : 500), "ContinueWatchingGhost unexpectedly collapsed to \(size.height)")
        }

        @Test func remotePopoverPlacementAnchorsToolbarToTrailingEdge() {
            let container = CGRect(x: 0, y: 0, width: 900, height: 800)
            let toolbarButton = CGRect(x: 912, y: 340, width: 36, height: 36)
            let placement = RemotePopoverPlacement.resolve(
                container: container,
                anchorFrame: toolbarButton,
                cardWidth: 336,
                cardHeight: 280
            )

            #expect(placement.cardOrigin.x == container.width - 336 - Spacing.s12)
            #expect(placement.anchor.x == 1)
            #expect(placement.pull.width >= 24)
        }

        @Test func remotePopoverPlacementOpensBelowInContentButtonAndTargetsCenter() {
            let container = CGRect(x: 0, y: 0, width: 951, height: 840)
            let cardButton = CGRect(x: 410, y: 180, width: 32, height: 32)
            let cardWidth: CGFloat = 336
            let cardHeight: CGFloat = 240
            let placement = RemotePopoverPlacement.resolve(
                container: container,
                anchorFrame: cardButton,
                cardWidth: cardWidth,
                cardHeight: cardHeight
            )

            #expect(placement.cardOrigin.y == cardButton.maxY + Spacing.s8)
            #expect(placement.cardOrigin.x == cardButton.maxX - cardWidth)
            let morphX = placement.cardOrigin.x + cardWidth * placement.anchor.x + placement.pull.width
            let morphY = placement.cardOrigin.y + cardHeight * placement.anchor.y + placement.pull.height
            #expect(abs(morphX - cardButton.midX) <= 1)
            #expect(abs(morphY - cardButton.midY) <= 1)
        }

        @Test func remotePopoverPlacementFlipsAboveWhenNearBottomAndClampsLeftEdge() {
            let container = CGRect(x: 0, y: 0, width: 678, height: 466)
            let lowLeftButton = CGRect(x: 40, y: 410, width: 32, height: 32)
            let placement = RemotePopoverPlacement.resolve(
                container: container,
                anchorFrame: lowLeftButton,
                cardWidth: 336,
                cardHeight: 240
            )

            #expect(placement.cardOrigin.x >= Spacing.s12)
            #expect(placement.cardOrigin.y >= Spacing.s12)
            #expect(placement.cardOrigin.y < lowLeftButton.minY)
        }

        @Test func searchOverlayLayoutPinsDirectlyAboveKeyboardAndBottomBezelAcrossPoses() {
            let wideContainer = CGRect(x: 0, y: 0, width: 951, height: 669)
            let wideKeyboard = CGRect(x: 0, y: 400, width: 951, height: 269)
            let wideWithKeyboard = SearchOverlayLayout.resolve(
                container: wideContainer,
                safeArea: EdgeInsets(top: 24, leading: 0, bottom: 20, trailing: 66),
                keyboardOverlap: KeyboardFrame.overlap(wideKeyboard, in: wideContainer),
                pose: .wide,
                kitWide: true,
                leadingPane: 423,
                leadingBarInset: 0,
                trailingBarInset: 66
            )
            #expect(wideWithKeyboard.keyboardVisible)
            #expect(wideWithKeyboard.bottom == 269 + Spacing.s8)
            #expect(wideWithKeyboard.leading == Spacing.page + 423 + Spacing.foldGap + Spacing.s8)
            #expect(wideWithKeyboard.trailing == 66 + Spacing.s8)

            let wideWithoutKeyboard = SearchOverlayLayout.resolve(
                container: wideContainer,
                safeArea: EdgeInsets(top: 24, leading: 0, bottom: 20, trailing: 66),
                keyboardOverlap: 0,
                pose: .wide,
                kitWide: true,
                leadingPane: 423,
                leadingBarInset: 0,
                trailingBarInset: 66
            )
            #expect(!wideWithoutKeyboard.keyboardVisible)
            #expect(wideWithoutKeyboard.bottom == Spacing.s8)

            let rotatedWide = SearchOverlayLayout.resolve(
                container: wideContainer,
                safeArea: EdgeInsets(top: 24, leading: 66, bottom: 20, trailing: 0),
                keyboardOverlap: 0,
                pose: .wide,
                kitWide: true,
                leadingPane: 423,
                leadingBarInset: 66,
                trailingBarInset: 0
            )
            #expect(rotatedWide.leading == 66 + Spacing.page + 423 + Spacing.foldGap + Spacing.s8)
            #expect(rotatedWide.trailing == Spacing.s8)

            let closedContainer = CGRect(x: 0, y: 0, width: 466, height: 678)
            let closedKeyboard = CGRect(x: 0, y: 390, width: 466, height: 288)
            let closedWithKeyboard = SearchOverlayLayout.resolve(
                container: closedContainer,
                safeArea: EdgeInsets(top: 50, leading: 0, bottom: 34, trailing: 84),
                keyboardOverlap: KeyboardFrame.overlap(closedKeyboard, in: closedContainer),
                pose: .closed,
                kitWide: false,
                leadingPane: nil,
                leadingBarInset: 0,
                trailingBarInset: 84
            )
            #expect(closedWithKeyboard.keyboardVisible)
            #expect(closedWithKeyboard.leading == Spacing.s8)
            #expect(closedWithKeyboard.trailing == Spacing.s8)
            #expect(closedWithKeyboard.bottom == 288 + Spacing.s8)

            let closedWithoutKeyboard = SearchOverlayLayout.resolve(
                container: closedContainer,
                safeArea: EdgeInsets(top: 50, leading: 0, bottom: 34, trailing: 84),
                keyboardOverlap: 0,
                pose: .closed,
                kitWide: false,
                leadingPane: nil,
                leadingBarInset: 0,
                trailingBarInset: 84
            )
            #expect(!closedWithoutKeyboard.keyboardVisible)
            #expect(closedWithoutKeyboard.bottom == Spacing.s8)
            #expect(closedWithoutKeyboard.trailing == 84 + Spacing.s8)

            let tallContainer = CGRect(x: 0, y: 0, width: 669, height: 951)
            let tallWithoutKeyboard = SearchOverlayLayout.resolve(
                container: tallContainer,
                safeArea: EdgeInsets(top: 24, leading: 0, bottom: 34, trailing: 0),
                keyboardOverlap: 0,
                pose: .tall,
                kitWide: false,
                leadingPane: nil,
                leadingBarInset: 0,
                trailingBarInset: 0
            )
            #expect(tallWithoutKeyboard.bottom == 34)
            #expect(tallWithoutKeyboard.leading == Spacing.s8)
            #expect(tallWithoutKeyboard.trailing == Spacing.s8)
        }

        @Test func closedTightMarkChipFitsCleanlyInsideClosedDuoColumn() {
            let chip = MarkChip(label: "E08", state: .watched, tight: true)
                .fixedSize(horizontal: true, vertical: false)
            let host = UIHostingController(rootView: chip)
            let natural = host.sizeThatFits(in: CGSize(width: 200, height: 60))
            #expect(natural.width <= 62, "Closed Duo tight MarkChip should fit inside 5-up column width (62 pt), got \(natural.width)")
            #expect(natural.height >= 32)
        }

        @Test func continueWatchingProfileGhostMatchesLoadedButtonSize() {
            let bounds = CGSize(width: 400, height: 100)
            for count: Int? in [nil, 12] {
                let loaded = UIHostingController(
                    rootView: Button {} label: { ContinueWatchingProfileLabel(count: count) }
                        .buttonStyle(.borderedCapsule(.sm))
                )
                let ghost = UIHostingController(rootView: ContinueWatchingProfileGhost(showCount: count != nil))
                let loadedSize = loaded.sizeThatFits(in: bounds)
                let ghostSize = ghost.sizeThatFits(in: bounds)

                #expect(abs(loadedSize.width - ghostSize.width) < 0.5, "width \(ghostSize.width) != \(loadedSize.width)")
                #expect(abs(loadedSize.height - ghostSize.height) < 0.5, "height \(ghostSize.height) != \(loadedSize.height)")
            }
        }

        private func hasNavigationController(in controller: UIViewController) -> Bool {
            if controller is UINavigationController { return true }
            return controller.children.contains(where: hasNavigationController(in:))
        }
    }
}

/// Reports what a `CappedScroll`'s content reads from its environment.
private struct CappedScrollProbe: View {
    @MainActor
    final class Seen {
        var fits: Bool?
        var nestedScrollEnabled: Bool?
    }

    let height: CGFloat
    let seen: Seen

    @Environment(\.cappedScrollFits) private var fits
    @Environment(\.isScrollEnabled) private var scrollEnabled

    var body: some View {
        Color.clear
            .frame(height: height)
            .onChange(of: fits, initial: true) { _, value in seen.fits = value }
            .onChange(of: scrollEnabled, initial: true) { _, value in seen.nestedScrollEnabled = value }
    }
}
