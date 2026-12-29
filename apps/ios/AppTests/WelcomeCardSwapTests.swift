import Core
import Foundation
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The welcome's series card swaps to its "I'm up to…" picker one page at a
/// time: the owner's recording (16 Dec, closed) showed the
/// series page and the picker crossfading, both legible at once, the logo
/// cut under the header and the card holding the taller page's height.
extension WindowSuites {
    /// The series card's swap, through the welcome's own host in every pose
    /// (held tall the sheet, closed the fitted card, open wide the modal).
    @MainActor
    struct WelcomeCardSwapWindowTests {
        static let pages = ["welcome-card-series", "welcome-card-picker"]

        enum Arrival: CaseIterable { case cached, rising, open }

        /// The ghosts have three lines. Cover a shorter, equal and longer
        /// synopsis, both in memory and arriving on either side of the rise.
        @Test(arguments: Arrival.allCases, [2, 3, 5])
        func theSeriesRisesOnceWithItsGround(_ arrival: Arrival, lines: Int) async throws {
            for pose in [SnapshotWindow.sheetPose, SnapshotWindow.closed] {
                try await Self.entrance(arrival, lines: lines, pose: pose)
            }
        }

        /// Even a synopsis taller than every known page scrolls inside
        /// the card that opened on the tile alone.
        @Test func lateOverflowKeepsTheOpeningHeight() async throws {
            for pose in [SnapshotWindow.sheetPose, SnapshotWindow.closed] {
                try await Self.entrance(.open, lines: 10, pose: pose)
            }
        }

