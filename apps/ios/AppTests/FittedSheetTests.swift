import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Every fitted sheet (`FittedSheet`) is exactly its content plus its
    /// bar, wherever it shows as a sheet: held tall, and on an iPhone the
    /// landing's decade card. Its content starts right under the bar and its
    /// foot meets the bottom safe area, so nothing scrolls and nothing is
    /// left empty (16 Dec: a constant 66 pt bar left every one 8 short of
    /// the Duo's 74; an iPhone 18 Pro's is 70, so the sheet measures it).
    @MainActor
    struct FittedSheetTests {
        private static let tulsaKing = 153_312

        @Test(arguments: [false, true])
        func aPresentationSettlesEvenWhenUIKitDeclinesItsCompletion(accepted: Bool) async {
            var count = 0
            let controller = SettledController { count += 1 }
            var finish: (@MainActor () -> Void)?
            controller.afterTransition { completion in
                finish = completion
                return accepted
            }
            await SnapshotWindow.frames(2)
            #expect(count == (accepted ? 0 : 1))
            finish?()
            await SnapshotWindow.frames(2)
            #expect(count == 1)
        }

        @Test func aDifferentInlineBarStillMeasuresGrowth() {
            #expect(FittedSheet.height(content: 300, bar: 16) == nil)
            #expect(FittedSheet.height(content: 300, bar: 66) == 366)
            #expect(FittedSheet.height(content: 352, bar: 66) == 418)
        }

        @Test func synopsisOpensAtItsColumnWidth() async throws {
            let pose = SnapshotWindow.sheetPose
            guard pose.name == "tall" else { return }
            func height(_ text: String, at width: CGFloat) -> CGFloat {
                let host = UIHostingController(rootView: SynopsisParagraphs(text: text))
                return host.sizeThatFits(in: CGSize(width: width, height: 500)).height
            }
            // Find the first run that needs a second line at the old width.
            let line = height("i", at: 601)
            var low = 1
            var high = 160
            while high - low > 1 {
                let mid = (high + low) / 2
                if height(String(repeating: "i", count: mid), at: 601) > line { high = mid } else { low = mid }
            }
            let text = String(repeating: "i", count: high)
            try #require(height(text, at: 601) > height(text, at: 605))
            let window = try SnapshotWindow.show(Color.black.sheet(isPresented: .constant(true)) {
                SynopsisSheet(text: text, title: "Synopsis", column: .init(minX: 32, width: 605)) {}
            }, in: pose, systemInsets: pose.systemInsets)
            defer { window.isHidden = true }
            try #require(await SnapshotWindow.frames(until: { Self.geometry(in: window) != nil }))
            await SnapshotWindow.frames(untilStill: { Self.geometry(in: window) })
            let measured = try #require(Self.geometry(in: window))
            let fit = measured.bar + height(text, at: 605) + SynopsisSheet.top + SynopsisSheet.bottom + measured.bottom
            #expect(abs(measured.sheetHeight - fit) <= 1)
        }

        @Test(arguments: ["storyline", "season", "upTo", "decade"])
        func aFittedSheetIsItsContentPlusItsBar(_ sheet: String) async throws {
            let pose = SnapshotWindow.sheetPose
            let window = try SnapshotWindow.show(try Self.root(sheet), in: pose, systemInsets: pose.systemInsets)
            defer { window.isHidden = true }

            let shown = await SnapshotWindow.frames(until: { SnapshotWindow.presentedView(in: window) != nil && Self.geometry(in: window) != nil }, limit: 900)
            try #require(shown, "\(sheet): the sheet never showed its content")
            await SnapshotWindow.frames(untilStill: { Self.geometry(in: window) })
            let measured = try #require(Self.geometry(in: window), "\(sheet): no sheet, bar or content")

            let width = FittedSheet.width(in: pose.size.width, pose: Pose(pose.size))
            #expect(abs(measured.sheetWidth - width) <= 1)
            #expect(abs(measured.contentTop - measured.bar) <= 1, "\(sheet): the content starts \(measured.contentTop) down, under a \(measured.bar) bar")
            let fit = measured.bar + measured.contentHeight + measured.bottom
            #expect(abs(measured.sheetHeight - fit) <= 1, "\(sheet): the sheet is \(measured.sheetHeight), its bar, content and foot \(fit)")
        }

        private static func root(_ sheet: String) throws -> AnyView {
            let series: SeriesSheet? = switch sheet {
            case "storyline": .storyline
            case "season": .season
            case "upTo": .upTo()
            default: nil
            }
            if let series {
                return AnyView(
                    NavigationStack {
                        SeriesScreen(id: tulsaKing).toolbarVisibility(.hidden, for: .navigationBar)
                    }
                    .environment(\.launchOptions, LaunchOptions(openSeries: nil, openSheet: series))
                    .environment(DemoServices.model(.signedIn))
                )
            }
            let item = try JSONDecoder().decode(Landing.LandscapeItem.self, from: Data(decade.utf8))
            return AnyView(
                Color.black
                    .sheet(isPresented: .constant(true)) { DecadeSheet(item: item) {} }
                    .environment(DemoServices.model(.signedOut))
            )
        }

        private struct Geometry: Equatable {
            let sheetWidth: CGFloat
            let sheetHeight: CGFloat
            /// The navigation bar's foot in the sheet: the grabber band and the bar.
            let bar: CGFloat
            let contentTop: CGFloat
            let contentHeight: CGFloat
            let bottom: CGFloat
        }

        private static func geometry(in window: UIWindow) -> Geometry? {
            guard let view = SnapshotWindow.presentedView(in: window),
                  let scroll = view.descendants(UIScrollView.self).first, scroll.contentSize.height > 0,
                  let bar = view.descendants(UINavigationBar.self).first(where: { !$0.isHidden }) else { return nil }
            return Geometry(
                sheetWidth: view.bounds.width,
                sheetHeight: view.bounds.height,
                bar: bar.convert(bar.bounds, to: view).maxY,
                contentTop: scroll.convert(CGPoint.zero, to: view).y,
                contentHeight: scroll.contentSize.height,
                bottom: view.safeAreaInsets.bottom
            )
        }

        static let decade = """
        {"backdrop":"","bar":100,"cell":{"height":50,"left":0,"top":0,"votesLine":true,"width":50},"id":1399,"kicker":"2011 · Drama","meta":[],"reason":"The most-rated series of the decade, by a wide margin.","seasons":"8 seasons","title":"Game of Thrones","votes":"24,000"}
        """
    }
}
