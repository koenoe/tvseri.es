import Core
import SwiftUI
import Testing
import UIKit
import WebKit
@testable import tvseries

extension WindowSuites {
    /// Settings' Connected apps through the shell's own host, in every Duo
    /// pose, on the contract's answers: the cards in the server's order and
    /// words, the sign-in sheet's toolbar, and how long each takes to show.
    @MainActor
    struct ConnectedAppsSettingsTests {
        @Test(arguments: ["closed", "tall", "wide"])
        func theLinkedServiceShowsItsStatusWithItsMoment(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let answer = try Self.contract("connections/linked.json")
            // The process's first window pays for fonts and the Kit once,
            // whatever it shows; the open measured is a warm one
            let warm = try await show(pose: pose, answer: answer)
            _ = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("pass-netflix", in: warm.bounds) }, limit: 300)
            warm.isHidden = true

            let clock = ContinuousClock()
            let watch = MainThreadWatch("connected apps \(poseName)")
            let started = clock.now
            let window = try await show(pose: pose, answer: answer)
            defer { window.isHidden = true }
            let shown = await SnapshotWindow.frames(until: { SnapshotFrames.isShown("pass-netflix", in: window.bounds) }, limit: 300)
            let elapsed = clock.now - started
            let longest = watch.stop()
            #expect(shown, "\(poseName): Netflix's pass never showed")
            Measures.record("connected apps \(poseName): first pass \(elapsed.ms) ms, longest main-thread wait \(longest.ms) ms")
            #expect(longest < Self.budget, "\(poseName): the main thread stalled \(longest.ms) ms")