        private static func entrance(_ arrival: Arrival, lines: Int, pose: SnapshotWindow.Pose) async throws {
            var tile = WelcomeTile.tulsaKing()
            tile.backdropColor = "#383838"
            let path = "/api/app/series/\(tile.seriesId)"
            let gate = DemoGate([path])
            let answer = DemoContract.edited(DemoTulsaKingData.series) {
                $0["description"] = Array(repeating: "Dwight arrives.", count: lines).joined(separator: "\n")
            }
            let stage = try await WelcomeWindow(
                at: .watching, in: pose, systemInsets: pose.name == "closed" ? nil : pose.systemInsets,
                gates: arrival == .cached ? [] : [gate], answers: [path: answer]
            )
            defer { stage.hide() }
            let model = stage.model
            let window = stage.window
            window.rootViewController?.traitOverrides.horizontalSizeClass = pose.name == "tall" ? .regular : .compact
            await SnapshotWindow.settle()
            let series = Screen<Series>.series(tile.seriesId, region: model.welcomeRegion)
            if arrival == .cached { _ = try await model.load(series) }
            #expect((model.cached(series) != nil) == (arrival == .cached))
            stage.openCard(.watching, tile: tile)
            if pose.name == "closed" {
                try #require(await SnapshotWindow.frames(until: { Self.surface(in: window) != nil }))
                if arrival == .open { await SnapshotWindow.frames(45) }
                let first = try #require(Self.surface(in: window)).height
                await gate.open()
                var heights = [first]
                for _ in 0..<60 {
                    await SnapshotWindow.frames(1)
                    heights.append(try #require(Self.surface(in: window)).height)
                }
                #expect(SnapshotFrames.frames["welcome-card-logo"] != nil)
                #expect(heights.allSatisfy { abs($0 - first) <= 1 }, "\(first) to \(heights.last ?? 0)")
                if lines == 10 {
                    let answers = try #require(SnapshotFrames.frames["welcome-card-answers"])
                    #expect(answers.maxY <= window.bounds.maxY)
                }
                return
            }
            try #require(await SnapshotWindow.frames(until: { SnapshotWindow.presentedView(in: window) != nil }))
            let view = try #require(SnapshotWindow.presentedView(in: window))
            let controller = try #require(SnapshotWindow.presented(in: window))
            var opened = arrival == .cached
            var tops: [CGFloat] = []
            var gaps: [CGFloat] = []
            var heights: [CGFloat] = []
            for _ in 0..<90 {
                if !opened, arrival == .rising || controller.transitionCoordinator == nil {
                    #expect((controller.transitionCoordinator != nil) == (arrival == .rising))
                    await gate.open()
                    opened = true
                }
                await SnapshotWindow.frames(1)
                guard let layer = view.layer.presentation(), let screen = window.layer.presentation() else { continue }
                let rect = layer.convert(layer.bounds, to: screen)
                tops.append(rect.minY)
                heights.append(layer.bounds.height)
                if let foot = Self.groundFoot(in: screen, relativeTo: screen, sheet: rect) {
                    gaps.append(rect.maxY - foot)
                }
            }
            try #require(SnapshotFrames.frames["welcome-card-logo"] != nil)
            let first = try #require(heights.first)
            let last = try #require(heights.last)
            let scroll = try #require(view.descendants(UIScrollView.self).first)
            let fit = scroll.contentSize.height + scroll.adjustedContentInset.top + view.safeAreaInsets.bottom
            Measures.record("welcome \(pose.name) \(arrival) \(lines): first \(first), last \(last), content \(fit), gap \(gaps.max() ?? -1)")
            #expect(tops.count == 90)
            #expect(gaps.count == tops.count)
            #expect((gaps.max() ?? 0) <= 0.5)
            #expect(zip(tops, tops.dropFirst()).allSatisfy { $1 <= $0 + 0.5 })
            #expect(heights.allSatisfy { abs($0 - first) <= 1 }, "moved from \(first) to \(last)")
            if lines == 10 {
                #expect(fit > first + 1)
                let bottom = scroll.contentSize.height + scroll.adjustedContentInset.bottom - scroll.bounds.height
                #expect(abs(scroll.contentOffset.y - bottom) < 1)
            }
            if arrival == .cached {
                #expect(heights.allSatisfy { abs($0 - fit) <= 1 }, "fit \(fit)")
            }
        }

        // The series ink is also under the artwork. The deepest fill is the ground.
        private static func groundFoot(in layer: CALayer, relativeTo screen: CALayer, sheet: CGRect) -> CGFloat? {
            if let values = layer.backgroundColor?.components, values.count == 4,
               values.prefix(3).allSatisfy({ abs($0 - 56 / 255) < 0.002 }) {
                let rect = layer.convert(layer.bounds, to: screen)
                if abs(rect.width - sheet.width) < 1 { return rect.maxY }
            }
            return layer.sublayers?.compactMap { groundFoot(in: $0, relativeTo: screen, sheet: sheet) }.max()
        }

        /// A long finished season and a short one with an air date.
        private static func cardAnswers(seasons count: Int) throws -> [String: String] {
            let path = "/api/app/series/\(WelcomeTile.tulsaKing().seriesId)"
            let series = DemoContract.edited(cardSeries(lines: 1)) { series in
                guard let seasons = series["seasons"] as? [[String: Any]] else { return }
                series["seasons"] = (1...count).map { number in
                    var season = seasons[0]
                    season["number"] = number
                    season["name"] = "Season \(number)"
                    season["tone"] = number == count ? "pink" : "default"
                    season["sub"] = number == 1 ? "2022 · 24 episodes" : "2026 · 16 episodes"
                    return season
                }
            }
            let history = DemoContract.edited(try longSeason(at: 0)) { history in
                guard let seasons = history["seasons"] as? [[String: Any]] else { return }
                history["seasons"] = (1...count).map { number in
                    var season = seasons[number == 1 ? 0 : 1]
                    season["seasonNumber"] = number
                    season["name"] = "Season \(number)"
                    if let episodes = seasons[0]["episodes"] as? [[String: Any]] {
                        let total = number == 1 ? 24 : 16
                        season["airedCount"] = number == count ? total - 1 : total
                        season["episodes"] = episodes.prefix(total).enumerated().map { index, item in
                            var episode = item
                            episode["code"] = String(format: "S%02dE%02d", number, index + 1)
                            if number == count, index + 1 == total {
                                episode["mark"] = "unaired"
                                episode["airDateText"] = "Jan 12, 2027"
                            }
                            return episode
                        }
                    }
                    return season
                }
            }
            return [path: series, "\(path)/history": history]
        }

        @Test func airingSeasonKeepsTheControlsStill() async throws {
            let pose = SnapshotWindow.sheetPose
            let tile = WelcomeTile.tulsaKing()
            let stage = try await WelcomeWindow(at: .watching, in: pose, systemInsets: pose.systemInsets, answers: Self.cardAnswers(seasons: 2))
            defer { stage.hide() }
            let window = stage.window
            window.rootViewController?.traitOverrides.horizontalSizeClass = pose.name == "tall" ? .regular : .compact
            _ = try await stage.model.load(.series(tile.seriesId, region: stage.model.welcomeRegion))
            let welcome = try #require(stage.run.session.welcome)
            stage.openCard(.watching, tile: tile)
            await stage.historyLanded()
            await SnapshotWindow.frames(35)
            let opening = try #require(Self.sheetSample(in: window)).height
            let open = try #require(await stage.control(on: Self.pages[0]) { $0.hasPrefix(welcome.watching.answers.upTo) })
            try #require(open.accessibilityActivate())
            await SnapshotWindow.frames(30)
            let parts = ["welcome-card-back", "welcome-card-tabs", "welcome-card-panel"]
            var start = try parts.map { name in try #require(SnapshotFrames.frames[name]).minY }
            for number in ["2", "1"] {
                let label = Welcome.fill(welcome.watched.season, ["n": number])
                let button = try #require(await stage.control(on: Self.pages[1]) { $0.hasPrefix(label) })
                try #require(button.accessibilityActivate())
                var travel = [CGFloat](repeating: 0, count: parts.count)
                for _ in 0..<30 {
                    await SnapshotWindow.frames(1)
                    let height = try #require(Self.sheetSample(in: window)).height
                    #expect(abs(height - opening) < 1)
                    for (index, name) in parts.enumerated() {
                        let y = try #require(SnapshotFrames.frames[name]).minY
                        travel[index] = max(travel[index], abs(y - start[index]))
                    }
                }
                Measures.record("\(label) start \(start), travel \(travel)")
                #expect(travel.allSatisfy { $0 < 1 }, "\(label) moved Back, tabs, panel by \(travel)")
                start = try parts.map { name in try #require(SnapshotFrames.frames[name]).minY }
            }
        }

        @Test(arguments: [1, 16])
        func unknownSeasonCountLeavesRoomForBack(_ count: Int) async throws {
            let pose = SnapshotWindow.sheetPose
            let tile = WelcomeTile.tulsaKing(seasons: nil)
            let gate = DemoGate(["/api/app/series/\(tile.seriesId)"])
            let stage = try await WelcomeWindow(at: .watched, in: pose, systemInsets: pose.systemInsets, gates: [gate], answers: Self.cardAnswers(seasons: count))
            defer { stage.hide() }
            let window = stage.window
            window.rootViewController?.traitOverrides.horizontalSizeClass = pose.name == "tall" ? .regular : .compact
            let welcome = try #require(stage.run.session.welcome)
            stage.openCard(.watched, tile: tile)
            try #require(await SnapshotWindow.frames(until: { Self.sheetSample(in: window) != nil }))
            await SnapshotWindow.frames(40)
            let opening = try #require(Self.sheetSample(in: window)).height
            await gate.open()
            await stage.historyLanded()
            let button = try #require(await stage.control(on: Self.pages[0]) { $0.hasPrefix(welcome.watched.stoppedPartWay) })
            try #require(button.accessibilityActivate())
            await SnapshotWindow.frames(35)
            let header = try #require(Self.headerBottom(in: window))
            let back = try #require(SnapshotFrames.frames["welcome-card-back"])
            let picker = try #require(SnapshotFrames.frames["welcome-card-picker"])
            let sheet = try #require(Self.surface(in: window))
            Measures.record("\(count) seasons, opening \(opening) header \(header) back \(back) picker \(picker)")
            #expect(back.minY >= header - 0.5, "\(count) seasons, Back at \(back.minY) under header \(header)")
            #expect(picker.maxY <= sheet.maxY)
            #expect(abs(sheet.height - opening) < 1)
        }

        static func cardSeries(lines: Int, longest: Int = 1) -> String {
            DemoContract.edited(DemoTulsaKingData.series) { series in
                series["description"] = ["Dwight arrives in Tulsa.", "He meets a stranger.", "They plan a deal."].prefix(lines).joined(separator: "\n")
                var seasons = series["seasons"] as? [[String: Any]] ?? []
                if let first = seasons.firstIndex(where: { $0["number"] as? Int == longest }) {
                    seasons[first]["sub"] = "2022 · 24 episodes"
                }
                series["seasons"] = seasons
            }
        }

        @Test(arguments: SnapshotWindow.all, [1, 3])
        func aShorterPageGivesItsSpareRoomToThePicture(_ pose: SnapshotWindow.Pose, lines: Int) async throws {
            let tile = WelcomeTile.tulsaKing()
            let path = "/api/app/series/\(tile.seriesId)"
            let stage = try await WelcomeWindow(at: .watching, in: pose, systemInsets: pose.name == "tall" ? pose.systemInsets : nil, answers: [
                path: Self.cardSeries(lines: lines), "\(path)/history": try Self.longSeason(at: 0)
            ])
            defer { stage.hide() }
            let window = stage.window
            window.rootViewController?.traitOverrides.horizontalSizeClass = pose.name == "closed" ? .compact : .regular
            _ = try await stage.model.load(.series(tile.seriesId, region: stage.model.welcomeRegion))
            stage.openCard(.watching, tile: tile)
            await stage.historyLanded()
            await SnapshotWindow.frames(40)
            let surface = try #require(Self.surface(in: window))
            let answers = try #require(SnapshotFrames.frames["welcome-card-answers"])
            let logo = try #require(SnapshotFrames.frames["welcome-card-logo"])
            Measures.record("\(pose.name) \(lines) surface \(surface), answers \(answers), logo \(logo)")
            SnapshotPNG.save(window, as: "card-\(pose.name)-\(lines)")
            #expect((0...60).contains(surface.maxY - answers.maxY))
        }

        /// 29 Dec: open wide the picker stopped at 640 pt, a third of the
        /// card empty beside a grid that had to scroll.
        @Test(arguments: [SetupPart.watching, .watched])
        func openWideThePickerTakesTheCardsWidth(_ part: SetupPart) async throws {
            let tile = WelcomeTile.tulsaKing()
            let stage = try await WelcomeWindow(at: .watching, in: SnapshotWindow.wide, answers: Self.cardAnswers(seasons: 11))
            defer { stage.hide() }
            let window = stage.window
            window.rootViewController?.traitOverrides.horizontalSizeClass = .regular
            _ = try await stage.model.load(.series(tile.seriesId, region: stage.model.welcomeRegion))
            stage.openCard(part, tile: tile)
            await stage.historyLanded()
            await SnapshotWindow.frames(40)
            let welcome = try #require(stage.run.session.welcome)
            let opens = part == .watching ? welcome.watching.answers.upTo : welcome.watched.stoppedPartWay
            let answer = try #require(await stage.control(on: Self.pages[0]) { $0.hasPrefix(opens) })
            try #require(answer.accessibilityActivate())
            await SnapshotWindow.frames(40)
            let surface = try #require(Self.surface(in: window))
            let picker = try #require(SnapshotFrames.frames["welcome-card-picker"])
            SnapshotPNG.save(window, as: "wide-picker-\(part)")
            #expect(abs((surface.maxX - picker.maxX) - (picker.minX - surface.minX)) < 1, "\(part): \(picker) in \(surface)")

            guard part == .watching else { return }
            // The longest season shows whole, the last chip in reach.
            let last = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix("Up to S01E24") })
            #expect(AccessibilityTree.frame(of: last, in: window).maxY <= picker.maxY)
        }

        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.iPhone])
        func thePickerReserveNeverPushesTheAnswersOffScreen(_ pose: SnapshotWindow.Pose) async throws {
            let stage = try await WelcomeWindow(at: .watching, in: pose, systemInsets: pose.name == "closed" ? nil : pose.systemInsets)
            defer { stage.hide() }
            let window = stage.window
            let controller = try #require(window.rootViewController)
            controller.traitOverrides.preferredContentSizeCategory = .accessibilityExtraLarge
            controller.traitOverrides.horizontalSizeClass = .compact
            let tile = WelcomeTile.tulsaKing()
            _ = try await stage.model.load(.series(tile.seriesId, region: stage.model.welcomeRegion))
            stage.openCard(.watching, tile: tile)
            await stage.historyLanded()
            await SnapshotWindow.frames(40)
            let upTo = try #require(stage.run.session.welcome).watching.answers.upTo
            let answer = try #require(await stage.control(on: Self.pages[0]) { $0.hasPrefix(upTo) })
            let frame = AccessibilityTree.frame(of: answer, in: window)
            let surface = try #require(Self.surface(in: window))
            #expect(frame.minY >= surface.minY && frame.maxY <= surface.maxY, "\(pose) answer \(frame) in \(surface)")
            if pose.name == "closed" {
                let bar = try #require(SnapshotFrames.frames["welcome-card-header"])
                #expect(bar.minY >= surface.minY - 1)
            }
            try #require(answer.accessibilityActivate())
            await SnapshotWindow.frames(28)
            let header = try #require(Self.headerBottom(in: window))
            let back = try #require(SnapshotFrames.frames["welcome-card-back"])
            #expect(back.minY >= header - 1 && back.maxY <= surface.maxY, "\(pose) Back \(back), header \(header)")

            if pose.name == "closed" {
                controller.traitOverrides.preferredContentSizeCategory = .large
                await SnapshotWindow.frames(24)
                let resized = try #require(Self.surface(in: window))
                let goBack = try #require(await stage.control(on: Self.pages[1]) { $0.hasPrefix("Back") })
                try #require(goBack.accessibilityActivate())
                await SnapshotWindow.frames(28)
                let restored = try #require(Self.surface(in: window))
                let logo = try #require(SnapshotFrames.frames["welcome-card-logo"])
                let top = try #require(Self.headerBottom(in: window))
                #expect(abs(resized.height - restored.height) < 1)
                #expect(logo.minY >= top - 1)
            }
        }

