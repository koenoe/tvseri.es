import Core
import SwiftUI

/// A first sync's How far back on a card, as the member picks it: the
/// choice (nil: the day shown by default), and whether its picker is open.
struct SyncPick: Equatable {
    var scope: ConnectionScope?
    var picking = false
}

/// Connected apps' place in Settings, kept by the shell: each of Settings'
/// forms mounts it anew (a fold), so the card the viewer opened, the card a
/// link asked for and a first sync's How far back live here rather than in
/// the page's own state.
@MainActor
@Observable
final class ConnectedAppsPlace {
    /// The service whose card opens on the page's first answer (a link's own
    /// pick); nil: the first that needs the viewer
    var focus: String?
    /// The card that's open; one at a time
    private(set) var open: String?
    /// Whether the first answer chose the card that opens on arrival
    private(set) var arrived = false
    /// Each service's How far back
    private var picks: [String: SyncPick] = [:]

    /// Each opening of Settings starts here afresh.
    func reset(focusing service: String?) {
        focus = service
        open = nil
        arrived = false
        picks = [:]
    }

    /// The card the page's first answer opens, once: after that the
    /// viewer's own open card stands, whatever later answers say.
    func cardOpeningOnArrival(in page: ConnectedApps?) -> String? {
        guard !arrived, let page else { return nil }
        arrived = true
        let first = page.cardToOpen(asked: focus)
        focus = nil
        return first
    }

    func pick(for service: String) -> SyncPick {
        picks[service] ?? SyncPick()
    }

    func setPick(_ pick: SyncPick, for service: String) {
        picks[service] = pick
    }

    /// Opens the service's card, or folds it. A day picker open in the card
    /// that goes (folded, or another opened over it) is closed with it; the
    /// pick itself stays.
    func toggle(_ service: String) {
        open = open == service ? nil : service
        for (id, pick) in picks where id != open {
            var closed = pick
            closed.picking = false
            picks[id] = closed
        }
    }

    /// The first answer's own card (the web's `loadOpenApp`).
    func openOnArrival(_ service: String) {
        open = service
    }
}