            let status = await element(in: window) { $0.contains("Last sync ") }
            #expect(status != nil, "\(poseName): no status line with its moment")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-\(poseName).png"))
            }
        }

        @Test(arguments: ["closed", "tall", "wide"])
        func aServiceToConnectShowsItsStepsAndConnect(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await show(pose: pose, answer: Self.contract("connections/signed-out.json"))
            defer { window.isHidden = true }

            let connect = await element(in: window) { $0 == "Connect again" }
            #expect(connect != nil, "\(poseName): the signed-out card opens first with Connect again")
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-signed-out-\(poseName).png"))
            }
        }

        /// A link whose first sync is still to start opens on How far back
        /// (Since, the day, Everything) and Sync now, as the web's card.
        @Test(arguments: ["closed", "tall", "wide"])
        func aFirstSyncStillToStartAsksHowFarBack(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await show(pose: pose, answer: Self.contract("connections/first-sync.json"))
            defer { window.isHidden = true }

            let syncNow = await element(in: window) { $0 == "Sync now" }
            #expect(syncNow != nil, "\(poseName): no Sync now")
            #expect(AccessibilityTree.first(in: window, where: { $0 == "How far back" }) != nil, "\(poseName): no How far back")
            let scope = try #require(try JSONDecoder().decode(ConnectedApps.self, from: Data(Self.contract("connections/first-sync.json").utf8)).cards.first?.scope)
            #expect(AccessibilityTree.first(in: window, where: { $0 == scope.words.everything }) != nil, "\(poseName): no Everything")
            for choice in scope.choices {
                #expect(AccessibilityTree.first(in: window, where: { $0 == choice.label }) != nil, "\(poseName): no \(choice.label)")
            }
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-first-sync-\(poseName).png"))
            }
        }

        /// Connected apps pushes in without a dropped frame, and its
        /// passes' prewarm, at rest after the push, drops none either: the
        /// first issue's cost is paid unseen, never moved into the push
        @Test(arguments: ["closed", "tall"])
        func connectedAppsPushesInAndPrewarmsWithoutADroppedFrame(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let model = DemoServices.model(.signedIn, answers: ["/api/app/me/connections": try Self.contract("connections/none.json")])
            await model.refresh()
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(SettingsHost(navigation: SettingsNavigation(), bar: pose.bar).environment(model), in: pose)
            defer { window.isHidden = true }
            AccessibilityTree.enable()
            let row = try #require(await element(in: window) { $0.hasPrefix(String(localized: .connectedApps)) }, "\(poseName): no Connected apps row")
            _ = await SnapshotWindow.settle()
            let runs = PassPrewarmRuns.count
            let frames = FrameGaps()
            _ = row.accessibilityActivate()
            // The push, then the prewarm's stages at rest: its unseen
            // Netflix pass never reaches VoiceOver beside the real row
            // (the tree's walk can reach one element twice, by its view and
            // by its parent's elements: counted once per place on screen)
            // Read from the frame the push has rested (half a second in)
            var heard: [String: String] = [:]
            var frame = 0
            await SnapshotWindow.frames(until: {
                frame += 1
                guard frame > 30 else { return false }
                for element in AccessibilityTree.elements(in: window, where: { $0.hasPrefix("Netflix") }) {
                    heard[NSCoder.string(for: element.accessibilityFrame.integral)] = element.accessibilityLabel ?? ""
                }
                return false
            }, limit: 90)
            let report = frames.stop()
            #expect(heard.count <= 1, "\(poseName): the prewarm's pass reached VoiceOver: \(heard)")
            Measures.record("connected apps push \(poseName): \(report.frames) frames at \(Int(report.rate)) Hz, \(report.droppedAfterFirst) dropped, longest \(report.longest.ms) ms at \(report.longestAt)")
            #expect(PassPrewarmRuns.count == runs + 1, "\(poseName): the prewarm ran \(PassPrewarmRuns.count - runs)×")
            #expect(report.droppedAfterFirst == 0, "\(poseName): \(report.droppedAfterFirst) dropped pushing in and prewarming (longest \(report.longest.ms) ms at \(report.longestAt))")
        }

        /// A signed-out pass says why first, with Connect again in its head
        /// and its last watched under, never the live face (17 Dec: the
        /// answer's lastWatched drew it live and hid why)
        @Test(arguments: ["closed", "wide"])
        func aSignedOutPassSaysWhyAndConnectsAgain(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let answer = try Self.contract("connections/signed-out.json")
            let card = try #require(try JSONDecoder().decode(ConnectedApps.self, from: Data(answer.utf8)).cards.first)
            let reconnect = try #require(card.reconnect)
            let window = try await show(pose: pose, answer: answer)
            defer { window.isHidden = true }
            #expect(await element(in: window) { $0 == reconnect } != nil, "\(poseName): no why")
            #expect(await element(in: window) { $0 == card.connect } != nil, "\(poseName): no Connect again")
            if let last = card.lastWatched {
                #expect(await element(in: window) { $0.hasPrefix(last.heading) && $0.contains(last.title) } != nil, "\(poseName): no last watched")
                #expect(AccessibilityTree.first(in: window) { $0 == last.heading.uppercased() } == nil, "\(poseName): the live face on a signed-out pass")
            }
            _ = await SnapshotWindow.settle()
            Self.shoot(window, "settings-connected-apps-signed-out-pass-\(poseName)")
        }

        /// A pass's status line never wraps (spec §1.1): a long service
        /// and profile name ends in an ellipsis on its one 24 line, closed
        /// (the narrowest) and open wide, beside the list and without it
        @Test(arguments: ["linked", "first-sync", "signed-out"], ["closed", "wide", "wide-collapsed"])
        func aLongStatusStaysOnOneLine(_ name: String, _ form: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { form.hasPrefix($0.name) })
            let answer = try Self.contract("connections/\(name).json")
                .replacing("Robin", with: "Alexandra Montgomery-Whitfield")
                .replacing("\"name\": \"Netflix\"", with: "\"name\": \"Netflix Standard with Adverts\"")
            let window = try await show(pose: pose, answer: answer, collapsed: form.hasSuffix("collapsed"))
            defer { window.isHidden = true }
            _ = await element(in: window) { $0.hasPrefix("Netflix Standard") }
            _ = await SnapshotWindow.settle()
            let status = try #require(SnapshotFrames.frames["pass-status-netflix"], "\(name): no status line")
            #expect(status.height <= 24.5, "\(name) \(form): the status wrapped to \(status.height)")
            Self.shoot(window, "settings-connected-apps-long-\(name)-\(form)")
        }

        /// Settings' dense glass, closed and open wide: over bright art a
        /// near-black grey, the art at most a faint shift (owner, 16 Dec:
        /// open wide over Home, the plain glass let the art through behind
        /// the cards)
        @Test(arguments: ["closed", "tall", "wide"])
        func settingsCardShowsNothingOfThePageBehind(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            var drawn: [Bool: (image: UIImage, surface: CGRect)] = [:]
            for overArt in [false, true] {
                let window = try await show(pose: pose, answer: Self.contract("connections/linked.json"), overArt: overArt)
                _ = await element(in: window) { $0.hasPrefix("Netflix") }
                _ = await SnapshotWindow.settle()
                // Held tall the system sheet, which records no frame: its
                // foot, under the list
                let sheet = CGRect(x: 0, y: pose.size.height / 2, width: pose.size.width, height: pose.size.height / 2)
                let surface = try #require(SnapshotFrames.frames["overlay-surface"] ?? (poseName == "tall" ? sheet : nil), "\(poseName): no card")
                let image = SnapshotWindow.draw(window)
                drawn[overArt] = (image, surface)
                window.isHidden = true
                if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                    SnapshotPNG.write(image, to: URL(filePath: folder).appending(path: "settings-connected-apps-\(overArt ? "over-art" : "over-ground")-\(poseName).png"))
                }
            }
            let ground = try #require(drawn[false]), art = try #require(drawn[true])
            // The card's empty corners: the sidebar's foot and the header's
            // far end, away from every card and logo
            let surface = ground.surface
            let points = [
                CGPoint(x: surface.minX + 40, y: surface.maxY - 40),
                CGPoint(x: surface.maxX - 40, y: surface.maxY - 40),
                // Held tall the middle is a pass's picture: beside the column
                CGPoint(x: poseName == "tall" ? surface.maxX - 20 : surface.midX, y: surface.minY + 6),
            ]
            // The shared glass undarkened (Synopsis' and every other card's
            // fill), over the same art, for the comparison
            let plain = try SnapshotWindow.show(
                ZStack {
                    SettingsHost.art.ignoresSafeArea()
                    CardLiquidGlassFill().padding(Spacing.s8)
                },
                in: pose
            )
            _ = await SnapshotWindow.settle()
            let glass = SnapshotWindow.draw(plain)
            plain.isHidden = true
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(glass, to: URL(filePath: folder).appending(path: "plain-glass-over-art-\(poseName).png"))
            }
            for point in points {
                let a = try Self.pixel(ground.image, at: point), b = try Self.pixel(art.image, at: point)
                let c = try Self.pixel(glass, at: point)
                let shift = zip(a, b).map { abs(Int($0) - Int($1)) }.max() ?? 0
                let tinge = (b.max() ?? 0) - (b.min() ?? 0)
                Measures.record("settings card \(poseName) at \(Int(point.x)),\(Int(point.y)): over the ground \(a), over art \(b); the plain glass over art \(c)")
                // Glass, so the art may shift it, faintly: a near-black grey
                #expect(shift <= 16, "\(poseName): the art shows through at \(point): \(a) over the ground, \(b) over art")
                #expect(tinge <= 16, "\(poseName): the art tinges it at \(point): \(b)")
            }
        }

        /// One pixel's RGB, the point in the window's points
        static func pixel(_ image: UIImage, at point: CGPoint) throws -> [UInt8] {
            let cg = try #require(image.cgImage)
            var bytes = [UInt8](repeating: 0, count: 4)
            let context = try #require(CGContext(
                data: &bytes, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            let x = (point.x * image.scale).rounded(.down), y = (point.y * image.scale).rounded(.down)
            context.draw(cg, in: CGRect(x: -x, y: -(CGFloat(cg.height) - y - 1), width: CGFloat(cg.width), height: CGFloat(cg.height)))
            return Array(bytes.prefix(3))
        }

        /// Open wide, the list's button puts it away for the section's room
        /// and brings it back, named as the Library's ("Hide menu", "Show
        /// menu"), the column moving without a dropped frame
        @Test func openWideTheListGoesAwayAndComesBack() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "wide" })
            let window = try await show(pose: pose, answer: Self.contract("connections/linked.json"))
            defer { window.isHidden = true }
            _ = await element(in: window) { $0.hasPrefix("Netflix") }
            _ = await SnapshotWindow.settle()
            Self.shoot(window, "settings-connected-apps-sidebar-open-wide")

            let hide = try #require(await element(in: window) { $0 == "Hide menu" }, "no Hide menu")
            #expect(AccessibilityTree.first(in: window, where: { $0.hasPrefix("Profile") }) != nil)
            // The shot and the walks above leave work behind: still again
            // before counting, so the first frame counted is the toggle's
            _ = await SnapshotWindow.settle()
            let bodies = LayoutProbe.counts
            let frames = FrameGaps()
            let tap = MainThreadWatch("sidebar collapse")
            _ = hide.accessibilityActivate()
            // The tap's own work, then the slide (`SidebarColumns`), with
            // nothing of the test's own in those frames
            await SnapshotWindow.frames(2)
            let tapWork = tap.stop()
            await SnapshotWindow.frames(38)
            let collapse = frames.stop()
            let show = await element(in: window) { $0 == "Show menu" }
            _ = await SnapshotWindow.settle()
            let list = (LayoutProbe.counts[.connectedAppsBody] ?? 0) - (bodies[.connectedAppsBody] ?? 0)
            let cards = (LayoutProbe.counts[.passBody] ?? 0) - (bodies[.passBody] ?? 0)
            let sidebar = (LayoutProbe.counts[.settingsListBody] ?? 0) - (bodies[.settingsListBody] ?? 0)
            // The cause of a dropped first frame (17 Dec): the toggle
            // re-evaluated the list and every card (now pass) under it
            #expect(list == 0 && cards == 0, "putting the sidebar away re-evaluated the list \(list)× and the passes \(cards)×")
            #expect(sidebar == 0, "putting the sidebar away re-evaluated its own rows \(sidebar)×")
            Measures.record("settings sidebar collapse: the tap's main-thread work \(tapWork.ms) ms; \(collapse.frames) frames at \(Int(collapse.rate)) Hz, \(collapse.droppedAfterFirst) dropped after the tap's frame, longest \(collapse.longest.ms) ms at frame \(collapse.longestAt)")
            #expect(show != nil, "no Show menu once collapsed")
            #expect(AccessibilityTree.first(in: window, where: { $0.hasPrefix("Profile") }) == nil, "the list stayed")
            // The slide itself, from the frame after the tap's: none missed
            #expect(collapse.droppedAfterFirst == 0, "\(collapse.droppedAfterFirst) frames dropped in the slide (longest \(collapse.longest.ms) ms at frame \(collapse.longestAt))")
            // The tap's own frame: the page's one relayout at its new width
            // and the bar's button swapping its words, 5 to 13 ms measured
            // (Debug, simulator, 17 Dec; the 13 the process's first); a rise
            // past this line fails
            #expect(tapWork <= Self.collapseTapBudget, "the tap's main-thread work grew to \(tapWork.ms) ms")
            Self.shoot(window, "settings-connected-apps-sidebar-collapsed-wide")

            _ = show?.accessibilityActivate()
            #expect(await element(in: window) { $0 == "Hide menu" } != nil, "the list didn't come back")
        }

        /// Every section open wide with the list put away, at the full
        /// width it takes then (no measure caps it), to look at
        @Test(arguments: [SettingsSection.profile, .passkeys, .services, .yourData, .acknowledgements])
        func everySectionTakesTheRoomTheListLeaves(_ section: SettingsSection) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "wide" })
            let window = try await show(pose: pose, answer: Self.contract("connections/linked.json"), section: section, collapsed: true)
            defer { window.isHidden = true }
            #expect(await element(in: window) { $0 == "Show menu" } != nil, "\(section): the list isn't put away")
            _ = await SnapshotWindow.settle()
            Self.shoot(window, "settings-\(section.rawValue)-collapsed-wide")
        }

        /// How it works from a card still to connect: its button beside
        /// Connect opens the page over Connected apps, the drawing in the
        /// server's words (one element, its sentence), the drawing that
        /// fits the pose's width
        /// How it works (spec §1.8): in full under the services while
        /// nothing is connected; once a pass is issued, a row at the
        /// stack's end that pushes its page
        @Test(arguments: ["closed", "tall", "wide"])
        func howItWorksShowsInFullThenAsARow(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let none = try Self.contract("connections/none.json")
            let page = try JSONDecoder().decode(ConnectedApps.self, from: Data(none.utf8))
            let window = try await show(pose: pose, answer: none)
            #expect(await element(in: window) { $0 == page.howItWorks.label } != nil, "\(poseName): no drawing while nothing is connected")
            window.isHidden = true

            let linked = try await show(pose: pose, answer: Self.contract("connections/linked.json"))
            defer { linked.isHidden = true }
            #expect(AccessibilityTree.first(in: linked) { $0 == page.howItWorks.label } == nil, "\(poseName): the drawing beside a pass")
            let row = try #require(await element(in: linked) { $0 == page.howItWorks.open }, "\(poseName): no How it works row")
            _ = row.accessibilityActivate()
            #expect(await element(in: linked) { $0 == page.howItWorks.label } != nil, "\(poseName): the row didn't open the drawing")
            _ = await SnapshotWindow.settle()
            try? await Task.sleep(for: .milliseconds(900))
            Self.shoot(linked, "settings-how-it-works-\(poseName)")
        }

        /// A live pass: its week on the pass (the card's own marks), and
        /// its page the marks before the one it shows. Open wide the blocks
        /// stand beside the pass, clear of the side bar.
        @Test(arguments: ["closed", "tall", "wide", "wide-collapsed"])
        func aLivePassShowsItsWeekAndItsPageTheLatestMarks(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { poseName.hasPrefix($0.name) })
            let live = try Self.movedToNow(Self.contract("connection-detail/live.json"))
            let detail = try JSONDecoder().decode(ConnectionDetail.self, from: Data(live.utf8))
            let activity = try #require(detail.activity)
            let answer = try Self.contract("connections/linked.json")
            let week = try #require(try JSONDecoder().decode(ConnectedApps.self, from: Data(answer.utf8)).cards.first?.week)
            let window = try await show(pose: pose, answer: answer, more: ["/api/app/me/connections/netflix": live], collapsed: poseName.hasSuffix("collapsed"))
            defer { window.isHidden = true }
            #expect(await element(in: window) { $0 == week.title } != nil, "\(poseName): no week on the pass")
            try await openPass("Netflix", in: window)
            // Each row has its day, worded on this phone's calendar
            let day = RelativeDate.when(activity.marks[1].at.date, now: .now, timeZone: .current)
            #expect(await element(in: window) { $0.contains(day) } != nil, "\(poseName): no \(day)")
            for mark in activity.marks.dropFirst().prefix(3) {
                #expect(await element(in: window) { $0.contains(mark.title) && $0.contains(mark.code) } != nil, "\(poseName): no \(mark.code)")
            }
            _ = await SnapshotWindow.settle()
            Self.shoot(window, "settings-connected-apps-live-\(poseName)")
            if poseName.hasPrefix("wide") {
                let page = try #require(SnapshotFrames.frames["pass-page"])
                #expect(abs(page.minX - 483) < 1 && abs(page.maxX - (window.bounds.width - pose.bar - Spacing.s16)) < 1, "\(poseName): the blocks at \(page)")
            }
        }

        /// A link with no marks yet (production's Netflix and Apple TV+):
        /// its page draws no empty marks list, the profile and the Sync
        /// row, then Disconnect
        @Test(arguments: ["closed", "wide"])
        func aLinkWithNoRecentMarksDrawsNoActivity(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let answer = try Self.contract("connections/linked.json")
            let page = try JSONDecoder().decode(ConnectedApps.self, from: Data(answer.utf8))
            let card = try #require(page.cards.first)
            let profile = try #require(card.profile)
            var detail = try JSONSerialization.jsonObject(with: Data(Self.contract("connection-detail/live.json").utf8)) as? [String: Any] ?? [:]
            let heading = ((detail["activity"] as? [String: Any])?["words"] as? [String: Any])?["latest"] as? String ?? "-"
            detail["activity"] = NSNull()
            let quiet = try String(decoding: JSONSerialization.data(withJSONObject: detail), as: UTF8.self)
            let window = try await show(pose: pose, answer: answer, more: ["/api/app/me/connections/\(card.id)": quiet])
            defer { window.isHidden = true }
            try await openPass(card.name, in: window)
            #expect(await element(in: window) { $0.contains(profile.line) } != nil, "\(poseName): no profile row")
            let disconnect = try #require(card.disconnect)
            #expect(await element(in: window) { $0 == disconnect.label } != nil, "\(poseName): no Disconnect")
            _ = await SnapshotWindow.settle()
            #expect(AccessibilityTree.first(in: window) { $0.uppercased().contains(heading.uppercased()) } == nil, "\(poseName): a marks list with nothing in it")
            Self.shoot(window, "settings-connected-apps-linked-quiet-\(poseName)")
        }

        /// Plex (spec §1.7): not connected, a row under Media server;
        /// waiting, a pass in the stack with its URL masked until Show,
        /// which reads it and shows it whole, and the steps; live, its
        /// last scrobble on the pass. The options are on its page.
        @Test(arguments: ["none", "plex-wait", "plex-receiving"], ["closed", "wide"])
        func plexDrawsEachStateAndShowReadsTheURL(_ state: String, _ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let answer = try Self.contract("connections/\(state).json")
            let plex = try #require(try JSONDecoder().decode(ConnectedApps.self, from: Data(answer.utf8)).plex)
            let live = try Self.movedToNow(Self.contract("plex/live.json"))
            let window = try await show(pose: pose, answer: answer, more: state == "plex-receiving" ? ["/api/app/me/plex": live] : [:])
            defer { window.isHidden = true }
            #expect(await element(in: window) { $0.hasPrefix("Plex") } != nil, "\(state) \(poseName): no Plex")
            if plex.create != nil {
                #expect(await element(in: window) { $0.contains("Needs Plex Pass") } != nil, "no group note")
                #expect(SnapshotFrames.frames["pass-plex"] == nil, "\(poseName): a pass for Plex not connected")
            } else if state == "plex-wait" {
                let field = try #require(plex.url)
                let show = try #require(await element(in: window) { $0 == field.words.show }, "\(poseName): no Show")
                _ = show.accessibilityActivate()
                let url = try JSONDecoder().decode([String: String].self, from: Data(Self.contract("plex-url/url.json").utf8))["url"] ?? ""
                #expect(await element(in: window) { $0 == url } != nil, "\(poseName): Show didn't show the URL")
                #expect(await element(in: window) { $0 == field.words.hide } != nil, "no Hide")
            } else {
                let last = try #require(plex.lastWatched)
                #expect(await element(in: window) { $0.contains(last.title) } != nil, "\(poseName): no last scrobble on the pass")
                try await openPass("Plex", in: window)
                // No header title on a pass's page: the pass is its title
                if poseName == "closed" {
                    #expect(AccessibilityTree.first(in: window) { $0 == String(localized: .settings) } == nil, "a pass's page titled Settings")
                }
                let options = try #require(plex.options)
                #expect(await element(in: window) { $0.hasPrefix(options.pause.title) } != nil, "no Pause")
                // No play has named an account: the switch is off on Everyone
                let onlyYou = try #require(await element(in: window) { $0 == options.who.me.label }, "no \(options.who.me.label)")
                #expect(onlyYou.accessibilityTraits.contains(.notEnabled), "\(state): \(options.who.me.label) can be picked with no account")
            }
            _ = await SnapshotWindow.settle()
            Self.scroll(window, to: plex.create != nil ? "connected-apps" : "pass-plex")
            _ = await SnapshotWindow.settle()
            Self.shoot(window, "settings-connected-apps-\(state)-\(poseName)")
        }

        /// Before the first sync, the newest entry the link read; and the
        /// titles a sync won't match, each with Forget
        @Test(arguments: ["closed", "wide"])
        func aCardShowsItsNewestEntryAndWhatItWontMatch(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let waiting = try JSONDecoder().decode(ConnectionDetail.self, from: Data(Self.contract("connection-detail/waiting.json").utf8))
            let remembered = try JSONDecoder().decode(ConnectionDetail.self, from: Data(Self.contract("connection-detail/not-this-show.json").utf8))
            var both = try JSONSerialization.jsonObject(with: Data(Self.contract("connection-detail/waiting.json").utf8)) as? [String: Any] ?? [:]
            both["notThisShow"] = (try JSONSerialization.jsonObject(with: Data(Self.contract("connection-detail/not-this-show.json").utf8)) as? [String: Any])?["notThisShow"]
            let answer = try String(decoding: JSONSerialization.data(withJSONObject: both), as: UTF8.self)
            let window = try await show(pose: pose, answer: Self.contract("connections/first-sync.json"), more: ["/api/app/me/connections/netflix": answer])
            defer { window.isHidden = true }
            // The pass's page holds the link's detail
            try await openPass("Netflix", in: window)
            let latest = try #require(waiting.latest)
            let prefix = latest.at.prefix.trimmingCharacters(in: .whitespaces)
            #expect(await element(in: window) { $0.contains(latest.title) && $0.contains(prefix) } != nil, "\(poseName): no newest entry")
            let item = try #require(remembered.notThisShow?.items.first)
            try await unfold(remembered.notThisShow?.title, in: window)
            #expect(await element(in: window) { $0 == item.forgetLabel } != nil, "\(poseName): no Forget")
            _ = await SnapshotWindow.settle()
            Self.shoot(window, "settings-connected-apps-waiting-\(poseName)")
        }

        /// Forget takes the row away; refused, the row comes back (the
        /// web's `ServiceNotThisShow`)
        @Test(arguments: [false, true])
        func forgetTakesTheRowAwayAndARefusalBringsItBack(_ refused: Bool) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            let answer = try Self.contract("connection-detail/not-this-show.json")
            let item = try #require(try JSONDecoder().decode(ConnectionDetail.self, from: Data(answer.utf8)).notThisShow?.items.first)
            let failures = refused ? ["DELETE /api/app/me/connections/netflix/not-this-show": 500] : [:]
            let window = try await show(pose: pose, answer: Self.contract("connections/first-sync.json"), more: ["/api/app/me/connections/netflix": answer], failures: failures)
            defer { window.isHidden = true }
            try await openPass("Netflix", in: window)
            try await unfold(JSONDecoder().decode(ConnectionDetail.self, from: Data(answer.utf8)).notThisShow?.title, in: window)
            let forget = try #require(await element(in: window) { $0 == item.forgetLabel }, "no Forget")
            _ = forget.accessibilityActivate()
            _ = await SnapshotWindow.settle()
            try? await Task.sleep(for: .milliseconds(400))
            _ = await SnapshotWindow.settle()
            let still = AccessibilityTree.first(in: window) { $0 == item.forgetLabel } != nil
            #expect(still == refused, refused ? "a refused Forget lost its row" : "Forget kept its row")
        }

        /// To review: the groups and their asks; Skip takes its item away
        /// as the server agrees, a fix too, its toast said
        @Test(arguments: ["closed", "tall", "wide"])
        func theReviewListsItsGroupsAndSkipTakesAnItemAway(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let answer = try Self.contract("connection-detail/review.json")
            let review = try #require(try JSONDecoder().decode(ConnectionDetail.self, from: Data(answer.utf8)).review)
            let window = try await show(pose: pose, answer: Self.contract("connections/linked.json"), more: ["/api/app/me/connections/netflix": answer])
            defer { window.isHidden = true }
            try await openPass("Netflix", in: window)
            // One row; it opens in place
            let row = try #require(await element(in: window) { $0.hasPrefix(review.title) }, "\(poseName): no To review")
            _ = row.accessibilityActivate()
            for group in review.groups where !group.items.isEmpty {
                #expect(await element(in: window) { $0.hasPrefix(group.name) } != nil, "\(poseName): no \(group.name)")
            }
            let item = try #require(review.groups.first { $0.id == .notFound }?.items.first)
            #expect(await element(in: window) { $0.hasPrefix(item.title) } != nil, "\(poseName): no \(item.title)")
            _ = await SnapshotWindow.settle()
            Self.shoot(window, "settings-connected-apps-review-\(poseName)")

            // The item's own Skip says whose it is
            let skip = try #require(AccessibilityTree.first(in: window) { $0 == "\(review.words.skip): \(item.title)" }, "\(poseName): no Skip on \(item.title)")
            _ = skip.accessibilityActivate()
            #expect(await gone(in: window) { $0.hasPrefix(item.title) }, "\(poseName): Skip kept \(item.title)")
        }

        /// The fixture's instants moved so its newest is a minute ago
        private static func movedToNow(_ json: String) throws -> String {
            let instants = json.matches(of: /"at": (\d{13})/).compactMap { Double($0.output.1) }
            let newest = try #require(instants.max())
            let shift = (Date.now.timeIntervalSince1970 - 60) * 1000 - newest
            return json.replacing(/"at": (\d{13})/) { match in
                "\"at\": \(Int64((Double(match.output.1) ?? 0) + shift))"
            }
        }

        /// The page scrolled so a recorded frame's top sits near the top
        /// (Plex's card is under seven services)
        private static func scroll(_ window: UIWindow, to frameName: String) {
            guard let target = SnapshotFrames.frames[frameName] else { return }
            var scrolls: [UIScrollView] = []
            func walk(_ view: UIView) {
                if let scroll = view as? UIScrollView, scroll.contentSize.height > scroll.bounds.height + 1 { scrolls.append(scroll) }
                view.subviews.forEach(walk)
            }
            walk(window)
            guard let scroll = scrolls.max(by: { $0.contentSize.height < $1.contentSize.height }) else { return }
            let top = scroll.convert(scroll.bounds, to: window).minY + scroll.adjustedContentInset.top
            let room = scroll.contentSize.height + scroll.adjustedContentInset.bottom - scroll.bounds.height
            let y = min(max(-scroll.adjustedContentInset.top, scroll.contentOffset.y + target.minY - top - 16), room)
            scroll.setContentOffset(CGPoint(x: scroll.contentOffset.x, y: y), animated: false)
        }

        private static func shoot(_ window: UIWindow, _ name: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "\(name).png"))
        }

        /// How far back's day folds "Sync since" open under the row, in the
        /// card, never a sheet or a popover (DESIGN.md, Date panel); a day
        /// picked folds it away with the day on the button
        @Test(arguments: ["closed", "tall", "wide"])
        func theDayFoldsItsPickerOpenInTheCard(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await show(pose: pose, answer: Self.contract("connections/first-sync.json"))
            defer { window.isHidden = true }
            // How far back's day is on the pass's page
            try await openPass("Netflix", in: window)
            let day = try #require(await element(in: window) { $0.hasPrefix("Sync since ") }, "\(poseName): no day button")
            let before = day.accessibilityLabel
            _ = await SnapshotWindow.settle()
            let folded = try #require(SnapshotFrames.frames["pass-page"], "no page")
            // Held tall Settings is itself a sheet: nothing more may present
            let presented = Self.topPresented(window)
            _ = day.accessibilityActivate()
            #expect(await element(in: window) { $0 == "Previous month" } != nil, "\(poseName): the picker didn't open")
            #expect(Self.topPresented(window) === presented, "\(poseName): the picker presented")
            await SnapshotWindow.settle()
            let card = try #require(SnapshotFrames.frames["pass-page"], "no page")
            let month = try #require(AccessibilityTree.first(in: window) { $0 == "Previous month" })
            let frame = AccessibilityTree.frame(of: month, in: window)
            #expect(frame.minX >= card.minX - 1 && frame.maxX <= card.maxX + 1, "\(poseName): the picker at \(frame) outside the list \(card)")
            // The month once pushed its page 51 wider (18 Dec)
            #expect(abs(card.width - folded.width) < 0.5 && abs(card.minX - folded.minX) < 0.5, "\(poseName): the month moved its page from \(folded) to \(card)")
            Self.shoot(window, "settings-connected-apps-since-open-\(poseName)")

            let quick = try #require(AccessibilityTree.first(in: window) { $0 == "1 week ago" }, "\(poseName): no quick day")
            _ = quick.accessibilityActivate()
            #expect(await gone(in: window) { $0 == "Previous month" }, "\(poseName): picking a day left the picker open")
            let after = try #require(AccessibilityTree.first(in: window) { $0.hasPrefix("Sync since ") })
            #expect(after.accessibilityLabel != before, "\(poseName): the day didn't change")
        }

        /// "Sync since" as it folds open, today picked (the month's
        /// selected day must read against its tint)
        @Test func theDayPickerReadsWithTodayPicked() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            let page = try JSONDecoder().decode(ConnectedApps.self, from: Data(Self.contract("connections/first-sync.json").utf8))
            let scope = try #require(page.cards.first?.scope)
            let today = Calendar.current.startOfDay(for: .now)
            let picker = ConnectionSincePicker(scope: scope, selected: today, now: .now) { _ in }
                .background(Color(.ground))
            let window = try SnapshotWindow.show(picker, in: pose)
            defer { window.isHidden = true }
            _ = await SnapshotWindow.settle()
            #expect(AccessibilityTree.first(in: window, where: { $0 == scope.words.picker.title }) != nil)
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-since-picker-closed.png"))
            }
        }

        /// A run under way: its counts and what it brought in on the pass,
        /// no How far back
        @Test func aRunUnderWayShowsItsCountsAndAsksNoMore() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "closed" })
            let answer = try Self.contract("connections/syncing.json")
            let card = try #require(try JSONDecoder().decode(ConnectedApps.self, from: Data(answer.utf8)).cards.first { $0.sync?.running != nil })
            let window = try await show(pose: pose, answer: answer)
            defer { window.isHidden = true }

            for count in card.sync?.counts ?? [] {
                #expect(await element(in: window) { $0.contains(count.words) } != nil, "no \(count.words)")
            }
            let broughtIn = try #require(card.broughtIn)
            #expect(await element(in: window) { $0 == broughtIn.title } != nil, "no \(broughtIn.title)")
            #expect(AccessibilityTree.first(in: window, where: { $0 == "How far back" }) == nil)
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "settings-connected-apps-syncing-closed.png"))
            }
        }

        /// The sign-in: Done is the toolbar's confirmation, Close its
        /// cancellation, both in the bar across the top; Back and Forward
        /// the bottom bar, closed in the display's vertical bar; the hint in the
        /// server's words under the top bar. Nothing over the page. The page
        /// here is blank: no service is ever loaded by a test.
        ///
        /// A sheet's bars lay out against the scene, not a test window's
        /// pose, and the simulator's scene is the closed display (466 by
        /// 678): closed alone has a window the scene's size. Held tall and
        /// open wide the device shows them.
        @Test(arguments: ["closed"])
        func theSignInsBarsSitWhereTheDisplayPutsThem(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let start = scene.effectiveGeometry.coordinateSpace.bounds.size
            let upright = start.height > start.width
            let shape: UIInterfaceOrientationMask = pose.size.height > pose.size.width ? .portrait : .landscapeRight
            try #require(try await SceneOrientation.turn(scene, to: shape), "\(poseName): the scene didn't turn")
            Measures.record("sign-in bars \(poseName): scene \(scene.effectiveGeometry.coordinateSpace.bounds.size), window \(pose.size)")
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let signIn = try Self.blankSignIn()
            // The sheet as the window's root: a cover in a pose window lays
            // its bars out against the simulator's own scene, not the pose.
            let sheet = ConnectionSignInSheet(service: "netflix", signIn: signIn, done: "Done", unreachable: "") { _ in }
                .environment(model)
            AccessibilityTree.enable()
            let window = try SnapshotWindow.show(sheet, in: pose)
            defer { window.isHidden = true }

            let done = try #require(await element(in: window) { $0 == "Done" }, "\(poseName): no Done")
            let close = try #require(AccessibilityTree.element(labelled: String(localized: .close), in: window), "\(poseName): no Close")
            let hint = try #require(await element(in: window) { $0.hasPrefix("Sign in to Netflix") }, "\(poseName): no hint")
            let back = try #require(AccessibilityTree.element(labelled: String(localized: .back), in: window), "\(poseName): no Back")
            let forward = try #require(AccessibilityTree.element(labelled: String(localized: .forward), in: window), "\(poseName): no Forward")
            let frame = { (element: NSObject) in AccessibilityTree.frame(of: element, in: window) }
            let bounds = window.bounds
            // Close leading and Done trailing in the top bar, the hint under
            // it (its element's frame runs up under the bar, so its foot)
            #expect(frame(close).maxY < bounds.height * 0.2, "\(poseName): Close \(frame(close)) not in the top bar")
            #expect(frame(done).maxY < bounds.height * 0.2, "\(poseName): Done \(frame(done)) not in the top bar")
            #expect(frame(hint).maxY > frame(close).maxY, "\(poseName): the hint isn't under the bar")
            #expect(frame(close).midX < bounds.midX, "\(poseName): Close not leading")
            #expect(frame(done).midX > bounds.midX, "\(poseName): Done not trailing")
            // The bug: the vertical bar turned off packed Done beside a cut
            // title at the leading side. Done ends past the title's room
            #expect(frame(done).minX > bounds.width * 0.55, "\(poseName): Done \(frame(done)) packed beside the title")
            // Closed, Back above Forward in the display's vertical bar
            #expect(frame(back).minY > bounds.height * 0.6, "\(poseName): Back \(frame(back)) not at the foot")
            #expect(frame(back).minX > bounds.width * 0.8, "\(poseName): Back \(frame(back)) not in the vertical bar")
            #expect(abs(frame(back).midX - frame(forward).midX) < 1, "\(poseName): Back and Forward not stacked")
            #expect(frame(back).midY < frame(forward).midY)
            if let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] {
                _ = await SnapshotWindow.settle()
                SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: folder).appending(path: "connection-sign-in-\(poseName).png"))
            }
            window.isHidden = true
            // Back as it was before the next suite starts
            try await SceneOrientation.turn(scene, to: upright ? .portrait : .landscapeRight)
        }

        /// Connect's cover slides in without a dropped frame: the page is made
        /// and attached only once the cover rests, so WebKit's start never
        /// lands on the tap or in the animation. That start is measured
        /// apart, after the slide.
        @Test func theSignInSlidesInWithoutADroppedFrame() async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == "tall" })
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let signIn = try Self.blankSignIn()
            let host = CoverHost()
            let window = try SnapshotWindow.show(
                CoverHostView(host: host) {
                    ConnectionSignInSheet(service: "netflix", signIn: signIn, done: "Done", unreachable: "") { _ in }
                        .environment(model)
                },
                in: pose
            )
            defer { window.isHidden = true }
            // Warm, once: WebKit's first start in a launch is not the slide's
            host.shown = true
            _ = await SnapshotWindow.frames(until: { Self.webView(in: window) != nil }, limit: 600)
            host.shown = false
            _ = await SnapshotWindow.frames(until: { window.rootViewController?.presentedViewController == nil }, limit: 600)
            _ = await SnapshotWindow.settle()

            let clock = ContinuousClock()
            let tapped = clock.now
            let watch = MainThreadWatch("sign-in slide")
            host.shown = true
            var coordinator: UIViewControllerTransitionCoordinator?
            _ = await SnapshotWindow.frames(until: {
                coordinator = window.rootViewController?.presentedViewController?.transitionCoordinator
                return coordinator != nil
            }, limit: 600)
            let sliding = tapped.duration(to: clock.now)
            // Counted from the slide's start: before it the cover is made
            // (its navigation bar and bottom bar, 60 to 110 ms on the
            // simulator, 17 Dec; a bare cover slides at 20), which a display
            // tick lands in or not by chance. That wait has its own line,
            // `slideStartBudget`
            let frames = FrameGaps()
            let inSlide = MainThreadWatch("sign-in slide")
            // Stopped in the slide's own completion: the attach comes a turn
            // after it, so a frame it holds is the attach's, not the slide's
            let transition = try #require(coordinator, "the cover never slid")
            let atRest: SlideEnd = await withCheckedContinuation { done in
                transition.animate(alongsideTransition: nil) { _ in
                    let report = frames.stop()
                    done.resume(returning: SlideEnd(frames: report, wait: watch.stop(), waitStart: watch.longestStart, slideWait: inSlide.stop(), slideWaitStart: inSlide.longestStart, attached: Self.webView(in: window) != nil))
                }
            }
            let rested = tapped.duration(to: clock.now)
            let slide = atRest.frames
            let slideWait = atRest.wait
            let attachedEarly = atRest.attached

            let attachWatch = MainThreadWatch("sign-in attach")
            _ = await SnapshotWindow.frames(until: { Self.webView(in: window) != nil }, limit: 600)
            _ = await SnapshotWindow.settle()
            let attach = attachWatch.stop()
            host.shown = false
            _ = await SnapshotWindow.frames(until: { window.rootViewController?.presentedViewController == nil }, limit: 600)

            // Where the main thread's longest wait fell: before the first
            // frame is the cover's build on the tap, inside the slide a stall
            Measures.record("sign-in timeline from the tap: first frame at \(slide.firstFrame.ms) ms, the slide seen running at \(sliding.ms) ms, at rest at \(rested.ms) ms; the longest main-thread wait (\(atRest.wait.ms) ms) began at \(atRest.waitStart.ms) ms")
            Measures.record("sign-in slide: \(slide.frames) frames at \(Int(slide.rate)) Hz, \(slide.dropped) dropped, longest frame \(slide.longest.ms) ms at frame \(slide.longestAt), longest main-thread wait \(slideWait.ms) ms, drops [\(slide.dropsLine)]; inside the slide the longest wait \(atRest.slideWait.ms) ms from \(atRest.slideWaitStart.ms) ms into it; the page made and attached after the slide, its start \(attach.ms) ms")
            #expect(!attachedEarly, "the page attached inside the slide")
            #expect(slide.frames > 0)
            // Every frame, the first too: a late first frame is a hitch at 120 Hz
            #expect(slide.dropped == 0, "\(slide.dropped) frames dropped in the slide: \(slide.dropsLine)")
            #expect(attach < Self.attachBudget, "the page's start grew to \(attach.ms) ms")
            #expect(sliding < Self.slideStartBudget, "the slide started \(sliding.ms) ms after the tap")
        }

        /// What the slide's own completion saw
        private struct SlideEnd {
            let frames: FrameGaps.Report
            let wait: Duration
            let waitStart: Duration
            let slideWait: Duration
            let slideWaitStart: Duration
            let attached: Bool
        }

        private static func webView(in window: UIWindow) -> WKWebView? {
            guard let root = window.rootViewController?.presentedViewController?.view else { return nil }
            var stack: [UIView] = [root]
            while let view = stack.popLast() {
                if let web = view as? WKWebView { return web }
                stack.append(contentsOf: view.subviews)
            }
            return nil
        }

        /// Debug on the simulator, warm: a frame and a half at 120 Hz is
        /// out of reach for a first layout, so the line is a stall a person
        /// would feel.
        static let budget = Duration.milliseconds(100)

        /// The page's attach, after the slide and while it still loads: a
        /// fresh in-memory session starts WebKit's web process on the main
        /// thread (80 to 125 ms measured), which no setting of ours shortens
        /// and no animation shares; a rise past this line fails.
        static let attachBudget = Duration.milliseconds(200)

        /// From the tap to the slide running: the cover made with its
        /// navigation bar and bottom bar first. 74 to 156 ms measured on the
        /// simulator (17 Dec, under load too); the line sits just above, so a
        /// heavier cover fails here. How it feels from the tap is for the
        /// device: flagged to the owner to try.
        static let slideStartBudget = Duration.milliseconds(175)

        /// Settings' sidebar toggle: the tap's own main-thread work
        static let collapseTapBudget = Duration.milliseconds(15)

        // MARK: Helpers

        private static func topPresented(_ window: UIWindow) -> UIViewController? {
            var top = window.rootViewController
            while let next = top?.presentedViewController { top = next }
            return top
        }

        private func show(pose: SnapshotWindow.Pose, answer: String, more: [String: String] = [:], failures: [String: Int] = [:], section: SettingsSection = .connectedApps, overArt: Bool = false, collapsed: Bool = false) async throws -> UIWindow {
            let model = DemoServices.model(.signedIn, answers: more.merging(["/api/app/me/connections": answer]) { $1 }, failures: failures)
            await model.refresh()
            var navigation = SettingsNavigation()
            navigation.open(section)
            if collapsed { navigation.toggleSidebar() }
            SnapshotFrames.frames = [:]
            let window = try SnapshotWindow.show(SettingsHost(navigation: navigation, bar: pose.bar, overArt: overArt).environment(model), in: pose)
            AccessibilityTree.enable()
            return window
        }

        private static func contract(_ path: String) throws -> String { try PassFramesTests.contract(path) }

        /// Netflix's sign-in from the contract, its page a blank one:
        /// nothing leaves the test.
        static func blankSignIn() throws -> ConnectionCard.SignIn {
            let page = try JSONDecoder().decode(ConnectedApps.self, from: Data(contract("connections/none.json").replacing("https://www.netflix.com/", with: "about:blank").utf8))
            return try #require(page.cards.first { $0.id == "netflix" }?.signIn)
        }

        /// The pass's head pressed: its page pushed over the stack
        private func openPass(_ name: String, in window: UIWindow) async throws {
            let head = try #require(await element(in: window) { $0.hasPrefix(name) }, "no \(name) pass")
            _ = head.accessibilityActivate()
            let pushed = await SnapshotWindow.frames(until: { SnapshotFrames.frames["pass-page"] != nil }, limit: 300)
            #expect(pushed, "\(name)'s page didn't open")
        }

        /// Opens a block's folded row by its title
        private func unfold(_ title: String?, in window: UIWindow) async throws {
            let title = try #require(title)
            _ = await SnapshotWindow.settle()
            _ = try #require(await element(in: window) { $0.hasPrefix(title) }, "no \(title) row").accessibilityActivate()
            _ = await SnapshotWindow.settle()
        }

        /// The first element whose label matches, once it's drawn.
        /// Whether no element matches within the wait
        private func gone(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> Bool {
            var left = false
            await SnapshotWindow.frames(until: {
                left = AccessibilityTree.first(in: window, where: matches) == nil
                return left
            }, limit: 300)
            return left
        }

        private func element(in window: UIWindow, where matches: @escaping (String) -> Bool) async -> NSObject? {
            var found: NSObject?
            await SnapshotWindow.frames(until: {
                found = AccessibilityTree.first(in: window, where: matches)
                return found != nil
            }, limit: 300)
            return found
        }
    }
}