        /// The labels and the white answer sit below the bar, on dark demo art.
        /// A page can still be mounted long after its last visible frame.
        @Test func thePickerKeepsTheSheetStillAndNeverLeavesItEmpty() async throws {
            let pose = SnapshotWindow.sheetPose
            let tile = WelcomeTile.tulsaKing()
            let path = "/api/app/series/\(tile.seriesId)"
            let answer = Self.cardSeries(lines: 1)
            let stage = try await WelcomeWindow(at: .watching, in: pose, systemInsets: pose.systemInsets, answers: [
                path: answer, "\(path)/history": try Self.longSeason(at: 0)
            ])
            defer { stage.hide() }
            let window = stage.window
            window.rootViewController?.traitOverrides.horizontalSizeClass = pose.name == "tall" ? .regular : .compact
            _ = try await stage.model.load(.series(tile.seriesId, region: stage.model.welcomeRegion))
            stage.openCard(.watching, tile: tile)
            await stage.historyLanded()
            await SnapshotWindow.frames(40)
            let welcome = try #require(stage.run.session.welcome)
            let opening = try #require(Self.sheetSample(in: window)).height
            let format = UIGraphicsImageRendererFormat()
            format.scale = 0.5
            let crop = CGRect(x: 16, y: window.bounds.maxY - 240, width: 260, height: 194)
            let renderer = UIGraphicsImageRenderer(bounds: crop, format: format)
            func press(_ label: String, from: String, to: String) async throws {
                let button = try #require(await stage.control(on: from) { $0.hasPrefix(label) })
                var heights: [CGFloat] = []
                var ink: [Int] = []
                var first: Double?
                let start = CACurrentMediaTime()
                try #require(button.accessibilityActivate())
                for _ in 0..<40 {
                    await SnapshotWindow.frames(1)
                    let sample = try #require(Self.sheetSample(in: window))
                    heights.append(sample.height)
                    let image = renderer.image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: false) }
                    let pixels = try Pixels(image)
                    let whites = pixels.matching { r, g, b in min(r, g, b) > 120 }.count
                    ink.append(whites)
                    if first == nil, WelcomeWindow.mounted(to), whites > 10 {
                        first = (sample.time - start) * 1000
                    }
                }
                Measures.record("\(label) first \(first ?? -1) ms, opening \(opening), heights \(heights), ink \(ink)")
                #expect(first != nil)
                #expect(heights.allSatisfy { abs($0 - opening) < 1 }, "\(label) from \(opening) to \(heights.max() ?? 0)")
                #expect(ink.allSatisfy { $0 > 10 }, "\(label) empty frames \(ink.filter { $0 <= 10 }.count)")
            }
            try await press(welcome.watching.answers.upTo, from: Self.pages[0], to: Self.pages[1])
            try await press(welcome.actions.back, from: Self.pages[1], to: Self.pages[0])
        }

        /// Pressing "I'm up to…" and Back: at no frame are the series page
        /// and the picker both mounted (the crossfade mounted both for its
        /// 0.28 s), and each press lands on the other page, clear of the
        /// card's header and foot.
        @Test(arguments: SnapshotWindow.welcomePoses)
        func thePagesTakeTurns(_ pose: SnapshotWindow.Pose) async throws {
            let stage = try await Self.show(in: pose)
            defer { stage.hide() }
            let window = stage.window
            let welcome = try #require(stage.run.session.welcome)

            #expect(await SnapshotWindow.frames(until: { WelcomeWindow.mounted("welcome-card-series") }, limit: 600), "\(pose.name): the series page never showed")
            await SnapshotWindow.frames(untilStill: { Self.surface(in: window) })
            try await Self.expectClearOfTheEdges("welcome-card-series", in: window, label: "\(pose.name) first")

            let upTo = welcome.watching.answers.upTo
            let open = try #require(await stage.control(on: "welcome-card-series") { $0 == upTo || $0.hasPrefix(upTo) }, "\(pose.name): no \(upTo)")
            #expect(open.accessibilityActivate(), "\(pose.name): \(upTo) didn't take the press")
            try await Self.watchTurns(to: "welcome-card-picker", label: "\(pose.name) open")
            try await Self.expectClearOfTheEdges("welcome-card-picker", in: window, label: "\(pose.name) open")

            let back = welcome.actions.back
            let close = try #require(await stage.control(on: "welcome-card-picker") { $0 == back }, "\(pose.name): no \(back) on the picker")
            // The series page mounts anew, and records its own again
            for name in ["welcome-card-series", "welcome-card-logo"] { SnapshotFrames.frames[name] = nil }
            #expect(close.accessibilityActivate(), "\(pose.name): \(back) didn't take the press")
            try await Self.watchTurns(to: "welcome-card-series", label: "\(pose.name) back")
            try await Self.expectClearOfTheEdges("welcome-card-series", in: window, label: "\(pose.name) back")
        }

        /// Even a longer second season fits from the outset.
        @Test(arguments: [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.proMax])
        func theCardNeverShrinks(_ pose: SnapshotWindow.Pose) async throws {
            let stage = try await Self.show(in: pose, answers: ["/api/app/series/\(WelcomeTile.tulsaKing().seriesId)/history": Self.longSeason()])
            defer { stage.hide() }
            let window = stage.window
            let welcome = try #require(stage.run.session.welcome)
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["welcome-card-logo"] != nil }, limit: 600), "\(pose.name): the series never landed")
            await stage.historyLanded()
            await SnapshotWindow.frames(untilStill: { Self.surface(in: window) })
            let opening = try #require(Self.surface(in: window)).height

            func press(_ page: String, _ what: String, _ matches: @escaping (String) -> Bool) async throws {
                let control = try #require(await stage.control(on: page, where: matches), "\(pose.name): no \(what)")
                #expect(control.accessibilityActivate())
                for _ in 0..<60 {
                    await SnapshotWindow.frames(1)
                    let height = try #require(Self.surface(in: window)).height
                    #expect(abs(height - opening) < 1, "\(pose.name), \(what): from \(opening) to \(height)")
                }
                Measures.record("welcome card \(pose.name) \(what): \(opening)")
            }
            let upTo = welcome.watching.answers.upTo
            try await press("welcome-card-series", "up to") { $0.hasPrefix(upTo) }
            SnapshotPNG.save(window, as: "welcome-card-held-\(pose.name)")
            // The longest season sets the height before the first press.
            for number in ["2", "1"] {
                let season = Welcome.fill(welcome.watched.season, ["n": number])
                try await press("welcome-card-picker", "season \(number)") { $0.hasPrefix(season) }
            }
            let back = welcome.actions.back
            try await press("welcome-card-picker", "back") { $0 == back }
        }

        /// Deliberately stall the main thread during each switch. Even
        /// when frames are missed the target and visible height must agree.
        @Test(arguments: [0.0, 0.045])
        func theHeldTallSheetNeverSteps(stall: Double) async throws {
            let pose = SnapshotWindow.tall
            let stage = try await Self.show(in: pose)
            defer { stage.hide() }
            let window = stage.window
            let welcome = try #require(stage.run.session.welcome)

            let shown = await SnapshotWindow.frames(until: { Self.sheetSample(in: window) != nil }, limit: 600)
            try #require(shown, "the sheet never showed")
            var rising: [SheetSample] = []
            await SnapshotWindow.frames(untilStill: {
                let sample = Self.sheetSample(in: window)
                if let sample { rising.append(sample) }
                Self.note("rise \(rising.count): \(sample.map { "\($0)" } ?? "-") \(Self.scrollNote(in: window))")
                return sample?.height ?? 0
            }, quiet: 60)
            Self.expectKeepsHeight(rising, label: "opening")
            #expect(await SnapshotWindow.frames(until: { WelcomeWindow.mounted("welcome-card-series") }, limit: 600), "the series page never showed")
            // The history the picker draws, so its height doesn't change mid-swap.
            await stage.historyLanded()

            let upTo = welcome.watching.answers.upTo
            let open = try #require(await stage.control(on: "welcome-card-series") { $0 == upTo || $0.hasPrefix(upTo) })
            let opening = try await Self.sheetSamples(in: window, label: "open", stall: stall) { _ = open.accessibilityActivate() }
            Self.expectKeepsHeight(opening, label: "open")

            try await Task.sleep(for: .milliseconds(500))
            let back = welcome.actions.back
            let close = try #require(await stage.control(on: "welcome-card-picker") { $0 == back })
            let closing = try await Self.sheetSamples(in: window, label: "back", stall: stall) { _ = close.accessibilityActivate() }
            Self.expectKeepsHeight(closing, label: "back")
        }

        /// The series landing while the sheet rises never steps its height:
        /// released at `fraction` of the rise. A frame or a few in (a busy
        /// process: the full suite's order, 17 Dec, 500 to 531 in one frame
        /// then a glide to 480), or late, when the slide no longer hides a
        /// change of height: the card's facts are 10 pt shorter than their
        /// ghosts, and SwiftUI applied that detent unanimated (16 Dec, in 2
        /// runs of 8 under load).
        @Test(arguments: [0.0, 0.1, 0.25, 0.7])
        func theSeriesLandingInTheRiseNeverSteps(at fraction: Double) async throws {
            let gate = DemoGate(["/api/app/series/\(WelcomeTile.tulsaKing().seriesId)"])
            let stage = try await Self.show(in: SnapshotWindow.tall, gates: [gate])
            defer { stage.hide() }
            let window = stage.window

            var samples: [SheetSample] = []
            let shown = await SnapshotWindow.frames(until: { Self.sheetSample(in: window) != nil }, limit: 600)
            try #require(shown, "the sheet never showed")
            let presented = try #require(window.rootViewController?.presentedViewController)
            let rise = try #require(presented.transitionCoordinator, "the sheet showed after its rise").transitionDuration
            let release = CACurrentMediaTime() + rise * fraction
            await SnapshotWindow.frames(until: {
                if let sample = Self.sheetSample(in: window) { samples.append(sample) }
                return CACurrentMediaTime() >= release
            }, limit: 600)
            Self.note("rise \(fraction): \(rise) s, released with the rise \(presented.transitionCoordinator == nil ? "over" : "running")")
            await gate.open()
            await SnapshotWindow.frames(untilStill: {
                let sample = Self.sheetSample(in: window)
                if let sample { samples.append(sample) }
                return sample?.height ?? 0
            }, quiet: 60)
            #expect(await SnapshotWindow.frames(until: { SnapshotFrames.frames["welcome-card-logo"] != nil }, limit: 300), "the series never landed")
            Self.note("rise \(fraction): \(samples.map { "\($0.height)/\($0.target)" }.joined(separator: " "))")
            Self.expectKeepsHeight(samples, label: "rise \(fraction)")
        }

        /// The sheet each display frame for 1.5 s from `press`, the main
        /// thread blocked `stall` seconds after each.
        private static func sheetSamples(in window: UIWindow, label: String, stall: Double, press: () -> Void) async throws -> [SheetSample] {
            var samples: [SheetSample] = []
            press()
            for frame in 0..<90 {
                await SnapshotWindow.frames(1)
                if stall > 0 { usleep(useconds_t(stall * 1_000_000)) }
                let sample = try #require(sheetSample(in: window), "\(label): no sheet")
                samples.append(sample)
                note("\(label) \(frame): \(sample) \(scrollNote(in: window)) series \(SnapshotFrames.frames["welcome-card-series"].map { "\($0.height)" } ?? "-")/\(WelcomeWindow.mounted("welcome-card-series")) picker \(SnapshotFrames.frames["welcome-card-picker"].map { "\($0.height)" } ?? "-")/\(WelcomeWindow.mounted("welcome-card-picker"))")
                if frame % 3 == 0 {
                    SnapshotPNG.save(window, as: "welcome-sheet-\(label)-\(String(format: "%02d", frame))")
                }
            }
            return samples
        }

        /// A failing run's frames, in `welcome-sheet.txt`.
        private static func note(_ line: String) {
            Measures.record(line, file: "welcome-sheet")
        }

        /// The sheet's vertical scroll view as laid out: what the measure reads.
        private static func scrollNote(in window: UIWindow) -> String {
            guard let root = window.rootViewController?.presentedViewController?.viewIfLoaded else { return "no sheet" }
            var queue: [UIView] = [root]
            while !queue.isEmpty {
                let view = queue.removeFirst()
                if let scroll = view as? UIScrollView, scroll.contentSize.height > 0, scroll.contentSize.width >= scroll.bounds.width - 1 {
                    return "content \(scroll.contentSize.height) inset \(scroll.adjustedContentInset.top)/\(scroll.adjustedContentInset.bottom) bounds \(scroll.bounds.height)"
                }
                queue.append(contentsOf: view.subviews)
            }
            return "no scroll"
        }

        /// The sheet at one frame: its height on screen (the presentation
        /// layer), the height it's headed for (the model layer) and when.
        struct SheetSample: CustomStringConvertible {
            let time: CFTimeInterval
            let height: CGFloat
            let target: CGFloat

            var description: String {
                "t \(String(format: "%.3f", time)) sheet \(height) target \(target)"
            }
        }

        private static func sheetSample(in window: UIWindow) -> SheetSample? {
            guard let view = SnapshotWindow.presentedView(in: window) else { return nil }
            let layer = view.layer
            return SheetSample(time: CACurrentMediaTime(), height: (layer.presentation() ?? layer).bounds.height, target: layer.bounds.height)
        }

        private static func expectKeepsHeight(_ samples: [SheetSample], label: String) {
            guard let opening = samples.first?.height else {
                Issue.record("\(label): no frames")
                return
            }
            #expect(samples.allSatisfy { abs($0.height - opening) < 1 && abs($0.target - opening) < 1 }, "\(label) moved from \(opening)")
        }

        // MARK: Helpers

        /// The contract's history with 24 episodes in the chosen season.
        static func longSeason(at index: Int = 1) throws -> String {
            var history = try #require(try JSONSerialization.jsonObject(with: Data(DemoContract.answer("series-history/new").utf8)) as? [String: Any])
            var seasons = try #require(history["seasons"] as? [[String: Any]])
            let episodes = try #require(seasons[index]["episodes"] as? [[String: Any]])
            seasons[index]["episodes"] = (1...24).map { number in
                episodes[0].merging(["episodeNumber": number, "code": String(format: "S%02dE%02d", index + 1, number)]) { $1 }
            }
            history["seasons"] = seasons
            return try String(decoding: JSONSerialization.data(withJSONObject: history), as: UTF8.self)
        }

        /// The welcome on Watching with the series card just asked for.
        private static func show(in pose: SnapshotWindow.Pose, gates: [DemoGate] = [], answers: [String: String] = [:]) async throws -> WelcomeWindow {
            let stage = try await WelcomeWindow(at: .watching, in: pose, gates: gates, answers: answers)
            stage.openCard(.watching, tile: .tulsaKing())
            return stage
        }

        /// Frame by frame through the swap: never both pages, and it ends on `target` alone.
        private static func watchTurns(to target: String, label: String) async throws {
            var landed = false
            for _ in 0..<120 {
                await SnapshotWindow.frames(1)
                let drawn = pages.filter(WelcomeWindow.mounted)
                #expect(drawn.count <= 1, "\(label): \(drawn) drawn at once")
                if drawn == [target] {
                    landed = true
                }
            }
            #expect(landed, "\(label): never reached \(target)")
            #expect(pages.filter(WelcomeWindow.mounted) == [target], "\(label): didn't settle on \(target)")
        }

        /// At rest, the page's top (and the logo's) is under the card's
        /// header, never cut by it, and its foot inside the card, so nothing
        /// runs under the welcome's floating foot (the card covers it
        /// closed) or off the sheet.
        private static func expectClearOfTheEdges(_ page: String, in window: UIWindow, label: String) async throws {
            let isSeries = page == "welcome-card-series"
            #expect(
                await SnapshotWindow.frames(until: {
                    SnapshotFrames.frames[page] != nil && (!isSeries || SnapshotFrames.frames["welcome-card-logo"] != nil)
                }, limit: 600),
                "\(label): \(page) (and its logo) never showed"
            )
            await SnapshotWindow.settle()
            try await Task.sleep(for: .milliseconds(400))
            let frame = try #require(SnapshotFrames.frames[page])
            let header = try #require(headerBottom(in: window), "\(label): no header")
            let surface = try #require(surface(in: window), "\(label): no card surface")
            #expect(frame.minY >= header - 0.5, "\(label): the page's top \(frame.minY) is under the header (\(header))")
            if isSeries {
                let logo = try #require(SnapshotFrames.frames["welcome-card-logo"], "\(label): no logo")
                #expect(logo.minY >= header - 0.5, "\(label): the logo's top \(logo.minY) is cut by the header (\(header))")
            }
            #expect(frame.maxY <= surface.maxY + 0.5, "\(label): the page's foot \(frame.maxY) runs past the card's (\(surface.maxY))")
        }

        /// The foot of the card's header: closed and open wide its Close row,
        /// held tall the sheet's bar.
        private static func headerBottom(in window: UIWindow) -> CGFloat? {
            if WelcomeWindow.mounted("welcome-card-header"), let row = SnapshotFrames.frames["welcome-card-header"] {
                return row.maxY
            }
            guard let sheet = sheetFrame(in: window) else { return nil }
            return NavigationBars.shown(in: window)
                .map { $0.convert($0.bounds, to: window) }
                .filter { $0.intersects(sheet) }
                .map(\.maxY)
                .max()
        }

        /// The card's surface: the closed card or the wide modal, or held tall the sheet.
        private static func surface(in window: UIWindow) -> CGRect? {
            if WelcomeWindow.mounted("overlay-surface"), let card = SnapshotFrames.frames["overlay-surface"] {
                return card
            }
            return sheetFrame(in: window)
        }

        private static func sheetFrame(in window: UIWindow) -> CGRect? {
            guard let sheet = window.rootViewController?.presentedViewController?.view else { return nil }
            return sheet.convert(sheet.bounds, to: window)
        }
    }
}
