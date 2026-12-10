import Core
import SwiftUI

/// Settings' Streaming services, as the web's: the region (it decides the
/// services and the release dates), the member's services in their order
/// (Where to watch shows the highest one that streams a series), and the
/// region's popular ones to add. Every change saves at once and offers
/// Undo; a reorder saves without a toast, as the web's.
struct StreamingServicesView: View {
    let data: SettingsData

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @State private var picking = false
    /// The newest services write: an older one's answer never lands over it.
    @State private var writes = 0

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .streamingServices), lede: String(localized: .streamingServicesLede))
            if let page = data.services {
                content(page)
            } else if data.servicesFailed {
                RetryLine(message: "\(String(localized: .streamingServices)) didn’t load.") {
                    Task { await data.loadServices(model) }
                }
            } else {
                content(.placeholder)
                    .placeholderState()
            }
        }
    }

    private func content(_ page: SettingsServices) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            RegionCard(page: page, picking: $picking, onPick: pick)
                .recordsSnapshotFrame("settings-region")
            YourServicesSection(
                services: page.selected,
                regionInSentence: page.region.inSentence,
                onChange: { save($0, toast: nil) },
                onRemove: remove
            )
            PopularServicesSection(page: page, onAdd: add)
        }
    }

    // MARK: Services

    private func add(_ service: StreamingService) {
        guard let page = data.services else { return }
        save(page.selected + [service], toast: String(localized: .serviceAdded(service.name)))
    }

    private func remove(_ service: StreamingService) {
        guard let page = data.services else { return }
        save(page.selected.filter { $0.id != service.id }, toast: String(localized: .serviceRemoved(service.name)))
    }

    /// Shows `next` at once and saves it; the list the API kept replaces
    /// it, and a refusal puts the last one back.
    private func save(_ next: [StreamingService], toast message: String?) {
        guard let before = data.services?.selected, before != next else { return }
        writes += 1
        let ticket = writes
        withAnimation(.snappy(duration: 0.24)) { data.services?.selected = next }
        if let message {
            toast?.show(message, undoLabel: String(localized: .undo), undo: { save(before, toast: nil) })
        }
        Task {
            do {
                let kept = try await model.saveWatchProviders(next.map(\.id))
                model.profileStore.recordWatchesOn(kept)
                model.profileStore.notifyLibraryChanged()
                guard ticket == writes else { return }
                data.services?.selected = kept.services
            } catch {
                guard ticket == writes else { return }
                withAnimation(.snappy(duration: 0.24)) { data.services?.selected = before }
                toast?.show(String(localized: .saveFailed), isError: true)
            }
        }
    }

    // MARK: Region

    private func pick(_ code: String) {
        withAnimation(.snappy(duration: 0.24)) { picking = false }
        guard let previous = data.services?.region.code, previous != code else { return }
        Task { await changeRegion(to: code, undo: previous) }
    }

    private func changeRegion(to code: String, undo previous: String?) async {
        do {
            let page = try await model.changeRegion(code)
            withAnimation(.snappy(duration: 0.24)) { data.services = page }
            guard let previous else { return }
            toast?.show(String(localized: .regionChosen(page.region.name)), undoLabel: String(localized: .undo), undo: {
                await changeRegion(to: previous, undo: nil)
            })
        } catch {
            toast?.show(String(localized: .saveFailed), isError: true)
        }
    }
}

extension SettingsServices {
    /// The page's skeleton: the real components on a stand-in answer.
    static let placeholder: SettingsServices = {
        let services = (1...10).map { StreamingService(connection: nil, id: -$0, logo: "", name: "Service name") }
        return SettingsServices(
            countries: [],
            providers: services,
            region: Region(code: "GB", inSentence: "the United Kingdom", line: "Detected from your location · decides which services and release dates you see", name: "United Kingdom"),
            selected: Array(services.prefix(3))
        )
    }()
}
