import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Every "small icon + words" row lines up (owner, 12 Dec: "why is
    /// alignment of all the rows with small icon + text so wonky?"): in a
    /// group of rows the words start at one x whatever the glyph, each icon
    /// sits in the same slot before its words, and each icon is centred on
    /// its words' first line, also when they wrap (the web's `Fact`). Per
    /// pose, on the person page's head (its facts, family and watched line,
    /// the awards made long enough to wrap) and the series hero's meta line.
    /// With `SNAPSHOT_DIR` it leaves the head and the meta line as PNGs.
    @MainActor
    @Suite struct IconLineAlignmentTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let tolerance: CGFloat = 0.5
        private static let longAwards = "7 Emmys, 2 Tonys, 1 Golden Globe, 4 Screen Actors Guild Awards, 2 Critics' Choice Awards, a Saturn Award and 33 other wins across television, film and the stage"

        @Test(arguments: ["closed", "tall", "wide"])
        func thePersonHeadsRowsLineUp(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            var page = try JSONDecoder().decode(PersonPage.self, from: Data(DemoPersonData.cranston.utf8))
            page.family = PersonPage.Family(awards: Self.longAwards, children: page.family.children, spouse: page.family.spouse)
            let me = try JSONDecoder().decode(PersonMe.self, from: Data(DemoPersonData.cranstonMe.utf8))
            SnapshotFrames.frames = [:]
            let host = PersonHost(page: page, me: me).environment(DemoServices.model(.signedIn))
            let window = try SnapshotWindow.show(host, in: pose)
            defer { window.isHidden = true }
            let frames = try await Self.settled()
            if let head = frames["person-header"] {
                Self.write(window, crop: head, name: "iconlines-person-\(poseName).png")
            }

            let facts = try Self.rows(page.facts.indices.map { "person-fact-\($0)" }, in: frames, poseName)
            let family = try Self.rows(["person-family-spouse", "person-family-children", "person-family-awards", "person-watched-line"], in: frames, poseName)
            #expect(facts.count == 3 && family.count == 4, "\(poseName): \(facts.count) facts, \(family.count) family rows")
            Self.expectOneColumn(facts, poseName)
            Self.expectOneColumn(family, poseName)

            // One line of `bodySm`, as the rows that don't wrap measure it.
            let line = try #require((facts + family).map(\.text.height).min())
            #expect(abs(line - KitFont.bodySm.spec(wide: false).lineHeight) <= Self.tolerance, "\(poseName): one line is \(line)")
            let awards = try #require(family.first { $0.name == "person-family-awards" })
            #expect(awards.text.height > line * 1.5, "\(poseName): the awards line doesn't wrap (\(awards.text.height))")
            for row in facts + family {
                let firstLine = row.text.minY + line / 2
                #expect(abs(row.icon.midY - firstLine) <= Self.tolerance, "\(poseName) \(row.name): icon centre \(row.icon.midY), first line's \(firstLine)")
            }
        }

        @Test(arguments: ["closed", "tall", "wide"])
        func theHeroMetaLineCentresItsIcons(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let series = try JSONDecoder().decode(Series.self, from: Data(DemoSeriesData.series.utf8))
            SnapshotFrames.frames = [:]
            let host = NavigationStack {
                HeroMetaRow(series: series)
                    .padding(Spacing.s32)
                    .recordsSnapshotFrame("iconlines-hero")
                    .frame(maxHeight: .infinity, alignment: .top)
            }
            let window = try SnapshotWindow.show(host, in: pose)
            defer { window.isHidden = true }
            let frames = try await Self.settled()
            if let row = frames["iconlines-hero"] {
                Self.write(window, crop: row, name: "iconlines-hero-\(poseName).png")
            }
            let facts = try Self.rows((0..<3).map { "hero-fact-\($0)" }.filter { frames[$0 + "-icon"] != nil }, in: frames, poseName)
            #expect(facts.count == 3, "\(poseName): \(facts.count) facts drawn")
            for row in facts {
                #expect(abs(row.icon.midY - row.text.midY) <= Self.tolerance, "\(poseName) \(row.name): icon centre \(row.icon.midY), words' \(row.text.midY)")
            }
            // Each icon in the same slot before its words.
            let leads = facts.map { $0.text.minX - $0.icon.midX }
            #expect((leads.max() ?? 0) - (leads.min() ?? 0) <= Self.tolerance, "\(poseName): icon centre to words \(leads)")
        }

        /// `IconLine` itself, for every glyph and the tokens its places use,
        /// at three text sizes: one x for the words whatever the glyph (an SF
        /// Symbol draws narrower than a line glyph), each icon centred on its
        /// words' one line, and on the first line of words that wrap.
        @Test(arguments: ["closed", "tall", "wide"], [DynamicTypeSize.large, .xxxLarge, .accessibility2])
        func anyIconLineLinesUp(_ poseName: String, _ typeSize: DynamicTypeSize) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let label = "\(poseName) \(typeSize)"
            let glyphs = Glyph.allCases
            let tokens: [(font: KitFont, size: CGFloat, glyph: Glyph)] = [
                (.meta, 13, .calendar13), (.meta, 13, .pin13), (.caption, 12, .binge13), (.caption, 13, .show13),
                (.bodySm, 13, .user13), (.bodySm, 15, .award13), (.overline, 14, .tv16), (.title3, 18, .library18),
            ]
            SnapshotFrames.frames = [:]
            let host = ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(glyphs.enumerated()), id: \.offset) { index, glyph in
                        IconLine(glyph, frame: "glyph-\(index)") {
                            Text(verbatim: "Words").kitFont(.meta)
                        }
                    }
                    ForEach(Array(tokens.enumerated()), id: \.offset) { index, token in
                        IconLine(token.glyph, size: token.size, font: token.font, frame: "short-\(index)") {
                            Text(verbatim: "Words").kitFont(token.font)
                        }
                        IconLine(token.glyph, size: token.size, font: token.font, frame: "long-\(index)") {
                            Text(verbatim: Self.longAwards).kitFont(token.font)
                        }
                        .frame(width: 220, alignment: .leading)
                    }
                }
                .padding(Spacing.s16)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .environment(\.dynamicTypeSize, typeSize)
            let window = try SnapshotWindow.show(host, in: pose)
            defer { window.isHidden = true }
            let frames = try await Self.settled()

            let rows = try Self.rows(glyphs.indices.map { "glyph-\($0)" }, in: frames, label)
            Self.expectOneColumn(rows, label)
            for (row, glyph) in zip(rows, glyphs) {
                #expect(abs(row.icon.midY - row.text.midY) <= Self.tolerance, "\(label) \(glyph): icon centre \(row.icon.midY), words' \(row.text.midY)")
            }
            for index in tokens.indices {
                let short = try Self.rows(["short-\(index)"], in: frames, label)[0]
                let long = try Self.rows(["long-\(index)"], in: frames, label)[0]
                let name = "\(label) \(tokens[index].font)"
                #expect(abs(short.text.minX - long.text.minX) <= Self.tolerance, "\(name): words start at \(short.text.minX) and \(long.text.minX)")
                #expect(abs(short.icon.midY - short.text.midY) <= Self.tolerance, "\(name): icon centre \(short.icon.midY), words' \(short.text.midY)")
                #expect(long.text.height > short.text.height * 1.5, "\(name): the long words don't wrap (\(long.text.height))")
                let firstLine = long.text.minY + short.text.height / 2
                #expect(abs(long.icon.midY - firstLine) <= Self.tolerance, "\(name): icon centre \(long.icon.midY), first line's \(firstLine)")
            }
        }

        struct Row {
            let name: String
            let icon: CGRect
            let text: CGRect
        }

        private static func rows(_ names: [String], in frames: [String: CGRect], _ label: String) throws -> [Row] {
            try names.map { name in
                Row(
                    name: name,
                    icon: try #require(frames[name + "-icon"], "\(label): no \(name) icon"),
                    text: try #require(frames[name + "-text"], "\(label): no \(name) words")
                )
            }
        }

        /// The words start at one x, each icon centred the same way before them.
        private static func expectOneColumn(_ rows: [Row], _ label: String) {
            let starts = rows.map(\.text.minX)
            #expect((starts.max() ?? 0) - (starts.min() ?? 0) <= tolerance, "\(label): words start at \(starts)")
            let centres = rows.map(\.icon.midX)
            #expect((centres.max() ?? 0) - (centres.min() ?? 0) <= tolerance, "\(label): icon centres at \(centres)")
        }

        private static func write(_ window: UIWindow, crop rect: CGRect, name: String) {
            guard let folder else { return }
            let directory = URL(filePath: folder)
            try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            let image = SnapshotWindow.draw(window)
            let scale = image.scale
            let pixels = rect.insetBy(dx: -Spacing.s8, dy: -Spacing.s8).intersection(window.bounds)
                .applying(CGAffineTransform(scaleX: scale, y: scale)).integral
            guard let cropped = image.cgImage?.cropping(to: pixels) else { return }
            SnapshotPNG.write(UIImage(cgImage: cropped, scale: scale, orientation: .up), to: directory.appending(path: name))
        }

        /// The frames once two reads 100 ms apart agree.
        private static func settled() async throws -> [String: CGRect] {
            try await Task.sleep(for: .milliseconds(800))
            var last = SnapshotFrames.frames
            for _ in 0..<15 {
                try await Task.sleep(for: .milliseconds(100))
                let now = SnapshotFrames.frames
                if now == last, !now.isEmpty { break }
                last = now
            }
            return last
        }

        private struct PersonHost: View {
            let page: PersonPage
            let me: PersonMe?
            @State private var filter = PersonPage.Filter.ID.all

            var body: some View {
                PersonPageView(page: page, me: me, loading: false, filter: $filter, open: { _ in }, retry: {})
                    .background(Color(.ground))
            }
        }
    }
}