/// Settings' Connected apps, as the web's page: every streaming service's
/// card in the server's order (problems first, then the member's own, then
/// "More you can connect" over the rest), one open at a time. Connect opens
/// the service's sign-in over the shell; the page is read again while a
/// sync runs and after each of its own writes.
struct ConnectedAppsView: View {
    let data: SettingsData
    let place: ConnectedAppsPlace

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.openSettings) private var openSettings
    @Environment(\.openConnectionSignIn) private var openSignIn
    @Environment(\.openURL) private var openURL
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.settingsWarmup) private var warmup
    /// The clock the moments are worded on
    @State private var now = Date.now

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(
                title: String(localized: .connectedApps),
                // The stand-in's words until the page's own are known, so the header never moves
                lede: data.connectedApps?.lede ?? Self.standIn.lede
            )
            if let page = data.connectedApps {
                group(page)
            } else if data.connectedAppsFailed {
                RetryLine(message: "\(String(localized: .connectedApps)) didn’t load.") {
                    await data.loadConnectedApps(model)
                }
            } else {
                group(Self.standIn)
                    .placeholderState()
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .task(id: model.phase) {
            guard !warmup, model.phase == .signedIn else { return }
            await data.loadConnectedApps(model)
        }
        .task(id: data.connectedApps) {
            guard !warmup else { return }
            await run()
        }
    }

    /// The page's skeleton: three closed cards on the page's own words.
    private static let standIn = ConnectedApps(
        lede: "Your streaming services mark episodes watched here.",
        more: 3,
        cards: (1...3).map { ConnectionCard(id: "service-\($0)", name: "Service name") },
        summary: ""
    )

    // MARK: The page

    private func group(_ page: ConnectedApps) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            HStack(spacing: Spacing.s12) {
                Circle()
                    .fill(.white.opacity(0.35))
                    .frame(width: 8, height: 8)
                    .accessibilityHidden(true)
                Text(.streamingServices)
                    .kitFont(.body)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
            }
            .frame(minHeight: Spacing.s24)
            hint
            // The line's place: never before the first card, nor past the last
            let more = min(max(page.more, 0), page.cards.count)
            VStack(spacing: Spacing.s16) {
                cards(page.cards.prefix(more))
                // The services the member doesn't have yet: under the line
                if more < page.cards.count {
                    moreLine
                }
                cards(page.cards.dropFirst(more))
            }
            .environment(place)
        }
    }

    /// Each row one card, whatever the page says.
    private func cards(_ cards: ArraySlice<ConnectionCard>) -> some View {
        ForEach(cards, id: \.id) { card in
            cardView(card)
        }
    }

    /// Why the cards are in this order; its last words open Streaming services.
    private var hint: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
            GlyphIcon(systemName: "list.bullet.indent", size: 14, weight: .semibold)
                .alignmentGuide(.firstTextBaseline) { $0[.bottom] - 3 }
                .accessibilityHidden(true)
            Text(hintText)
        }
        .kitFont(.meta)
            .foregroundStyle(.white.opacity(0.6))
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .environment(\.openURL, OpenURLAction { url in
                guard url.scheme == Self.settingsScheme else { return .discarded }
                openSettings(.services)
                return .handled
            })
    }

    private var hintText: AttributedString {
        var text = AttributedString(String(localized: .cardsOrderHint) + " ")
        var link = AttributedString(String(localized: .streamingServicesInSentence))
        link.link = URL(string: "\(Self.settingsScheme)://streaming-services")
        link.foregroundColor = .white.opacity(0.85)
        text += link
        return text
    }

    private static let settingsScheme = "tvseries-settings"

    /// Above the services the member doesn't have: the 8 over it and the
    /// cards' gap give the group its own air.
    private var moreLine: some View {
        HStack(spacing: Spacing.s12) {
            Text(.moreYouCanConnect)
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
                .textCase(.uppercase)
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 1)
        }
        .padding(.top, Spacing.s8)
        .accessibilityAddTraits(.isHeader)
    }

    private func cardView(_ card: ConnectionCard) -> some View {
        ConnectionCardView(
            card: card,
            isOpen: place.open == card.id,
            now: now,
            actions: ConnectionCardActions(
                connect: { scope in
                    openSignIn(ConnectionSignInTarget(card: card, scope: scope))
                },
                sync: { scope in await sync(card, scope: scope) },
                disconnect: { removing in await disconnect(card, removingFromServices: removing) },
                openWeb: { path in
                    if let url = model.webURL(path) { openURL(url) }
                }
            )
        ) {
            withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                place.toggle(card.id)
            }
        }
    }

    // MARK: The page's clock and its poll

    /// The first answer opens the card it names; then the moments follow the
    /// minute, and while a sync is going its status is read again (often in
    /// its first minute, then every half minute), as the web's one poll does.
    /// Shown again after a write, the task starts over with its answer.
    private func run() async {
        while !Task.isCancelled {
            now = .now
            if let first = place.cardOpeningOnArrival(in: data.connectedApps) {
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { place.openOnArrival(first) }
            }
            let syncing = data.connectedApps?.cards.filter { $0.sync?.syncing == true } ?? []
            let next = syncing.compactMap(\.sync)
                .map { ConnectionSession.pollDelay(elapsed: .seconds(now.timeIntervalSince(Date(epochMs: $0.requestedAt)))) }
                .min() ?? .seconds(60)
            try? await Task.sleep(for: next)
            guard !Task.isCancelled else { return }
            if !syncing.isEmpty {
                await data.reloadConnectedApps(model)
            }
        }
    }

    // MARK: Actions

    private func sync(_ card: ConnectionCard, scope: ConnectionScope?) async {
        do {
            _ = try await model.syncConnection(card.id, since: scope?.sinceDay)
        } catch LoadError.api(.syncRunning) {
            // A sync already going is what was asked for
        } catch LoadError.api(.syncTooSoon(retryAt: let at)) {
            let clock = at.map { RelativeDate.clock($0) } ?? ""
            toast?.show(String(localized: .syncTooSoon(card.name, clock)))
        } catch {
            failed(error)
        }
        // The card shows the run; one refused stays as it was
        await data.reloadConnectedApps(model)
    }

    /// Disconnects: what it marked stays. Taking the service out of Your
    /// services too offers Undo, which puts it back where it left.
    private func disconnect(_ card: ConnectionCard, removingFromServices: Bool) async {
        do {
            let answer = try await model.disconnectConnection(card.id, removingFromServices: removingFromServices)
            // The session this device kept goes with the stored one
            await ConnectionWebPage.forget(card.id)
            let removedAt = answer.removedAt
            if removedAt != nil {
                await data.loadServices(model)
            }
            await data.reloadConnectedApps(model)
            if let removedAt {
                toast?.show(String(localized: .disconnectedRemoved(card.name)), undoLabel: String(localized: .undo)) {
                    await keep(card, at: removedAt)
                }
            } else {
                toast?.show(String(localized: .disconnectedNothing(card.name)))
            }
        } catch {
            failed(error)
        }
    }

    private func keep(_ card: ConnectionCard, at place: Int) async {
        do {
            _ = try await model.keepConnectionInServices(card.id, at: place)
            await data.loadServices(model)
            await data.reloadConnectedApps(model)
        } catch {
            failed(error)
        }
    }

    /// A write that failed: "Couldn’t save", or the ended session's sign in.
    private func failed(_ error: any Error) {
        if (error as? LoadError)?.endedSession == true {
            toast?.showSignIn()
        } else {
            toast?.show(String(localized: .saveFailed), isError: true)
        }
    }
}
