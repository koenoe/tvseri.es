import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Settings' Connected apps: which card opens on arrival, what a card
    /// reads, what Connect and Sync now ask for, Disconnect's confirmation
    /// and the sign-in page before its code. The sign-in's own order of
    /// things is `ConnectedAppsTests` in Core; its page is
    /// `ConnectionWebPageTests`.
    @MainActor
    struct ConnectedAppsTests {
        // MARK: Which card opens

        /// The web's `loadOpenApp`: the asked card, else the first the viewer has to act on, and only on the first answer.
        @Test func theFirstAnswerOpensTheAskedCardElseTheFirstThatNeedsTheViewer() throws {
            let page = try Self.page()
            let asked = ConnectedAppsPlace()
            asked.reset(focusing: "netflix")
            #expect(asked.cardOpeningOnArrival(in: nil) == nil, "nothing to open before the answer")
            #expect(asked.cardOpeningOnArrival(in: page) == "netflix")
            #expect(asked.cardOpeningOnArrival(in: page) == nil, "once")

            // The viewer opened another card after the answer: a later one leaves it
            let own = ConnectedAppsPlace()
            _ = own.cardOpeningOnArrival(in: page)
            own.toggle("prime")
            #expect(own.cardOpeningOnArrival(in: page) == nil)
            #expect(own.open == "prime", "a later answer leaves the viewer's own card")

            // HBO Max's sync stopped and BBC iPlayer signed out: the first of them
            let other = ConnectedAppsPlace()
            #expect(other.cardOpeningOnArrival(in: page) == "hbomax")

            // A link asking for a service the page doesn't have opens the one that needs the viewer
            let missing = ConnectedAppsPlace()
            missing.reset(focusing: "peacock")
            #expect(missing.cardOpeningOnArrival(in: page) == "hbomax")

            // Nothing to do: every card stays closed, so the page never moves as it loads
            let quiet = ConnectedApps(
                lede: "…",
                more: 2,
                cards: [ConnectionCard(id: "netflix", name: "Netflix"), ConnectionCard(id: "prime", name: "Prime Video")],
                summary: "…"
            )
            #expect(ConnectedAppsPlace().cardOpeningOnArrival(in: quiet) == nil)
        }

        /// A card that goes closes the day picker open in it; the pick itself stays (it's the place's, so a fold of the page keeps it too).
        @Test func aCardThatGoesClosesItsPickerAndKeepsThePick() {
            let place = ConnectedAppsPlace()
            let day = Date(epochMs: 1_793_620_800_000)
            place.toggle("paramount")
            place.setPick(SyncPick(scope: .since(day), picking: true), for: "paramount")
            #expect(place.open == "paramount")
            #expect(place.pick(for: "paramount") == SyncPick(scope: .since(day), picking: true))

            place.toggle("netflix")
            #expect(place.open == "netflix", "one card at a time")
            #expect(place.pick(for: "paramount") == SyncPick(scope: .since(day)), "closed with its card")

            place.toggle("netflix")
            #expect(place.open == nil, "pressed again, it folds")

            // Each opening of Settings starts afresh
            place.reset(focusing: nil)
            #expect(place.pick(for: "paramount") == SyncPick())
        }

        /// A card that needs the viewer is open on arrival and its header says Hide to VoiceOver; the rest wait closed, saying Open.
        @Test(arguments: ["closed", "tall", "wide"])
        func theCardThatNeedsTheViewerIsOpenOnArrival(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await Self.showPage(focusing: nil, in: pose)
            defer { window.isHidden = true }
            #expect(Self.header("HBO Max", "Hide", in: window) != nil, "\(poseName): HBO Max isn't open")
            #expect(Self.header("Netflix", "Open", in: window) != nil, "\(poseName): Netflix isn't closed")
            #expect(AccessibilityTree.element(labelled: "Connect Prime Video", in: window) == nil, "\(poseName): a closed card's button is drawn")
        }

        /// A card streaming in is as tall as its placeholder, whatever its state or pill (the web's skeleton).
        @Test(arguments: ["closed", "tall", "wide"])
        func aClosedCardIsAsTallAsItsSkeleton(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            for id in ["netflix", "paramount", "appletv"] {
                let card = try Self.card(id)
                let drawn = try await Self.closedHeight(of: card, in: pose)
                let ghost = try await Self.closedHeight(of: ConnectionCard(id: card.id, name: card.name), in: pose)
                #expect(abs(drawn - ghost) <= FrameParity.tolerance, "\(poseName) \(id): \(drawn) drawn, \(ghost) as a skeleton")
            }
        }

        // MARK: What the cards ask for

        /// Connect asks the shell for that service's sign-in. A manual-sync service's Sync now is the same sign-in, from the whole history once its first sync ran.
        @Test func connectAndAManualSyncNowAskTheShellForTheSignIn() async throws {
            let asked = Asked()
            let window = try await Self.showPage(focusing: nil, in: SnapshotWindow.closed, asking: asked)
            defer { window.isHidden = true }

            try await Self.press("Prime Video", "Open", in: window)
            try await Self.press("Connect Prime Video", in: window)
            let link = try #require(asked.targets.last)
            #expect(link.session.service == "prime")
            #expect(link.session.scope == nil, "a link alone")

            try await Self.press("Disney+", "Open", in: window)
            try await Self.press("Sync now", in: window)
            let sync = try #require(asked.targets.last)
            #expect(sync.session.service == "disney")
            #expect(sync.session.isSync)
            #expect(sync.session.scope == .everything, "its first sync ran: the whole history from now on")
        }

        /// A first sync asks how far back, and Sync now carries it: the last sync's day until the member picks, then theirs — over a fold too.
        @Test func aFirstSyncsSyncNowCarriesItsHowFarBack() async throws {
            AccessibilityTree.enable()
            let card = try Self.card("paramount")
            let scope = try #require(card.scope, "a first sync yet to start carries How far back's definitions")
            let now = Date.now
            let resumed = card.resumeFrom.map(Date.init(epochMs:))
            let sent = Sent()
            let place = ConnectedAppsPlace()
            let row = ConnectionSyncRow(card: card, now: now, actions: ConnectionCardActions(sync: { scope in
                sent.add(scope)
            }))
                .padding(Spacing.s16)
                .frame(width: 320)
                .environment(place)
            let window = try SnapshotWindow.show(row, in: SnapshotWindow.closed)
            defer { window.isHidden = true }

            try await Self.press("Sync now", in: window)
            #expect(sent.scopes == [.since(SyncScope.defaultSince(scope: scope, now: now, resumeFrom: resumed, zone: .current))])

            // The day button opens the picker; a quick day is the next sync's
            let day = SyncScope.defaultSince(scope: scope, now: now, resumeFrom: resumed, zone: .current)
            try await Self.press(String(localized: .syncSinceChange(SyncScope.buttonWords(day: day, now: now, zone: .current))), in: window)
            #expect(AccessibilityTree.element(labelled: "Sync since", in: window) != nil, "the picker didn't open")
            let choices = SyncScope.sinceChoices(scope: scope, now: now, resumeFrom: resumed, zone: .current)
            try await Self.press(prefix: choices[1].label, in: window)
            #expect(AccessibilityTree.first(in: window) { $0.hasPrefix(choices[2].label) } == nil, "the picker stayed open")

            // A fold mounts the page anew: the pick is kept
            window.isHidden = true
            let folded = try SnapshotWindow.show(row, in: SnapshotWindow.tall)
            defer { folded.isHidden = true }
            try await Self.press("Sync now", in: folded)
            #expect(sent.scopes.last == .since(choices[1].day))
        }

        /// Disconnect asks first, with both ways and Cancel (the web's confirm row); nothing goes before an answer.
        @Test(arguments: ["closed", "tall"])
        func disconnectAsksFirstWithBothWays(_ poseName: String) async throws {
            let pose = try #require(SnapshotWindow.all.first { $0.name == poseName })
            let window = try await Self.showPage(focusing: "netflix", in: pose)
            defer {
                window.rootViewController?.dismiss(animated: false)
                window.isHidden = true
            }
            try await Self.press("Disconnect", in: window)
            let presented = { Dialog.shown(in: window) }
            #expect(await SnapshotWindow.frames(until: { presented() != nil }, limit: 240), "\(poseName): no dialog")
            let dialog = try #require(presented())
            #expect(dialog.title == "Disconnect Netflix")
            #expect(dialog.message == "Your Netflix history stops syncing here. What’s already marked stays.")
            #expect(dialog.actions.map(\.title) == ["Disconnect", "Disconnect and remove Netflix from Your services", "Cancel"])
            #expect(dialog.actions.map(\.style) == [.destructive, .destructive, .cancel])
        }

        // MARK: The sign-in

        /// Before its code the sign-in page opens nothing: Done waits with it, and Close is a back-out.
        @Test func theSignInPageWaitsForItsCodeAndCloseBacksOut() async throws {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn, hanging: ["/api/app/me/connections/link-code"])
            await model.refresh()
            let target = ConnectionSignInTarget(card: try Self.card("netflix"), scope: nil)
            let ended = Ended()
            let page = ConnectionSignInPage(
                target: target,
                model: model,
                whole: true,
                onClose: { target.cancel(model: model) },
                onFinished: { ended.outcome = $0 }
            )
            let window = try SnapshotWindow.show(page, in: SnapshotWindow.tall)
            defer { window.isHidden = true }
            #expect(await SnapshotWindow.frames(until: { AccessibilityTree.element(labelled: "Done", in: window) != nil }, limit: 240), "no Done")
            #expect(AccessibilityTree.element(labelled: "Connect Netflix", in: window) != nil, "the title names what it connects")
            let done = try #require(AccessibilityTree.element(labelled: "Done", in: window))
            #expect(done.accessibilityTraits.contains(.notEnabled), "Done presses before there's a page")
            // Nowhere to go back to before the first page
            #expect(AccessibilityTree.element(labelled: "Back", in: window) == nil)
            try await Self.press("Close", in: window)
            #expect(ended.outcome == .cancelled)
            #expect(target.session.stage == .minting, "no page opened")
        }

        /// The sign-in is a modal in every form, as Settings is, and keeps its identity across the forms.
        @Test func theSignInIsAModalInEveryForm() {
            let target = ConnectionSignInTarget(card: ConnectionCard(id: "netflix", name: "Netflix"), scope: nil)
            let sheet = ShellSheet.connectionSignIn(target)
            #expect(sheet.wideForm == .modal)
            #expect(sheet.cardStyle == ClosedCardStyle(sizing: .large))
            #expect(sheet == ShellSheet.connectionSignIn(target))
            #expect(sheet != .settings)
            #expect(target.title == "Connect Netflix")
            #expect(ConnectionSignInTarget(card: ConnectionCard(id: "disney", name: "Disney+"), scope: .everything).title == "Sync Disney+")
        }

        // MARK: Hosts and presses

        private static func page() throws -> ConnectedApps {
            try JSONDecoder().decode(ConnectedApps.self, from: Data(DemoConnectionsData.page.utf8))
        }

        private static func card(_ id: String) throws -> ConnectionCard {
            try #require(page().cards.first { $0.id == id })
        }

        /// The page over the demo member, once its cards are drawn.
        private static func showPage(
            focusing: String?,
            in pose: SnapshotWindow.Pose,
            asking asked: Asked = Asked()
        ) async throws -> UIWindow {
            AccessibilityTree.enable()
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let place = ConnectedAppsPlace()
            place.reset(focusing: focusing)
            var navigation = SettingsNavigation()
            navigation.open(.connectedApps)
            let host = SettingsHost(navigation: navigation, bar: pose.bar, connectedApps: place)
                .environment(model)
                .environment(\.openConnectionSignIn, OpenConnectionSignInAction { asked.targets.append($0) })
            let window = try SnapshotWindow.show(host, in: pose)
            let drawn = { AccessibilityTree.first(in: window) { $0.hasSuffix("Open") || $0.hasSuffix("Hide") } != nil }
            #expect(await SnapshotWindow.frames(until: drawn, limit: 600), "\(pose.name): the page never drew its cards")
            return window
        }

        private static func closedHeight(of card: ConnectionCard, in pose: SnapshotWindow.Pose) async throws -> CGFloat {
            let view = ConnectionCardView(card: card, isOpen: false, now: .now) {}
                .padding(.horizontal, Spacing.s24)
                .recordsSnapshotFrame("card")
            let frames = try await FrameParity.frames(of: view, in: pose)
            return try #require(frames["card"]).height
        }

        /// A card's header is one button, saying the card and what pressing
        /// does: "Netflix, Last sync …, Connected, Open".
        private static func header(_ name: String, _ action: String, in window: UIWindow) -> NSObject? {
            AccessibilityTree.first(in: window) { $0.hasPrefix(name) && $0.hasSuffix(action) }
        }

        /// Presses the control with this label, as VoiceOver would.
        private static func press(_ label: String, in window: UIWindow) async throws {
            try await activate(AccessibilityTree.element(labelled: label, in: window), named: label, in: window)
        }

        /// Presses a card's header.
        private static func press(_ name: String, _ action: String, in window: UIWindow) async throws {
            try await activate(header(name, action, in: window), named: "\(action) \(name)", in: window)
        }

        /// Presses the first control whose label starts with these words.
        private static func press(prefix: String, in window: UIWindow) async throws {
            try await activate(AccessibilityTree.first(in: window) { $0.hasPrefix(prefix) }, named: prefix, in: window)
        }

        private static func activate(_ control: @autoclosure @MainActor () -> NSObject?, named name: String, in window: UIWindow) async throws {
            #expect(await SnapshotWindow.frames(until: { control() != nil }, limit: 300), "no \(name)")
            let found = try #require(control())
            #expect(found.accessibilityActivate(), "\(name) didn't take the press")
            await SnapshotWindow.frames(4)
        }
    }
}

/// What the page asked the shell for.
@MainActor
private final class Asked {
    var targets: [ConnectionSignInTarget] = []
}

@MainActor
private final class Ended {
    var outcome: ConnectionSignIn.Outcome?
}

/// The How far back each Sync now sent.
@MainActor
private final class Sent {
    var scopes: [ConnectionScope?] = []

    func add(_ scope: ConnectionScope?) {
        scopes.append(scope)
    }
}
