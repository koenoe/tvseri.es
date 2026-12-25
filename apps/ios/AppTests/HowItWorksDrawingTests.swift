import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// How it works' drawing top to bottom, as every pose shows it.
    @MainActor
    struct HowItWorksDrawingTests {
        private let geometry = HowItWorksGeometry.down

        /// Each label is drawn in its own place, around its arrow (owner,
        /// 25 Dec: they stood half their text to the right, "decrypt" through
        /// its zone's edge).
        @Test func eachLabelIsDrawnAroundItsArrow() async throws {
            let words = try Self.words()
            // Roomier than the drawing: on a Duo the window keeps its side bar's inset.
            let size = CGSize(width: geometry.bounds.width + 200, height: geometry.bounds.height + 200)
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let window = SnapshotWindow.showBare(
                HowItWorksParts(geometry: geometry, layout: words.down, logos: [:])
                    .recordsSnapshotFrame("how-it-works-parts")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color(.ground)),
                size: size,
                in: scene
            )
            defer { window.isHidden = true }
            // Built in step by step, the last label within a second.
            try await Task.sleep(for: .seconds(1.2))
            await SnapshotWindow.settle()
            let image = SnapshotWindow.draw(window)
            SnapshotPNG.save(image, as: "how-it-works-down")
            let drawn = try Pixels(image)
            let place = try #require(SnapshotFrames.frames["how-it-works-parts"])
            func brightness(_ x: CGFloat, _ y: CGFloat) -> Int {
                let (r, g, b) = drawn[Int((x - geometry.bounds.minX + place.minX) * image.scale), Int((y - geometry.bounds.minY + place.minY) * image.scale)]
                return Int(r) + Int(g) + Int(b)
            }

            #expect(words.down.pills.count == geometry.pills.count)
            for (pill, label) in zip(geometry.pills, words.down.pills) {
                let name = label.lines.joined(separator: " ")
                // Across the middle of its first line, just inside and just
                // outside each end: the label's dark ground, then the zone's
                // lighter one.
                let y = pill.y + 10
                for (inside, outside) in [(pill.x + 2, pill.x - 3), (pill.x + pill.width - 2, pill.x + pill.width + 3)] {
                    #expect(brightness(inside, y) + 12 < brightness(outside, y), "\(name): its end isn't at \(inside)")
                }
                // Its words as far from one end as from the other.
                let lit = stride(from: pill.x + 1, to: pill.x + pill.width - 1, by: 0.5).filter { x in
                    stride(from: pill.y + 4, to: pill.y + CGFloat(label.lines.count) * 16, by: 0.5).contains { brightness(x, $0) > 240 }
                }
                let first = try #require(lit.first, "\(name): no words"), last = try #require(lit.last)
                #expect(abs((first + last) / 2 - pill.centre) < 1.5, "\(name): its words are centred on \((first + last) / 2), its arrow on \(pill.centre)")
                // And the same room beside them in every label.
                #expect(abs(first - pill.x - 8) < 2.5, "\(name): \(first - pill.x) beside its words")
            }
        }

        /// The boxes stand as far from their zone's foot as from its sides
        /// (owner, 25 Dec: "equal spacing").
        @Test func theBoxesStandAsFarFromTheFootAsFromTheSides() throws {
            let words = try Self.words()
            var boxes = zip(geometry.nodes, words.down.nodes).map { box, node in
                CGRect(x: box.x, y: box.y, width: box.width, height: 42 + CGFloat(node.lines.count) * 16)
            }
            boxes.append(CGRect(x: geometry.service.x, y: geometry.service.y, width: geometry.service.width, height: 114))
            for zone in geometry.zones {
                let own = boxes.filter { zone.contains($0) }
                #expect(zone.maxY - (own.map(\.maxY).max() ?? 0) == 14)
                #expect(own.allSatisfy { $0.minX - zone.minX >= 14 && zone.maxX - $0.maxX >= 14 })
            }
            #expect(geometry.zones.flatMap { zone in boxes.filter { zone.contains($0) } }.count == boxes.count)
        }

        private static func words() throws -> HowItWorks {
            try JSONDecoder().decode(ConnectedApps.self, from: Data(TestPictures.answer("connections/linked").utf8)).howItWorks
        }
    }
}
