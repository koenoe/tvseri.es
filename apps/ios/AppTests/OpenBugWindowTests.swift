import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Bugs fixed once and held here in real windows.
    @MainActor
    struct OpenBugWindowTests {
        /// a28296ded: signed out, Home showed a Continue watching card. In
        /// every pose a member's Home draws it and a visitor's never does.
        @Test func onlyAMembersHomeDrawsContinueWatching() async throws {
            for pose in SnapshotWindow.all {
                for mode in [DemoServices.Mode.signedIn, .signedOut] {
                    SnapshotFrames.frames = [:]
                    SnapshotFrames.clearMounted()
                    let model = DemoServices.model(mode)
                    await model.refresh()
                    let window = try SnapshotWindow.show(HomeRoot().environment(model), in: pose)
                    defer { window.isHidden = true }
                    // In this window's tree, not merely recorded: the last
                    // mode's window, torn down as it's hidden, can record its
                    // card late. (Open wide it sits below the window.)
                    let drawn = await SnapshotWindow.frames(until: { (SnapshotFrames.mounted["continue-watching"] ?? 0) > 0 }, limit: 120)
                    #expect(drawn == (mode == .signedIn), "\(pose.name) \(mode): Continue watching drawn \(drawn)")
                }
            }
        }

        /// 659265fee: the synopsis' inline "… more" was hidden from
        /// VoiceOver and Voice Control. At every text size where the text is
        /// cut, it is a button named Read more, on screen.
        @Test func aCutSynopsisOffersReadMoreAsAButton() async throws {
            AccessibilityTree.enable()
            let text = String(repeating: "A long synopsis that runs on and on past its lines. ", count: 12)
            for typeSize in [DynamicTypeSize.medium, .xxxLarge, .accessibility3] {
                let root = HeroDescription(text: text) {}
                    .frame(width: 336)
                    .environment(\.dynamicTypeSize, typeSize)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    .background(Color(.ground))
                let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Read more", in: window) != nil })
                let more = try #require(AccessibilityTree.element(labelled: "Read more", in: window), "\(typeSize): no Read more")
                #expect(more.accessibilityTraits.contains(.button), "\(typeSize): Read more isn't a button")
                let frame = AccessibilityTree.frame(of: more, in: window)
                #expect(window.bounds.contains(frame) && frame.width > 0, "\(typeSize): Read more at \(frame)")
            }
        }

        /// 43589a2fd: at the largest text sizes the welcome and update
        /// screens cut their words off. Words longer than the window scroll,
        /// whole, in every pose; short ones fill it with the action at the foot.
        @Test func aFullScreenMessageScrollsRatherThanCuts() async throws {
            for pose in SnapshotWindow.all {
                for (typeSize, long) in [(DynamicTypeSize.accessibility5, true), (.large, false)] {
                    let words = long ? String(repeating: "Every word of this message stays on the screen. ", count: 20) : "A short message."
                    let root = FullScreenMessage {
                        Text(verbatim: words).kitFont(.body).recordsSnapshotFrame("message-words")
                    } action: {
                        Button("Continue") {}.recordsSnapshotFrame("message-action")
                    }
                    .environment(\.dynamicTypeSize, typeSize)
                    SnapshotFrames.frames = [:]
                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    await SnapshotWindow.frames(untilStill: { SnapshotFrames.frames["message-words"] })
                    let scroll = try #require(SnapshotWindow.primaryScroll(in: window) ?? Self.scroll(in: window), "\(pose.name): no scroll view")
                    let words2 = try #require(SnapshotFrames.frames["message-words"])
                    let label = "\(pose.name) \(typeSize)"
                    if long {
                        #expect(scroll.contentSize.height > scroll.bounds.height, "\(label): the words don't scroll")
                        #expect(scroll.contentSize.height >= words2.height, "\(label): the column is shorter than its words")
                    } else {
                        let action = try #require(SnapshotFrames.frames["message-action"])
                        #expect(action.maxY > pose.size.height - 120, "\(label): the action sits at \(action.maxY), not the foot")
                    }
                }
            }
        }

        /// QA 10 Dec: an unrated series showed no "– / 10 · No rating". As
        /// the web's `ImdbRating`: an IMDb page without a rating draws the
        /// greyed badge (spoken "Rating unavailable") in every pose; a rated
        /// one its value.
        @Test func anUnratedSeriesSaysNoRating() async throws {
            AccessibilityTree.enable()
            for pose in SnapshotWindow.all {
                for rating in [nil, Series.IMDb.Rating(value: "8.6", votes: "350K")] {
                    let root = IMDbRating(imdb: Series.IMDb(rating: rating, url: "https://www.imdb.com/title/tt0000001/"))
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(Color(.ground))
                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    await SnapshotWindow.frames(20)
                    // The badge speaks as one link; its visible "No rating" is in the label.
                    let says = AccessibilityTree.element(labelled: "Rating unavailable. Open on IMDb", in: window) != nil
                    #expect(says == (rating == nil), "\(pose.name) rating \(String(describing: rating?.value)): unrated badge \(says)")
                }
            }
        }

        /// QA 11 Dec: a Library tile's poster link had no name for
        /// VoiceOver. Every tile of the demo Library, with art or without,
        /// is a link named by its series' title.
        @Test func everyLibraryTilesPosterIsALinkNamedByItsTitle() async throws {
            AccessibilityTree.enable()
            let library = try JSONDecoder().decode(ProfileLibrary.self, from: Data(DemoProfileData.libraryOwner.utf8))
            for tile in library.items.prefix(6) {
                let view = NavigationStack {
                    ProfileLibraryTile(
                        tile: tile, isOwner: true, showHeart: true, isSelecting: false, isSelected: false,
                        onToggleSelect: {}, onOpenRemote: { _ in }
                    )
                    .frame(width: 112)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                }
                .environment(DemoServices.model(.signedIn))
                let window = try SnapshotWindow.show(view, in: SnapshotWindow.closed)
                defer { window.isHidden = true }
                await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: tile.title, in: window) != nil }, limit: 60)
                let controls = AccessibilityTree.elements(in: window) { $0 == tile.title }
                    .filter { $0.accessibilityTraits.contains(.button) || $0.accessibilityTraits.contains(.link) }
                #expect(!controls.isEmpty, "\(tile.title): no link named by the title")
            }
        }

        /// A poster draws no words, so a link round one alone said nothing:
        /// every control of a profile's pages has a name, in both column
        /// forms, yours and a member's.
        @Test(arguments: ["alex", "mara"], [LibraryDestination.overview, .circle, .history])
        func everyControlOfAProfilesPagesHasAName(_ username: String, _ destination: LibraryDestination) async throws {
            AccessibilityTree.enable()
            for pose in SnapshotWindow.all {
                let (window, session) = try await Self.profile(username, at: destination, in: pose)
                defer { window.isHidden = true }
                var piles = 0
                await Self.scroll(window) { offset in
                    // The unfolded pile's episodes too.
                    if let pile = AccessibilityTree.first(in: window, where: { $0.hasSuffix("Double tap to expand.") }) {
                        #expect(pile.accessibilityActivate())
                        await SnapshotWindow.frames(20)
                        piles += 1
                    }
                    let nameless = AccessibilityTree.nameless(in: window).map { AccessibilityTree.frame(of: $0, in: window) }
                    #expect(nameless.isEmpty, "\(session.username) \(destination) \(pose.name) at \(offset): \(nameless)")
                }
                let expected = destination == .overview ? session.overview?.recentlyWatched?.count { $0.episodes.count > 1 } : 0
                #expect(piles == expected, "\(username) \(pose.name): unfolded \(piles) piles")
            }
        }

        /// Recently watched's tiles say which series, a pile's episodes too,
        /// and a member's one that's new to you says so.
        @Test(arguments: ["alex", "mara"])
        func recentlyWatchedSaysWhichSeries(_ username: String) async throws {
            AccessibilityTree.enable()
            let (window, session) = try await Self.profile(username, at: .overview, in: SnapshotWindow.wide)
            defer { window.isHidden = true }
            let singles = try #require(session.overview?.recentlyWatched).prefix(3).filter { $0.episodes.count == 1 }
            #expect(!singles.isEmpty)
            var said: Set<String> = []
            await Self.scroll(window) { _ in
                said.formUnion(AccessibilityTree.elements(in: window) { _ in true }.compactMap(\.accessibilityLabel))
            }
            for stack in singles {
                let label = try #require(
                    said.first { $0.hasPrefix("\(stack.title), \(stack.codeRange), ") },
                    "nothing says \(stack.title) \(stack.codeRange)"
                )
                #expect(label.hasSuffix("New to you") == (username == "mara" && stack.isNewToYou), "\(label)")
            }
        }

        /// A phone's History row is three links to one place: VoiceOver
        /// finds one, with everything the row says, and the ⋯ beside it.
        @Test func aHistoryRowIsOneLinkWithItsWholeLine() async throws {
            AccessibilityTree.enable()
            let (window, session) = try await Self.profile("alex", at: .history, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            let row = try #require(session.history?.months.first?.days.first?.rows.first)
            let links = AccessibilityTree.elements(in: window) { $0.hasPrefix(row.title) }
            #expect(links.contains { ($0.accessibilityLabel ?? "").contains(row.range) }, "\(links.compactMap(\.accessibilityLabel))")
            #expect(AccessibilityTree.element(labelled: "More actions for \(row.title)", in: window) != nil)
        }

        /// The year's bars are bare shapes: VoiceOver reads one week at a
        /// time, from this one, and steps through them.
        @Test func theYearsBarsReadAWeekAtATime() async throws {
            AccessibilityTree.enable()
            let (window, session) = try await Self.profile("alex", at: .overview, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            let year = try #require(session.overview?.yearSoFar)
            var found: NSObject?
            await Self.scroll(window) { _ in
                found = found ?? AccessibilityTree.element(labelled: "Episodes a week", in: window)
            }
            let bars = try #require(found)
            #expect(bars.accessibilityTraits.contains(.adjustable))
            let current = year.weeks.count - 1
            #expect(bars.accessibilityValue == "This week, \(Self.episodes(year.weeks[current]))", "\(bars.accessibilityValue ?? "")")
            bars.accessibilityDecrement()
            await SnapshotWindow.frames(3)
            let stepped = AccessibilityTree.element(labelled: "Episodes a week", in: window)?.accessibilityValue
            #expect(stepped == "Week \(current), \(Self.episodes(year.weeks[current - 1]))", "\(stepped ?? "")")
        }

        /// A calendar day is read as a date, never "2026-12-14", with Today
        /// and the open day said.
        @Test func aCalendarDayIsReadAsADate() async throws {
            AccessibilityTree.enable()
            let (window, session) = try await Self.profile("alex", at: .calendar, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            let calendar = try #require(session.calendar)
            let raw = AccessibilityTree.elements(in: window) { $0.contains(/^[0-9]{4}-[0-9]{2}-[0-9]{2}/) }
            #expect(raw.isEmpty, "\(raw.compactMap(\.accessibilityLabel))")
            let month = try #require(session.selectedCalendarMonth)
            for day in calendar.days where day.date.hasPrefix(month) && !day.tickets.isEmpty {
                let number = try #require(Int(day.date.suffix(2)))
                let cell = try #require(
                    AccessibilityTree.first(in: window) { $0.contains(" \(number), \(month.prefix(4))") && $0.hasSuffix(day.summary) },
                    "no cell says \(day.date)"
                )
                #expect((cell.accessibilityLabel ?? "").hasPrefix("Today, ") == (day.date == calendar.today), "\(cell.accessibilityLabel ?? "")")
                #expect(cell.accessibilityTraits.contains(.selected) == (day.date == session.selectedCalendarDay), "\(day.date)")
            }
        }

        private static func episodes(_ count: Int) -> String {
            "\(count) \(count == 1 ? "episode" : "episodes")"
        }

        /// Down the page to its end, `visit` at every stop: its lazy stack
        /// makes, and names, only what's near the screen.
        private static func scroll(_ window: UIWindow, _ visit: (CGFloat) async -> Void) async {
            await visit(0)
            guard let page = SnapshotWindow.primaryScroll(in: window) else { return }
            // Read on every step: a lazy stack's size is an estimate.
            var end: CGFloat { page.contentSize.height + page.adjustedContentInset.bottom - page.bounds.height }
            while page.contentOffset.y < end - 1 {
                page.setContentOffset(CGPoint(x: 0, y: min(end, page.contentOffset.y + page.bounds.height * 0.7)), animated: false)
                await SnapshotWindow.frames(10)
                await visit(page.contentOffset.y)
            }
        }

        /// A profile's page, loaded.
        private static func profile(_ username: String, at destination: LibraryDestination, in pose: SnapshotWindow.Pose) async throws -> (UIWindow, ProfileSession) {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let session = ProfileSession(username: username, region: "GB")
            let view = MemberLibrary(session: session, navigation: LibraryNavigation(selection: destination)).environment(model)
            let window = try SnapshotWindow.show(view, in: pose)
            let loaded = {
                switch destination {
                case .calendar: session.calendar != nil
                case .circle: session.circle != nil
                case .history: session.history != nil
                default: session.overview != nil
                }
            }
            #expect(await SnapshotWindow.frames(until: loaded, limit: 400), "\(username) \(destination) never loaded")
            await SnapshotWindow.frames(20)
            return (window, session)
        }

        /// QA 10 Dec: a poster without art broke its title mid-word
        /// ("Severan/ce"). As the web's `ArtPlaceholder` (no break-words), a
        /// word wider than the column runs on whole and is clipped; the
        /// placeholder stays the tile's width.
        @Test func aPlaceholderTitleNeverBreaksAWord() async throws {
            for title in ["Severance", "Extraordinary", "Succession", "Chernobyl"] {
                for width in [CGFloat(96), 112, 140] {
                    let root = ArtPlaceholder(title: title, radius: 10)
                        .frame(width: width, height: width * 1.5)
                        .clipped()
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                        .background(Color.black)
                    let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
                    defer { window.isHidden = true }
                    await SnapshotWindow.frames(10)
                    // One word, so one line of white ink; a word broken
                    // mid-word draws two.
                    let lines = try Self.inkLines(SnapshotWindow.draw(window), in: CGRect(x: 0, y: 0, width: width, height: width * 1.5))
                    #expect(lines == 1, "\(title) at \(width): \(lines) lines")
                }
            }
        }

        /// Runs of rows holding bright (text) pixels inside `rect`.
        private static func inkLines(_ image: UIImage, in rect: CGRect) throws -> Int {
            let cg = try #require(image.cgImage)
            let scale = image.scale
            let width = cg.width, height = cg.height
            var rgba = [UInt8](repeating: 0, count: width * height * 4)
            let context = try #require(CGContext(
                data: &rgba, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
            var lines = 0
            var inLine = false
            for y in Int(rect.minY * scale)..<min(height, Int(rect.maxY * scale)) {
                var ink = false
                for x in Int(rect.minX * scale)..<min(width, Int(rect.maxX * scale)) {
                    let i = (y * width + x) * 4
                    if rgba[i] > 200, rgba[i + 1] > 200, rgba[i + 2] > 200 { ink = true; break }
                }
                if ink, !inLine { lines += 1 }
                inLine = ink
            }
            return lines
        }

        private static func scroll(in view: UIView) -> UIScrollView? {
            var stack = [view]
            while let next = stack.popLast() {
                if let scroll = next as? UIScrollView { return scroll }
                stack.append(contentsOf: next.subviews)
            }
            return nil
        }
    }
}