/// The sign-in's page keeps nothing on the phone: its store lives in
/// memory and goes with it, whether the member pressed Done or Close; and a
/// page's question is answered exactly once.
@MainActor
struct ConnectionWebPageTests {
    /// What the link sends for the jar's real cookies, against
    /// `ConnectionCookieSchema`: its eight keys, a session cookie's expiry
    /// null, another's in whole seconds (the server jar's unit), SameSite
    /// lower case or null
    @Test func theLinkSendsTheJarsCookiesInTheSchemasShape() throws {
        let session = try #require(HTTPCookie(properties: [
            .domain: ".netflix.com", .path: "/", .name: "NetflixId", .value: "v%3D3",
            .secure: "TRUE", .sameSitePolicy: HTTPCookieStringPolicy.sameSiteLax,
        ]))
        let lasting = try #require(HTTPCookie(properties: [
            .domain: "www.netflix.com", .path: "/browse", .name: "nfvdid", .value: "abc",
            .expires: Date(timeIntervalSince1970: 1_800_000_000.75),
        ]))
        let data = try JSONEncoder().encode([ConnectionCookie(session), ConnectionCookie(lasting)])
        let sent = try #require(try JSONSerialization.jsonObject(with: data) as? [[String: Any]])
        let keys: Set = ["domain", "expiresDate", "httpOnly", "name", "path", "sameSite", "secure", "value"]
        #expect(sent.allSatisfy { Set($0.keys) == keys })
        #expect(sent[0]["expiresDate"] is NSNull)
        #expect(sent[0]["sameSite"] as? String == "lax")
        #expect(sent[0]["secure"] as? Bool == true)
        #expect(sent[0]["httpOnly"] as? Bool == false)
        #expect(sent[0]["domain"] as? String == ".netflix.com")
        #expect(sent[1]["expiresDate"] as? Int == 1_800_000_000)
        #expect(sent[1]["sameSite"] is NSNull)
        #expect(sent[1]["path"] as? String == "/browse")
    }

    @Test func theSignInsStoreLivesInMemoryAndAddsNoneToTheDisk() async throws {
        let web = ConnectionWebPage(signIn: try WindowSuites.ConnectedAppsSettingsTests.blankSignIn())
        #expect(!web.store.isPersistent)
        let cookie = try #require(HTTPCookie(properties: [.domain: ".netflix.com", .path: "/", .name: "NetflixId", .value: "v=2", .secure: "TRUE"]))
        await web.store.httpCookieStore.setCookie(cookie)
        #expect(await web.jar().map(\.name) == ["NetflixId"])

        web.close()

        // A new sign-in starts signed out: nothing carried over
        let next = ConnectionWebPage(signIn: try WindowSuites.ConnectedAppsSettingsTests.blankSignIn())
        #expect(await next.jar().isEmpty)
        next.close()
    }

    /// The web's `pollDelay`: 5 s in a run's first minute, then 30 s
    @Test func thePollIsQuickWhileARunStartsThenEasy() {
        #expect(ConnectionSyncPollDelay.after(0) == .seconds(5))
        #expect(ConnectionSyncPollDelay.after(59) == .seconds(5))
        #expect(ConnectionSyncPollDelay.after(60) == .seconds(30))
    }

    /// The review's bug: a second question overwrote the first, whose page
    /// then waited for ever.
    @Test func aQuestionIsAnsweredOnceWhateverHappensToIt() {
        var answers: [String] = []
        let question = PageQuestion(kind: .confirm, message: "Leave?") { answer in
            if case .ok = answer { answers.append("ok") } else { answers.append("cancel") }
        }
        question.answer(.ok(nil))
        question.answer(.cancel)
        #expect(answers == ["ok"])

        var dropped: [String] = []
        do {
            _ = PageQuestion(kind: .alert, message: "Hi") { _ in dropped.append("cancel") }
        }
        #expect(dropped == ["cancel"])
    }
}
