import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Premieres' upright tickets at every width and text size, and (with
    /// `SNAPSHOT_DIR`) their pictures in the three poses.
    @MainActor
    struct PremieresRowTests {
        private nonisolated static let poses: [Pose] = [.closed, .tall, .wide]

        private static func tiles() throws -> [Home.Tile] {
            let home = try JSONDecoder().decode(Home.self, from: Data(DemoHomeData.home.utf8)).onDay(.now)
            return try #require(home.sections.first { $0.kind == .premieres }).items
        }

        /// The lead is never so wide that the next ticket doesn't peek, nor
        /// wider than its backdrop.
        @Test(arguments: poses)
        func theNextTicketPeeksPastTheLead(_ pose: Pose) {
            for row in stride(from: CGFloat(240), through: 1200, by: 1) {
                let layout = PremiereTicketLayout(row: row, pose: pose, typeSize: .large)
                #expect(row - layout.leadWidth - PremiereTicketLayout.gap >= 28, "row \(row)")
                #expect(layout.leadWidth >= layout.poster.width && layout.leadWidth <= layout.poster.height * 16 / 9, "row \(row)")
            }
            // The website's: 168 and 176 wide, 324 and 340 high.
            let layout = PremiereTicketLayout(row: .infinity, pose: pose, typeSize: .large)
            #expect(layout.poster == (pose == .closed ? CGSize(width: 168, height: 252) : CGSize(width: 176, height: 264)))
            #expect(layout.height == (pose == .closed ? 324 : 340))
        }

        /// The approved ticket at every ordinary text size: the stub beside
        /// the words, the row as high as by default.
        @Test(arguments: poses, DynamicTypeSize.allCases.filter { !$0.isAccessibilitySize })
        func theTicketKeepsItsShape(_ pose: Pose, _ typeSize: DynamicTypeSize) {
            let layout = PremiereTicketLayout(row: 350, pose: pose, typeSize: typeSize)
            #expect(!layout.stacks)
            #expect(layout.height == PremiereTicketLayout(row: 350, pose: pose, typeSize: .large).height)
        }

        /// The website's `@max-[301px]:hidden`: 300 or narrower has none.
        /// HBO's short, heavy wordmark stood 19 tall beside words of 12.
        @Test(arguments: [false, true])
        func everyWordmarkWeighsTheSame(isOpen: Bool) {
            let areas = [1.5, 2.42, 3.7, 6].map { pow(PremiereService.height(ratio: $0, isOpen: isOpen), 2) * $0 }
            #expect(areas.allSatisfy { abs($0 - areas[0]) < 0.01 })
            #expect(PremiereService.height(ratio: 2.42, isOpen: false) < 14)
            #expect(PremiereService.height(ratio: 1, isOpen: isOpen) == PremiereService.height(ratio: 1.5, isOpen: isOpen))
        }

        @Test func aNarrowLeadLeavesItsServiceOut() {
            #expect(!PremiereTicketLayout(row: 340, pose: .closed, typeSize: .large).hasService)
            #expect(PremiereTicketLayout(row: 341, pose: .closed, typeSize: .large).hasService)
        }

        /// The longest words the server can send stand whole in the foot, at
        /// every text size and in Bold Text, on the narrowest lead with a
        /// service (the closed Duo's 310) and beside it.
        @Test(arguments: [Pose.closed, .wide], DynamicTypeSize.allCases)
        func nothingInTheFootIsCut(_ pose: Pose, _ typeSize: DynamicTypeSize) {
            let layout = PremiereTicketLayout(row: pose == .closed ? 350 : 919, pose: pose, typeSize: typeSize)
            for legibility in [LegibilityWeight.regular, .bold] {
                func size(_ text: some View, type: DynamicTypeSize? = nil, in width: CGFloat = .infinity) -> CGSize {
                    UIHostingController(rootView: text
                        .dynamicTypeSize(type ?? layout.type)
                        .environment(\.legibilityWeight, legibility))
                        .sizeThatFits(in: CGSize(width: width, height: .infinity))
                }
                let context = "\(pose) \(typeSize) \(legibility)"
                let line = size(Text(verbatim: "A").kitFont(.caption)).height
                for lead in [false, true] {
                    let insets = layout.words(lead: lead)
                    let beside = layout.stacks ? 0 : layout.stub(lead: lead)
                    let column = layout.width(lead: lead) - beside - insets.leading - insets.trailing
                    let words = lead ? ["Season 12 premiere", "Series premiere"] : ["Season 12", "New series"]
                    for (text, weight) in words.map({ ($0, Font.Weight.medium) }) + Self.dates.map({ ($0, .regular) }) {
                        let view = Text(verbatim: text).kitFont(.caption, weight: weight).monospacedDigit()
                        #expect(size(view, in: column).height <= line * CGFloat(layout.lines) + 1, "\(text), \(context)")
                        for word in text.split(separator: " ") {
                            #expect(size(Text(verbatim: String(word)).kitFont(.caption, weight: weight)).width <= column, "\(word), \(context)")
                        }
                    }
                    let stub = layout.stacks ? layout.width(lead: lead) : layout.stub(lead: lead) - 2
                    for days in [0, 1, 13, 60, 120] {
                        let countdown = RelativeDate.countdownOf(daysToGo: days)
                        let drawn = size(TicketStub(countdown: countdown, kind: .premiere, look: .upright).fixedSize(), type: layout.stubType)
                        #expect(drawn.width - 2 <= stub, "\(countdown), \(context)")
                        #expect(drawn.height <= (layout.stacks ? layout.stub(lead: lead) : layout.foot), "\(countdown), \(context)")
                    }
                }
                #expect(line * CGFloat(layout.lines * 2) + 2 + (layout.stacks ? layout.stub(lead: false) : 0) <= layout.foot, "\(context)")
            }
        }

        /// Every month beside the widest weekday, and every weekday beside the
        /// widest month.
        private static let dates = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map { "Wed \($0) 28" }
            + ["Mon", "Tue", "Thu", "Fri", "Sat", "Sun"].map { "\($0) Mar 28" }

        /// Every ticket in a row, its ghost and the failed row's place are
        /// one height, in every pose and text size.
        @Test(arguments: poses, [DynamicTypeSize.xSmall, .large, .xLarge, .accessibility2, .accessibility5])
        func everyTicketAndItsGhostAreOneSize(_ pose: Pose, _ typeSize: DynamicTypeSize) throws {
            let tiles = try Self.tiles()
            let lead = try #require(tiles.first)
            #expect(lead.lead && !tiles.dropFirst().contains { $0.lead })
            let layout = PremiereTicketLayout(row: 350, pose: pose, typeSize: typeSize)
            for tile in tiles {
                for reasons in [RedactionReasons(), .placeholder] {
                    let host = UIHostingController(rootView: PremiereTicket(tile: tile, layout: layout)
                        .redacted(reason: reasons)
                        .environment(DemoServices.model(.signedOut))
                        .environment(\.pose, pose)
                        .dynamicTypeSize(typeSize))
                    let size = host.sizeThatFits(in: CGSize(width: 1000, height: 2000))
                    #expect(size == CGSize(width: layout.width(lead: tile.lead), height: layout.height), "\(tile.title) \(pose) \(typeSize)")
                }
            }
        }

        @Test(.enabled(if: SnapshotPNG.folder != nil))
        func theRowInEveryPose() async throws {
            await SnapshotArtwork.home()
            let tiles = try Self.tiles()
            var written = tiles
            written[0].logo = ""
            var named = tiles
            named[0].network?.wordmark = nil
            var chip = tiles
            chip[0].network?.wordmark?.silhouette = false
            let cases: [(name: String, tiles: [Home.Tile], type: DynamicTypeSize)] = [
                ("lead", tiles, .large), ("nolead", Array(tiles.dropFirst()), .large), ("nologo", written, .large),
                ("noservice", named, .large), ("chip", chip, .large), ("loading", [], .large),
                ("xxxlarge", tiles, .xxxLarge), ("ax3", tiles, .accessibility3), ("ax5", tiles, .accessibility5),
            ]
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide] {
                for variant in cases {
                    var section = try #require(Home.placeholder.sections.first { $0.kind == .premieres })
                    if !variant.tiles.isEmpty {
                        section.items = variant.tiles
                        section.title = "Premieres"
                        section.subtitle = "New series and new seasons, next 60 days"
                    }
                    let page = NavigationStack {
                        ScrollView {
                            HomeSectionView(section: section, retry: {})
                                .redacted(reason: variant.tiles.isEmpty ? .placeholder : [])
                                .padding(.vertical, Spacing.s24)
                        }
                        .background(Color(.ground).ignoresSafeArea())
                    }
                    .environment(DemoServices.model(.signedOut))
                    .dynamicTypeSize(variant.type)
                    let window = try SnapshotWindow.show(page, in: pose)
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(1200))
                    SnapshotPNG.save(window, as: "premieres-\(variant.name)-\(pose.name)-sim")
                }
            }
        }
    }
}
