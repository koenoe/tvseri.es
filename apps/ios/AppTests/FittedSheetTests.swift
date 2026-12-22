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
        struct Case: CustomTestStringConvertible, Sendable {
            let sheet: String
            let pose: String
            var testDescription: String { "\(sheet) \(pose)" }
        }

        private static let iPhone = SnapshotWindow.Pose(name: "iphone", size: CGSize(width: 402, height: 874), bar: 0)
        private static let tops: [String: CGFloat] = ["tall": 84, "iphone": 62]
        private static let tulsaKing = 153_312

        @Test(arguments: [
            Case(sheet: "storyline", pose: "tall"),
            Case(sheet: "season", pose: "tall"),
            Case(sheet: "upTo", pose: "tall"),
            Case(sheet: "decade", pose: "tall"),
            Case(sheet: "decade", pose: "iphone"),
        ])
        func aFittedSheetIsItsContentPlusItsBar(_ fitted: Case) async throws {
            let pose = fitted.pose == "iphone" ? Self.iPhone : SnapshotWindow.tall
            SnapshotFrames.frames = [:]
            SnapshotFrames.clearMounted()
            let insets = UIEdgeInsets(top: Self.tops[pose.name] ?? 0, left: 0, bottom: 0, right: 0)
            let window = try SnapshotWindow.show(try Self.root(fitted.sheet), in: pose, systemInsets: insets)
            defer { window.isHidden = true }

            let shown = await SnapshotWindow.frames(until: { Self.sheetView(in: window) != nil && SnapshotFrames.frames["fitted-sheet-content"] != nil }, limit: 900)
            try #require(shown, "\(fitted.testDescription): the sheet never showed its content")
            await SnapshotWindow.frames(untilStill: { Self.geometry(in: window) })
            let measured = try #require(Self.geometry(in: window), "\(fitted.testDescription): no sheet, bar or content")

            // The Duo's bar is the most there is: a sheet growing a large
            // title's band would pass the fit and still be wrong.
            #expect(measured.bar <= FittedSheet.barEstimate + 0.5, "\(fitted.testDescription): a \(measured.bar) bar, past the Duo's \(FittedSheet.barEstimate)")
            #expect(abs(measured.contentTop - measured.bar) <= 1, "\(fitted.testDescription): the content starts \(measured.contentTop) down, under a \(measured.bar) bar")
            let fit = measured.bar + measured.contentHeight + measured.bottom
            #expect(abs(measured.sheetHeight - fit) <= 1, "\(fitted.testDescription): the sheet is \(measured.sheetHeight), its bar, content and foot \(fit)")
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
            let sheetHeight: CGFloat
            /// The navigation bar's foot in the sheet: the grabber band and the bar.
            let bar: CGFloat
            let contentTop: CGFloat
            let contentHeight: CGFloat
            let bottom: CGFloat
        }

        private static func geometry(in window: UIWindow) -> Geometry? {
            guard let view = sheetView(in: window),
                  let content = SnapshotFrames.frames["fitted-sheet-content"],
                  let bar = navigationBar(in: view) else { return nil }
            // In the sheet's own space: a presented sheet can carry a scale
            // (an iPhone 18 Pro's does), which the window's space includes.
            let inSheet = view.convert(content, from: window)
            return Geometry(
                sheetHeight: view.bounds.height,
                bar: bar.convert(bar.bounds, to: view).maxY,
                contentTop: inSheet.minY,
                contentHeight: inSheet.height,
                bottom: view.safeAreaInsets.bottom
            )
        }

        private static func sheetView(in window: UIWindow) -> UIView? {
            var top = window.rootViewController?.presentedViewController
            while let next = top?.presentedViewController { top = next }
            guard let view = top?.viewIfLoaded, view.window != nil else { return nil }
            return view
        }

        private static func navigationBar(in view: UIView) -> UINavigationBar? {
            var stack = [view]
            while let next = stack.popLast() {
                if let bar = next as? UINavigationBar, !bar.isHidden { return bar }
                stack.append(contentsOf: next.subviews)
            }
            return nil
        }

        private static let decade = """
        {"backdrop":"","bar":100,"cell":{"height":50,"left":0,"top":0,"votesLine":true,"width":50},"id":1399,"kicker":"2011 · Drama","meta":[],"reason":"The most-rated series of the decade, by a wide margin.","seasons":"8 seasons","title":"Game of Thrones","votes":"24,000"}
        """
    }
}
