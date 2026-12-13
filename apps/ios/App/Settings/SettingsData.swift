import Core
import Observation

/// What Settings reads besides the member: the Streaming services page
/// (its row's line too), Your data's numbers and Connected apps (its row's
/// line too). Painted from the last
/// answer kept on the device, then read again; a failed read keeps what was
/// painted, and fails visibly only when there is nothing to paint. A
/// failure stands until an answer replaces it, so its card stays, busy,
/// while Try again reads (the web's `TryAgain`).
@MainActor
@Observable
final class SettingsData {
    var services: SettingsServices?
    private(set) var servicesFailed = false
    var connectedApps: ConnectedApps?
    private(set) var connectedAppsFailed = false
    private(set) var counts: SettingsCounts?
    private(set) var countsFailed = false
    /// The member (`/me`) didn't load and none is kept: the profile says so
    /// with Try again (the web's `ProfilePage`), not a ghost for good.
    private(set) var meFailed = false
    /// Set by Settings as it opens: a read's logos come into memory first.
    @ObservationIgnored var logos: ServiceLogoWarm?

    /// The answers kept in memory, for the first frame.
    func paint(_ model: AppModel) {
        if services == nil { services = model.cached(.settingsServices()) }
        if connectedApps == nil { connectedApps = model.cached(.connectedApps) }
        if counts == nil { counts = model.cached(.settingsCounts) }
    }

    func load(_ model: AppModel) async {
        guard model.phase == .signedIn else { return }
        async let services: Void = loadServices(model)
        async let counts: Void = loadCounts(model)
        async let me: Void = loadMe(model)
        async let kept: Void = restoreConnectedApps(model)
        _ = await (services, counts, me, kept)
    }

    /// The last Connected apps page kept on the device, for its row's line.
    /// The page itself is read when it is shown (`loadConnectedApps`).
    private func restoreConnectedApps(_ model: AppModel) async {
        if connectedApps == nil { connectedApps = await model.restore(.connectedApps) }
    }

    /// Connected apps, read when its page shows.
    func loadConnectedApps(_ model: AppModel) async {
        if connectedApps == nil, let kept = await model.restore(.connectedApps) {
            connectedApps = kept
        }
        do {
            connectedApps = try await model.loadConnectedApps()
            connectedAppsFailed = false
        } catch {
            connectedAppsFailed = connectedApps == nil
        }
    }

    /// Connected apps after one of its own writes, or while a sync runs:
    /// never joins a read that may have left before the write landed.
    func reloadConnectedApps(_ model: AppModel) async {
        do {
            connectedApps = try await model.loadConnectedApps(joining: false)
            connectedAppsFailed = false
        } catch {
            connectedAppsFailed = connectedApps == nil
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
