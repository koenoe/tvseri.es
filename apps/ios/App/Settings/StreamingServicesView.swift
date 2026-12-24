import Core
import SwiftUI

/// Settings' Streaming services, as the web's: the region (it decides the
/// services and the release dates), the member's services in their order
/// (Where to watch shows the highest one that streams a series), and the
/// region's popular ones to add. Every change saves at once and offers
/// Undo; a reorder saves without a toast, as the web's.
struct StreamingServicesView: View {
    let data: SettingsData
    /// Connected apps with a service's card open (a row's ↗ or Connect to sync)
    let onOpenCard: (String) -> Void
    /// Connected apps (the note's link)
    let onOpenConnectedApps: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var picking = false
    @State private var editor = ServicesEditor()

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .streamingServices), lede: String(localized: .streamingServicesLede))
            if let page = data.services {
                content(page)
            } else if data.servicesFailed {
                RetryLine(message: "\(String(localized: .streamingServices)) didn’t load.") {
                    await data.loadServices(model)
                }
            } else {
                content(.placeholder)
                    .placeholderState()
            }
        }
        // Back from Connected apps: a row's line and ↗ follow its links
        .task { await data.refreshStaleServicesSync(model) }
    }

    private func content(_ page: SettingsServices) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            RegionCard(page: page, picking: $picking, onPick: pick)
                .recordsSnapshotFrame("settings-region")
            YourServicesSection(
                services: page.selected,
                regionInSentence: page.region.inSentence,
                sync: data.servicesSync,
                syncPending: data.servicesSync == nil && !data.servicesSyncFailed,
                note: page.showsSyncNote(data.servicesSync) ? data.servicesSync?.note : nil,
                onChange: { save($0, toast: nil) },
                onRemove: remove,
                onOpenCard: onOpenCard,
                onOpenConnectedApps: onOpenConnectedApps
            )
            PopularServicesSection(page: page, onAdd: add)
        }
    }

    // MARK: Services

    private func save(_ next: [StreamingService], toast message: String?) {
        editor.save(next, data: data, model: model, toast: toast, reduceMotion: reduceMotion, message: message)
    }

    private func pick(_ code: String) {
        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { picking = false }
        editor.choose(code, data: data, model: model, toast: toast, reduceMotion: reduceMotion) {
            // Where each row is listed: the server answers for the saved
            // country, so only once the pick is saved
            data.servicesSyncChanged()
            await data.refreshStaleServicesSync(model)
        }
    }

    private func add(_ service: StreamingService) {
        guard let page = data.services else { return }
        save(page.selected + [service], toast: String(localized: .serviceAdded(service.name)))
    }

    private func remove(_ service: StreamingService) {
        guard let page = data.services else { return }
        save(page.selected.filter { $0.id != service.id }, toast: String(localized: .serviceRemoved(service.name)))
    }
}

extension SettingsServices {
    /// The page's skeleton: the real components on a stand-in answer.
    static let placeholder: SettingsServices = {
        // Ten names of one width: services of one name are one service
        let services = ["name", "naem", "nmae", "nmea", "neam", "nema", "anme", "anem", "amne", "amen"].enumerated().map {
            StreamingService(connection: nil, id: -1 - $0.offset, logo: "", name: "Service \($0.element)")
        }
        return SettingsServices(
            countries: [],
            providers: services,
            region: Region(chosen: false, code: "GB", inSentence: "the United Kingdom", line: "Detected from your location · decides which services and release dates you see", name: "United Kingdom"),
            selected: Array(services.prefix(3))
        )
    }()
}
