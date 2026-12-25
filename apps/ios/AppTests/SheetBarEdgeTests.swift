import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// What scrolls under a sheet's bar blurs away: no band stands behind
    /// the title and no line crosses the sheet under it. The system draws
    /// both under a titled bar left to itself; the owner reported it on the
    /// Library (12 Dec), on Settings (19 Dec) and on How it works (25 Dec),
    /// so it's `sheetChrome`'s, held here for sheets of every kind.
    @MainActor
    struct SheetBarEdgeTests {
        enum Sheet: String, CaseIterable { case howItWorks, filter, awards }

        @Test(arguments: Sheet.allCases, [SnapshotWindow.tall, SnapshotWindow.iPhone, SnapshotWindow.closed])
        func noLineCrossesASheetUnderItsBar(_ sheet: Sheet, _ pose: SnapshotWindow.Pose) async throws {
            let label = "\(sheet.rawValue) \(pose.name)"
            let content = try Self.content(sheet)
            let window = try SnapshotWindow.show(
                Color.black.sheet(isPresented: .constant(true)) { content }.environment(DemoServices.model(.signedIn)),
                in: pose,
                systemInsets: pose.systemInsets
            )
            defer {
                window.rootViewController?.dismiss(animated: false)
                window.isHidden = true
            }
            let shown = await SnapshotWindow.frames(until: {
                SnapshotWindow.presentedView(in: window).flatMap(SnapshotWindow.primaryScroll(in:)) != nil
            }, limit: 600)
            try #require(shown, "\(label): no sheet with something to scroll")
            await SnapshotWindow.settle()
            if let presentation = SnapshotWindow.presented(in: window)?.sheetPresentationController, presentation.detents.count > 1 {
                presentation.selectedDetentIdentifier = .large
            }
            let view = try #require(SnapshotWindow.presentedView(in: window))
            await SnapshotWindow.frames(untilStill: { view.layer.presentation()?.frame ?? .null })

            let scroll = try #require(SnapshotWindow.primaryScroll(in: view))
            scroll.setContentOffset(CGPoint(x: 0, y: 200 - scroll.adjustedContentInset.top), animated: false)
            await SnapshotWindow.frames(40)
            let image = SnapshotWindow.draw(window)
            SnapshotPNG.save(image, as: "sheet-edge-\(sheet.rawValue)-\(pose.name)")

            // Down the sheet's margin, where nothing but its ground is drawn.
            let bar = try #require(NavigationBars.deepestStack(in: window, presented: true)?.navigationBar)
            let foot = bar.convert(bar.bounds, to: window).maxY
            let x = Int((view.convert(view.bounds, to: window).minX + Spacing.s12) * image.scale)
            let drawn = try Pixels(image)
            let column = (Int((foot - 12) * image.scale)..<Int((foot + 24) * image.scale)).map { y in
                let (r, g, b) = drawn[x, y]
                return Int(r) + Int(g) + Int(b)
            }
            let step = zip(column, column.dropFirst()).map { abs($1 - $0) }.max() ?? 0
            // The drawing's own grain steps by 9 at most, the system's line by 60.
            #expect(step < 24, "\(label): a line under the bar, a step of \(step)")
        }

        private static func content(_ sheet: Sheet) throws -> AnyView {
            switch sheet {
            case .howItWorks:
                let page = try JSONDecoder().decode(ConnectedApps.self, from: Data(TestPictures.answer("connections/linked").utf8))
                return AnyView(HowItWorksSheet(words: page.howItWorks, cards: page.cards))
            case .filter:
                return AnyView(LibraryFilterSheet(onClose: {}) {
                    LibraryFilterSection(title: "Sort") {
                        ForEach(0..<40, id: \.self) { row in
                            LibraryFilterRow(title: "Row \(row)", selected: false) {}
                        }
                    }
                })
            case .awards:
                let person = try JSONDecoder().decode(PersonPage.self, from: Data(DemoPersonData.cranston.utf8))
                return AnyView(PersonOverlays(page: person, filter: .constant(.all)) {}.sheet(.awards))
            }
        }
    }
}
