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

    /// The answers kept in memory, for the first frame.
    func paint(_ model: AppModel) {
        if services == nil { services = model.cached(.settingsServices()) }
        if counts == nil { counts = model.cached(.settingsCounts) }
    }

    func load(_ model: AppModel) async {
        guard model.phase == .signedIn else { return }
        async let services: Void = loadServices(model)
        async let counts: Void = loadCounts(model)
        _ = await (services, counts)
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
