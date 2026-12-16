import Core
import Observation

/// What Settings reads besides the member: the Streaming services page
/// (its row's line too), Your data's numbers, and the Passkeys page (read
/// as it opens: its row's line is static). Painted from the last
/// answer kept on the device, then read again; a failed read keeps what was
/// painted, and fails visibly only when there is nothing to paint. A
/// failure stands until an answer replaces it, so its card stays, busy,
/// while Try again reads (the web's `TryAgain`).
@MainActor
@Observable
final class SettingsData {
    var services: SettingsServices?
    private(set) var servicesFailed = false
    /// The member's passkeys; a write's answer replaces them.
    var passkeys: Passkeys?
    private(set) var passkeysFailed = false
    private(set) var counts: SettingsCounts?
    private(set) var countsFailed = false
    /// Connected apps: the page, and its row's line from the last answer
    /// kept, so opening Settings reads nothing for it.
    var connectedApps: ConnectedApps?
    private(set) var connectedAppsFailed = false
    /// The member (`/me`) didn't load and none is kept: the profile says so
    /// with Try again (the web's `ProfilePage`), not a ghost for good.
    private(set) var meFailed = false
    /// Set by Settings as it opens: a read's logos come into memory first.
    @ObservationIgnored var logos: ServiceLogoWarm?

    /// The answers kept in memory, for the first frame.
    func paint(_ model: AppModel) {
        if services == nil { services = model.cached(.settingsServices()) }
        if counts == nil { counts = model.cached(.settingsCounts) }
        if passkeys == nil { passkeys = model.cached(.passkeys) }
        if connectedApps == nil { connectedApps = model.cached(ConnectedApps.connectedApps) }
    }

    func load(_ model: AppModel) async {
        guard model.phase == .signedIn else { return }
        async let services: Void = loadServices(model)
        async let counts: Void = loadCounts(model)
        async let me: Void = loadMe(model)
        _ = await (services, counts, me)
        // The row's line from the device's copy alone: the page reads it fresh
        if connectedApps == nil, let kept = await model.restore(ConnectedApps.connectedApps) {
            await logos?(logos: kept.cards.map(\.logo))
            connectedApps = kept
        }
    }

    /// Reads the member when none is held (the app read it at launch).
    func loadMe(_ model: AppModel) async {
        guard model.me == nil else {
            meFailed = false
            return
        }
        await model.refresh()
        meFailed = model.phase == .signedIn && model.me == nil
    }

    func loadServices(_ model: AppModel) async {
        if services == nil, let kept = await model.restore(.settingsServices()) {
            await show(kept)
        }
        do {
            await show(try await model.load(.settingsServices()))
            servicesFailed = false
        } catch {
            servicesFailed = services == nil
        }
    }

    /// An answer, its logos warmed first (`ServiceLogoWarm`).
    private func show(_ next: SettingsServices) async {
        if next != services { await logos?(next) }
        services = next
    }

    func loadPasskeys(_ model: AppModel) async {
        guard model.phase == .signedIn else { return }
        if passkeys == nil { passkeys = await model.restore(.passkeys) }
        do {
            passkeys = try await model.load(.passkeys)
            passkeysFailed = false
        } catch {
            passkeysFailed = passkeys == nil
        }
    }

    func loadCounts(_ model: AppModel) async {
        if counts == nil { counts = await model.restore(.settingsCounts) }
        do {
            counts = try await model.load(.settingsCounts)
            countsFailed = false
        } catch {
            countsFailed = counts == nil
        }
    }
}

extension SettingsData {
    /// Connected apps as it opens and after each of its writes (`joining:
    /// false`, never a read that left before the write landed). A service
    /// the answer says isn't linked keeps no sign-in on the device: one
    /// disconnected on the web is forgotten here too.
    func loadConnectedApps(_ model: AppModel, joining: Bool = true) async {
        guard model.phase == .signedIn else { return }
        if connectedApps == nil { connectedApps = await model.restore(ConnectedApps.connectedApps) }
        do {
            let page = try await model.loadConnectedApps(joining: joining)
            if page != connectedApps { await logos?(logos: page.cards.map(\.logo)) }
            connectedApps = page
            connectedAppsFailed = false
            if let member = model.me?.id {
                for card in page.cards where !card.isLinked && ConnectionWebStore.keeps(member: member, service: card.id) {
                    await ConnectionWebStore.forget(member: member, service: card.id)
                }
            }
        } catch {
            connectedAppsFailed = connectedApps == nil
        }
    }
}

/// Core's `ServicesEditor` reads and writes the page it holds.
extension SettingsData: ServicesPageHolding {}
