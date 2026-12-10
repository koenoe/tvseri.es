import Core
import Observation

/// What Settings reads besides the member: the Streaming services page
/// (its row's line too) and Your data's numbers. Painted from the last
/// answer kept on the device, then read again; a failed read keeps what was
/// painted, and fails visibly only when there is nothing to paint.
@MainActor
@Observable
final class SettingsData {
    var services: SettingsServices?
    private(set) var servicesFailed = false
    private(set) var counts: SettingsCounts?
    private(set) var countsFailed = false
    /// The member (`/me`) didn't load and none is kept: the profile says so
    /// with Try again (the web's `ProfilePage`), not a ghost for good.
    private(set) var meFailed = false

    /// The answers kept in memory, for the first frame.
    func paint(_ model: AppModel) {
        if services == nil { services = model.cached(.settingsServices()) }
        if counts == nil { counts = model.cached(.settingsCounts) }
    }

    func load(_ model: AppModel) async {
        guard model.phase == .signedIn else { return }
        async let services: Void = loadServices(model)
        async let counts: Void = loadCounts(model)
        async let me: Void = loadMe(model)
        _ = await (services, counts, me)
    }

    /// Reads the member when none is held (the app read it at launch).
    func loadMe(_ model: AppModel) async {
        meFailed = false
        guard model.me == nil else { return }
        await model.refresh()
        meFailed = model.phase == .signedIn && model.me == nil
    }

    func loadServices(_ model: AppModel) async {
        if services == nil { services = await model.restore(.settingsServices()) }
        servicesFailed = false
        do {
            services = try await model.load(.settingsServices())
        } catch {
            servicesFailed = services == nil
        }
    }

    func loadCounts(_ model: AppModel) async {
        if counts == nil { counts = await model.restore(.settingsCounts) }
        countsFailed = false
        do {
            counts = try await model.load(.settingsCounts)
        } catch {
            countsFailed = counts == nil
        }
    }
}
