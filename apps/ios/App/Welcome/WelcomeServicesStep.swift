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
    @State private var regionChosen = false
    @State private var droppedServices: [String] = []
    @State private var pendingSwitchSelected: [StreamingService] = []
    @State private var retryingFailed = false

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
                    failedServicesCard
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

        let gridGap: CGFloat = Spacing.s12

        VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s20 : Spacing.s24) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
                    Text(verbatim: heading)
                        .kitFont(pose == .closed ? .tileTitle : .body, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.9)
                    Spacer(minLength: Spacing.s8)
                    Text(verbatim: countText)
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }

                // Quiet inline region line matching prototype `.regionLine` + `.tlink`.
                let fromAccount = regionChosen || page.region.line.hasPrefix("Chosen by you")
                let origin = fromAccount ? welcome.region.fromAccount : welcome.region.fromDevice
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
                    Text(verbatim: CountryFlag.emoji(page.region.code))
                        .font(.system(size: 14))
                        .accessibilityHidden(true)
                    // wraps, never cut off (the web's `RegionLine`): closed, the
                    // country and where it came from take two lines
                    Text(verbatim: Welcome.fill(welcome.region.line, ["country": page.region.inSentence, "origin": origin]))
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                            pickingRegion.toggle()
                        }
                    } label: {
                        Text(verbatim: welcome.region.change)
                            .kitFont(.meta, weight: .medium)
                            .foregroundStyle(.white.opacity(0.8))
                            .underline(true, color: .white.opacity(0.3))
                    }
                    .buttonStyle(.plain)
                    .padding(.vertical, Spacing.s4)
                    .contentShape(Rectangle().inset(by: -Spacing.s12))
                    .accessibilityLabel(Text(verbatim: Welcome.fill(welcome.region.changeLabel, ["country": page.region.inSentence])))
                    Spacer(minLength: 0)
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
                            regionChosen = true
                            droppedServices = []
                            pendingSwitchSelected = page.selected
                        }
                        editor.choose(code, announce: true, data: settingsData, model: model, toast: toast) {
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
                serviceGhostGrid(count: cols * fitRows)
            } else if shown.isEmpty, !needle.isEmpty {
                Text(.noServiceMatches)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            } else {
                LazyVGrid(columns: gridColumns(gap: gridGap), spacing: gridGap) {
                    ForEach(shown) { service in
                        let isPicked = selectedIDs.contains(service.id)
                        Button {
                            toggle(service, in: page)
                        } label: {
                            ServiceTileFace(service: service, picked: isPicked, nameLines: 2)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(Text(verbatim: service.name))
                        .accessibilityAddTraits(isPicked ? [.isSelected] : [])
                    }
                }
            }

            if canFold && !editor.switchingRegion {
                Button {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                        showAll.toggle()
                    }
                } label: {
                    HStack(spacing: Spacing.s4) {
                        Text(verbatim: showAll ? String(localized: .showFewer) : String(localized: .showAllCount(ordered.count)))
                            .kitFont(.bodySm, weight: .medium)
                        GlyphIcon(glyph: .chevronDown15, size: 13)
                            .rotationEffect(.degrees(showAll ? 180 : 0))
                            .accessibilityHidden(true)
                    }
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.vertical, Spacing.s4)
                    .contentShape(Rectangle().inset(by: -Spacing.s12))
                }
                .buttonStyle(.plain)
                .frame(maxWidth: .infinity, alignment: .center)
                .padding(.top, Spacing.s4)
            }
        }
        .padding(WelcomeLayout.cardPadding(for: pose))
        .settingsCard()
    }

    /// Prototype `svc-failed`: keeps the Popular card shell with `×`,
    /// the error line + Try again button, and two rows of ghost service tiles.
    private var failedServicesCard: some View {
        let count = columnCount * 2
        return VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s20 : Spacing.s24) {
            Text(verbatim: welcome.region.popular)
                .kitFont(pose == .closed ? .tileTitle : .body, weight: .semibold)
                .foregroundStyle(.white)

            HStack(spacing: Spacing.s12) {
                GlyphIcon(glyph: .close16, size: 16)
                    .foregroundStyle(.white.opacity(0.75))
                    .accessibilityHidden(true)
                Text(verbatim: welcome.region.failed)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: Spacing.s8)
                Button {
                    retryingFailed = true
                    Task {
                        await settingsData.loadServices(model)
                        retryingFailed = false
                    }
                } label: {
                    Text(.tryAgain)
                }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                .disabled(retryingFailed)
            }
            .padding(.horizontal, Spacing.s16)
            .padding(.vertical, Spacing.s12)
            .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 14))

            serviceGhostGrid(count: count)
        }
        .padding(WelcomeLayout.cardPadding(for: pose))
        .settingsCard()
    }

    private func serviceGhostGrid(count: Int) -> some View {
        LazyVGrid(columns: gridColumns(gap: Spacing.s12), spacing: Spacing.s12) {
            ForEach(0..<count, id: \.self) { _ in
                VStack(spacing: Spacing.s8) {
                    Ghost(shape: RoundedRectangle(cornerRadius: 12))
                        .frame(width: 56, height: 56)
                    GhostLine(.caption, width: .points(54))
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, Spacing.s16)
                .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 16))
                .overlay {
                    RoundedRectangle(cornerRadius: 16)
                        .strokeBorder(.white.opacity(0.06), lineWidth: 1)
                }
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }

    private var columnCount: Int {
        WelcomeLayout.serviceColumnCount(for: pose, kitWide: kitWide)
    }

    private func gridColumns(gap: CGFloat) -> [GridItem] {
        Array(repeating: GridItem(.flexible(), spacing: gap), count: columnCount)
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
        editor.save(next, data: settingsData, model: model, toast: toast, message: nil) {
            await session.servicesChanged(settingsData.services, model: model)
        }
    }
}
