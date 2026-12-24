import Core
import SwiftUI
import Testing
@testable import tvseries

/// Held tall, scrolled down to a season's episodes, then turned open wide
/// (11 Dec: the page came back at its hero): the row being read stays as far
/// under the page's top as it was, or higher where it would leave the
/// shorter screen, whatever order the page lays its new rows out in.
@MainActor
struct ReadingPlaceTests {
    /// The page: it keeps its offset through a turn, then moves where the
    /// reading place sends it and reports that back, as a scroll view does.
    @MainActor
    private final class Page {
        let place = ReadingPlace()
        private(set) var viewport: ReadingPlace.Viewport

        init(_ viewport: ReadingPlace.Viewport) {
            self.viewport = viewport
            place.scrollTo = { [unowned self] y in
                var next = self.viewport
                next.visible.origin.y = y
                move(to: next)
            }
        }

        func move(to next: ReadingPlace.Viewport) {
            let old = viewport
            viewport = next
            place.scrolled(from: old, to: next)
        }
    }

    /// The episodes under a hero `hero` tall, `columns` a row.
    private static func rows(_ count: Int, width: CGFloat, columns: Int, hero: CGFloat, height: CGFloat) -> [Episode.Ref: CGRect] {
        let tile = width / CGFloat(columns)
        return Dictionary(uniqueKeysWithValues: (0..<count).map { index in
            let y = hero + CGFloat(index / columns) * (height + 16)
            return (Episode.Ref(seasonNumber: 1, episodeNumber: index + 1), CGRect(x: CGFloat(index % columns) * tile, y: y, width: tile - 12, height: height))
        })
    }

    private static func viewport(_ size: CGSize, top: CGFloat, content: CGFloat, insets: EdgeInsets) -> ReadingPlace.Viewport {
        .init(visible: CGRect(origin: CGPoint(x: 0, y: top), size: size), contentWidth: size.width, contentHeight: content, insets: insets)
    }

    @Test func aTurnKeepsTheRowBeingReadInPlace() throws {
        var random = SeededGenerator(seed: 11)
        for turn in 0..<300 {
            let count = Int.random(in: 6...30, using: &random)
            let tallRow = CGFloat.random(in: 90...260, using: &random)
            let wideRow = CGFloat.random(in: 90...300, using: &random)
            let tallHero = CGFloat.random(in: 700...1_300, using: &random)
            let wideHero = CGFloat.random(in: 400...1_300, using: &random)
            let tall = Self.rows(count, width: 669, columns: random.pick([1, 2]), hero: tallHero, height: tallRow)
            let wide = Self.rows(count, width: 951, columns: random.pick([2, 3]), hero: wideHero, height: wideRow)
            let tallContent = try #require(tall.values.map(\.maxY).max()) + 1_200
            let wideContent = try #require(wide.values.map(\.maxY).max()) + 1_200
            let tallInsets = EdgeInsets(top: 60, leading: 0, bottom: 80, trailing: 0)
            let wideInsets = EdgeInsets(top: 24, leading: 0, bottom: 20, trailing: 66)
            // Somewhere the episodes are on screen.
            let top = CGFloat.random(in: (tallHero - 500)...(tallHero + CGFloat(count) * 40), using: &random)

            let page = Page(Self.viewport(CGSize(width: 669, height: 951), top: 0, content: tallContent, insets: tallInsets))
            for (id, frame) in tall.shuffled(using: &random) { page.place.measured(id, .init(frame: frame, width: 669, pose: .tall)) }
            page.move(to: Self.viewport(CGSize(width: 669, height: 951), top: top, content: tallContent, insets: tallInsets))
            let read = try #require(
                tall.filter { $0.value.minY >= top && $0.value.minY < top + 951 }
                    .min { ($0.value.minY, $0.value.minX) < ($1.value.minY, $1.value.minX) },
                "turn \(turn): no row on screen"
            )

            // The new pose's rows at the old width first, with tiles the old
            // pose doesn't show (24 Dec): one of those isn't what was read.
            if turn.isMultiple(of: 2) {
                let early = Self.rows(count + 6, width: 669, columns: random.pick([2, 3]), hero: tallHero, height: wideRow)
                for (id, frame) in early.shuffled(using: &random) { page.place.measured(id, .init(frame: frame, width: 669, pose: .wide)) }
            }
            page.move(to: Self.viewport(CGSize(width: 951, height: 669), top: page.viewport.visible.minY, content: wideContent, insets: wideInsets))
            for (id, frame) in wide.shuffled(using: &random) { page.place.measured(id, .init(frame: frame, width: 951, pose: .wide)) }

            let row = try #require(wide[read.key])
            let before = read.value.minY - top
            let whole = max(0, 669 - wideInsets.bottom - row.height)
            let highest = max(-wideInsets.top, wideContent + wideInsets.bottom - 669)
            let expected = min(max(row.minY - min(before, whole), -wideInsets.top), highest)
            #expect(abs(page.viewport.visible.minY - expected) < 0.5, "turn \(turn): \(read.key.code) was \(before) down, the page is at \(page.viewport.visible.minY), not \(expected)")
        }
    }
}
