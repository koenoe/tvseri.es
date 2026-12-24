import Core
import SwiftUI

/// Step 1 (Services): matches prototype `D · Stage` (`servicesPickerSettings`):
/// vertically centred block, display title + TopPill, Popular card with quiet
/// inline region line (`Services in … · Change`), rounded-16 toggle tiles folded
/// cleanly to 2 full rows per pose, and a quiet centred `Show all N ⌄` link.
struct WelcomeServicesStep: View {
    let welcome: Welcome
    let session: WelcomeSession
    let settingsData: SettingsData
    let editor: ServicesEditor

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.windowSize) private var windowSize
    @Environment(\.toastCenter) private var toast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var pickingRegion = false
    @State private var showAll = false
    @State private var query = ""
    @FocusState private var filterFocused: Bool
    @State private var orderedIDs: [Int] = []
    @State private var orderedRegion: String = ""
    @State private var droppedServices: [String] = []
    @State private var pendingSwitchSelected: [StreamingService] = []

    var body: some View {
        ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                VStack(spacing: Spacing.s16) {
                    WelcomeStepHead(
                        title: welcome.services.title,
                        bodyText: welcome.services.body
                    )
                    if let top = session.top {
                        RankPill(text: "\(top.label) · \(top.title)")
                    }
                }

                if let page = settingsData.services {
                    servicesContent(page)
                } else if settingsData.servicesFailed {
                    WelcomeServicesFailedCard(welcome: welcome, settingsData: settingsData)
                } else {
                    servicesContent(.placeholder)
                        .placeholderState()
                }
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, Spacing.s24)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .scrollDismissesKeyboard(.interactively)
        .defaultScrollAnchor(.center, for: .alignment)
        .onChange(of: settingsData.services?.region.code, initial: true) { _, _ in
            syncOrder()
        }
        .onChange(of: settingsData.services?.providers) { _, providers in
            if orderedIDs.isEmpty { syncOrder() }
            guard let providers, !pendingSwitchSelected.isEmpty else { return }
            let available = Set(providers.map(\.id))
            droppedServices = pendingSwitchSelected
                .filter { !available.contains($0.id) }
                .map(\.name)
            pendingSwitchSelected = []
        }
    }

    @ViewBuilder
    private func servicesContent(_ page: SettingsServices) -> some View {
        let selectedIDs = Set(page.selected.map(\.id))
        let ordered = resolvedOrder(page)
        let needle = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let matches = needle.isEmpty
            ? ordered
            : ordered.filter { $0.name.localizedStandardContains(needle) }
        let cols = columnCount
        // Derive resting row count from the stable window height (which ignores
        // keyboard insets) so focusing the filter field never collapses rows.
        let fitRows = min(max(Int((windowSize.height - 460) / 128), 2), 4)
        let pickedRows = (selectedIDs.count + cols - 1) / cols
        let resting = max(cols * fitRows, pickedRows * cols)
        let canFold = needle.isEmpty && matches.count > resting
        let shown = canFold && !showAll ? Array(matches.prefix(resting)) : matches
        let countText = selectedIDs.isEmpty
            ? welcome.services.none
            : Welcome.fill(welcome.services.picked, ["n": String(selectedIDs.count)])
        let heading = needle.isEmpty
            ? String(localized: .popularIn(page.region.inSentence))
            : String(localized: .matchingQuery(needle))

        VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s20 : Spacing.s24) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                WelcomeServicesHeading(heading: heading, count: countText)

                WelcomeRegionLine(welcome: welcome, region: page.region) {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                        pickingRegion.toggle()
                    }
                }

                if !droppedServices.isEmpty {
                    let names = droppedServices.formatted(.list(type: .and))
                    let template = droppedServices.count > 1 ? welcome.region.dropped.many : welcome.region.dropped.one
                    Text(verbatim: Welcome.fill(template, ["services": names, "country": page.region.inSentence]))
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }

                if pickingRegion {
                    CountryPicker(countries: page.countries, selected: page.region.code) { code in
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { pickingRegion = false }
                        if code != page.region.code {
                            droppedServices = []
                            pendingSwitchSelected = page.selected
                        }
                        editor.choose(code, announce: true, data: settingsData, model: model, toast: toast, reduceMotion: reduceMotion) {
                            await session.servicesChanged(settingsData.services, model: model)
                        }
                    }
                    .padding(.top, Spacing.s4)
                    .transition(.opacity)
                }

                if !ordered.isEmpty {
                    ProfileLibraryFindField(
                        title: "",
                        prompt: String(localized: .filterServices),
                        query: $query,
                        findFocus: $filterFocused,
                        style: .welcome(),
                        onSubmitQuery: { _ in }
                    )
                    .padding(.top, Spacing.s4)
                }
            }

            if editor.switchingRegion {
                WelcomeServiceGhostGrid(rows: fitRows)
            } else if shown.isEmpty, !needle.isEmpty {
                Text(.noServiceMatches)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            } else {
                WelcomeServiceTiles(services: shown, picked: selectedIDs, columns: cols) { service in
                    toggle(service, in: page)
                }
            }

            if canFold && !editor.switchingRegion {
                WelcomeShowAllButton(showingAll: showAll, total: ordered.count) {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                        showAll.toggle()
                    }
                }
            }
        }
        .padding(WelcomeLayout.cardPadding(for: pose))
        .settingsCard()
    }

    private var columnCount: Int {
        WelcomeLayout.columnCount(for: pose, kitWide: kitWide)
    }

    private func syncOrder() {
        guard let page = settingsData.services else { return }
        guard orderedRegion != page.region.code || orderedIDs.isEmpty else { return }
        orderedRegion = page.region.code
        query = ""
        let selected = Set(page.selected.map(\.id))
        let pickedFirst = page.providers.filter { selected.contains($0.id) }
            + page.providers.filter { !selected.contains($0.id) }
        orderedIDs = pickedFirst.map(\.id)
    }

    private func resolvedOrder(_ page: SettingsServices) -> [StreamingService] {
        guard !orderedIDs.isEmpty else { return page.providers }
        let byID = Dictionary(uniqueKeysWithValues: page.providers.map { ($0.id, $0) })
        var result = orderedIDs.compactMap { byID[$0] }
        let seen = Set(result.map(\.id))
        result.append(contentsOf: page.providers.filter { !seen.contains($0.id) })
        return result
    }

    private func toggle(_ service: StreamingService, in page: SettingsServices) {
        let isPicked = page.selected.contains { $0.id == service.id }
        let next = isPicked
            ? page.selected.filter { $0.id != service.id }
            : page.selected + [service]
        editor.save(next, data: settingsData, model: model, toast: toast, reduceMotion: reduceMotion, message: nil) {
            await session.servicesChanged(settingsData.services, model: model)
        }
    }
}
