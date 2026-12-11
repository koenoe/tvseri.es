import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The biography hugs its text (owner, 11 Dec, Justin Hartley on the
    /// Duo: a blank line inside the clamp, Read more on a row of its own and
    /// a void before Known for), and open wide the head is the web's one
    /// column at that width (owner, 11 Dec). Per pose, on Cranston's answer
    /// reshaped as that page (named Sydney Sweeney; a short first paragraph,
    /// a blank line, long ones after it; no family), signed out, signed in
    /// with nothing watched, and with a bio that fits: the name is one line
    /// open wide, the bio's box ends on its last line, three lines when cut,
    /// the next block (or the head's foot) is at most 40 under it, Known for
    /// sits one section gap under the head, and "… more" ends the last line.
    @MainActor
    @Suite struct PersonBioLayoutTests {
        private nonisolated static let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]
        private static let tolerance: CGFloat = 0.5

        private static let paragraphs = """
        Justin Scott Hartley (born January 29, 1977) is an American actor.

        He is known for his roles as Fox Crane on the NBC daytime soap opera Passions and as Adam Newman on the CBS soap opera The Young and the Restless. He starred as Oliver Queen in the CW series Smallville, as Kevin Pearson in the NBC drama This Is Us and as Colter Shaw in the CBS series Tracker.

        Hartley was born in Knoxville, Illinois, and grew up in Orland Park. He studied at Southern Illinois University and the University of Illinois, where he majored in history, before moving to Los Angeles to act; he has also directed and produced for television.
        """
        private static let short = "An American actor."

        @Test(arguments: ["closed", "tall", "wide"], ["signed-out", "nothing-watched", "short"])
        func theBiographyHugsItsText(_ poseName: String, _ variant: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let signedIn = variant == "nothing-watched"
            let model = DemoServices.model(signedIn ? .signedIn : .signedOut)
            var page = try JSONDecoder().decode(PersonPage.self, from: Data(DemoPersonData.cranston.utf8))
            page.biography = variant == "short" ? Self.short : Self.paragraphs
            page.family = PersonPage.Family(awards: nil, children: nil, spouse: nil)
            page.name = "Sydney Sweeney"
            page.nameFit = PersonPage.nameFit(for: page.name)
            let me: PersonMe? = signedIn ? PersonMe(credits: [], watched: nil) : nil
            SnapshotFrames.frames = [:]
            let host = Host(page: page, me: me).environment(model)
            let window = try SnapshotWindow.show(host, in: pose)
            defer { window.isHidden = true }
            let frames = try await Self.settled()
            if let folder = Self.folder {
                let directory = URL(filePath: folder)
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
                try #require(SnapshotWindow.draw(window).pngData())
                    .write(to: directory.appending(path: "person-bio-\(variant)-\(poseName).png"))
            }
            let label = "\(poseName) \(variant)"
            let bio = try #require(frames["person-biography"], "\(label): no biography")
            let text = try #require(frames["person-bio-text"], "\(label): no biography text")
            let head = try #require(frames["person-header"])
            let knownFor = try #require(frames["person-known-for"])
            #expect(abs(bio.maxY - text.maxY) <= Self.tolerance, "\(label): room under the text \(bio.maxY - text.maxY)")
            // The next block under the bio, else the head's foot.
            let below = ["person-watched", "person-family"].compactMap { frames[$0] }
                .filter { $0.minY >= bio.maxY - Self.tolerance }
                .map(\.minY).min() ?? head.maxY
            #expect(below - text.maxY <= 40, "\(label): \(below - text.maxY) under the bio")
            // Open wide the bio runs the column's width, under the portrait's
            // edge, the name keeps to one line, the portrait is 1.2 times its size.
            if poseName == "wide" {
                let portrait = try #require(frames["person-portrait"])
                let name = try #require(frames["person-name"])
                #expect(abs(bio.minX - portrait.minX) <= Self.tolerance, "\(label): bio starts at \(bio.minX), portrait at \(portrait.minX)")
                #expect(bio.width > pose.size.width / 2, "\(label): bio is \(bio.width) wide")
                let line = KitFont.display.spec(wide: true).lineHeight
                #expect(name.height < line * 1.5, "\(label): the name is \(name.height) tall, a line is \(line)")
                // The portrait is the open-wide token's size, its top on the
                // name's line.
                #expect(abs(portrait.height - 150 * Pose.wide.personPortraitScale) <= Self.tolerance, "\(label): portrait is \(portrait.height) tall")
                #expect(abs(portrait.minY - name.minY) <= Self.tolerance, "\(label): portrait top \(portrait.minY), name top \(name.minY)")
                let links = try #require(frames["person-links"])
                let identity = max(portrait.maxY, try #require(frames["person-facts"]).maxY)
                #expect(abs(links.minY - identity - Spacing.s16) <= Self.tolerance, "\(label): links at \(links.minY), identity ends \(identity)")
            }
            let gap = pose.name == "wide" ? Spacing.s64 : Spacing.s48
            #expect(abs(knownFor.minY - head.maxY - gap) <= Self.tolerance, "\(label): head → Known for \(knownFor.minY - head.maxY)")
            if variant == "short" {
                #expect(frames["person-bio-more"] == nil, "\(label): a bio that fits shows more")
            } else {
                let lines = text.height / KitFont.body.spec(wide: false).lineHeight
                #expect((2.5...3.5).contains(lines), "\(label): \(lines) lines")
                let more = try #require(frames["person-bio-more"], "\(label): no more")
                #expect(abs(more.maxY - text.maxY) <= Self.tolerance, "\(label): more's foot \(more.maxY) vs the text's \(text.maxY)")
                #expect(abs(more.maxX - bio.maxX) <= Self.tolerance, "\(label): more's end \(more.maxX) vs the column's \(bio.maxX)")
            }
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

        private struct Host: View {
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
