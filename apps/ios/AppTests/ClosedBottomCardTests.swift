import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    @MainActor
    struct ClosedBottomCardTests {
        /// iOS can take a touch away mid-swipe (a call, the app switcher) and
        /// the gesture then ends without its `onEnded`: the card goes back.
        /// One the finger let go of stays where the release put it, so a
        /// dismissed card never comes back up on its way out.
        @Test func aDragTakenAwayPutsTheCardBack() {
            let drag = OverlayDrag()
            drag.pull(to: 80)
            drag.gestureStopped(nil)
            #expect(drag.offset == 0)

            drag.pull(to: 120)
            drag.release()
            drag.gestureStopped(nil)
            #expect(drag.offset == 120)
        }

        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.wide])
        func theRemoteKeepsItsTallestAnswer(_ pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let id = WelcomeTile.tulsaKing().seriesId
            let series: Series = try await model.load(.series(id, region: model.welcomeRegion))
            let page = SeriesPage(id: id, region: model.welcomeRegion, model: model)
            let toast = ToastCenter()
            func receive(_ name: String) throws {
                let data = Data(TestPictures.answer("series-me/\(name)").utf8)
                let me = try JSONDecoder().decode(SeriesMe.self, from: data)
                model.seriesStore.receive(id, me: me)
            }
            try receive("new")
            let root = Group {
                if pose.name == "closed" {
                    RemoteCardKeys(series: series, page: page, toast: toast, onOpenHistory: {}, onClose: {}, maxHeight: 630)
                } else {
                    RemotePopoverOverlay(item: RemotePopoverItem(page: page, series: series, anchorFrame: .zero), toast: toast, onOpenHistory: {}, onClose: {})
                }
            }
            let window = try SnapshotWindow.show(root.environment(model), in: pose)
            defer { window.isHidden = true }
            await SnapshotWindow.frames(20)
            let scroll = try #require(window.descendants(UIScrollView.self).first)
            let opening = scroll.bounds.height
            try receive("airing")
            var heights: [CGFloat] = []
            for _ in 0..<30 {
                await SnapshotWindow.frames(1)
                heights.append(try #require(scroll.layer.presentation()).bounds.height)
            }
            let grown = scroll.bounds.height
            #expect(grown > opening + 1, "\(pose) did not grow from \(opening)")
            #expect(heights.contains { $0 > opening + 1 && $0 < grown - 1 }, "\(pose) stepped from \(opening) to \(grown)")
            try receive("new")
            await SnapshotWindow.frames(30)
            #expect(abs(scroll.bounds.height - grown) < 1)
        }

        private func remoteKeys(_ model: AppModel) -> RemoteKeys {
            RemoteKeys(series: .placeholder, page: SeriesPage(id: 1, region: "US", model: model), toast: ToastCenter(), onOpenHistory: {}, onClose: {})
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
                    remoteKeys(model)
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

        @Test func cappedScrollHugsShortContent() {
            let model = DemoServices.model(.signedOut)
            let keys = remoteKeys(model)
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

        @Test func filteringHoldsTheViewportButGivesBackTheDrag() async throws {
            let seen = CappedScrollProbe.Seen()
            let root = CappedScroll(maxHeight: 300, fit: .growing) {
                FilteredContent(seen: seen)
            }
            .recordsSnapshotFrame("filtered-panel")
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { seen.fits == false }))
            seen.filtered = true
            await SnapshotWindow.frames(25)
            let surface = try #require(SnapshotFrames.frames["filtered-panel"])
            #expect(abs(surface.height - 300) < 1)
            #expect(seen.fits == true)
            let scroll = try #require(window.descendants(UIScrollView.self).first)
            #expect(scroll.contentSize.height <= 300)
        }

        private struct FilteredContent: View {
            let seen: CappedScrollProbe.Seen

            var body: some View {
                CappedScrollProbe(height: seen.filtered ? 100 : 2_000, seen: seen)
            }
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

        @Test func closedTightMarkChipFitsCleanlyInsideClosedDuoColumn() {
            let chip = MarkChip(label: "E08", state: .watched, tight: true)
                .fixedSize(horizontal: true, vertical: false)
            let host = UIHostingController(rootView: chip)
            let natural = host.sizeThatFits(in: CGSize(width: 200, height: 60))
            #expect(natural.width <= 62, "Closed Duo tight MarkChip should fit inside 5-up column width (62 pt), got \(natural.width)")
            #expect(natural.height >= 32)
        }
    }
}

/// Reports what a `CappedScroll`'s content reads from its environment.
private struct CappedScrollProbe: View {
    @MainActor
    @Observable final class Seen {
        var filtered = false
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
