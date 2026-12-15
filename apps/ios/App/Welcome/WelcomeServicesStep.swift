import Core
import SwiftUI

/// Step 1 (Services): matches prototype `D · Stage` (`servicesPickerSettings`):
/// vertically centred block, display title + TopPill, Popular card with quiet
/// inline region line (`Services in … · Change`), rounded-16 toggle tiles folded
/// cleanly to 2 full rows per pose, and a quiet left-aligned `Show all N ⌄` link.
struct WelcomeServicesStep: View {
    let welcome: Welcome
    let session: WelcomeSession
    let settingsData: SettingsData
    let editor: ServicesEditor

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.toastCenter) private var toast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var pickingRegion = false
    @State private var showAll = false
    @State private var query = ""
    @FocusState private var filterFocused: Bool
    @State private var orderedIDs: [Int] = []
    @State private var orderedRegion: String = ""

    var body: some View {
        GeometryReader { proxy in
            ScrollView {
                VStack(spacing: pose == .tall ? Spacing.s24 : Spacing.s16) {
                    VStack(spacing: Spacing.s12) {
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
                        RetryLine(message: "\(String(localized: .streamingServices)) didn’t load.") {
                            await settingsData.loadServices(model)
                        }
                    } else {
                        servicesContent(.placeholder)
                            .placeholderState()
                    }
                }
                .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose))
                .padding(.top, WelcomeLayout.stepTopPadding(for: pose))
                .padding(.bottom, 84)
                .frame(maxWidth: .infinity, minHeight: proxy.size.height, alignment: .center)
            }
            .scrollEdgeEffectStyle(.soft, for: .top)
            .scrollEdgeEffectStyle(.soft, for: .bottom)
            .scrollIndicators(.hidden)
        }
        .onChange(of: settingsData.services?.region.code, initial: true) { _, _ in
            syncOrder()
        }
        .onChange(of: settingsData.services?.providers.count) { _, _ in
            if orderedIDs.isEmpty { syncOrder() }
        }
    }

    @ViewBuilder
    private func servicesContent(_ page: SettingsServices) -> some View {
        let selectedIDs = Set(page.selected.map(\.id))
        let ordered = resolvedOrder(page)
        let needle = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let matches = needle.isEmpty
            ? ordered
            : ordered.filter { $0.name.localizedCaseInsensitiveContains(needle) }
        let cols = columnCount
        // Prototype line 2979: two full rows (6 closed, 8 tall, 12 wide),
        // growing in full rows only if more are already picked.
        let pickedRows = (selectedIDs.count + cols - 1) / cols
        let resting = max(cols * 2, pickedRows * cols)
        let canFold = needle.isEmpty && matches.count > resting
        let shown = canFold && !showAll ? Array(matches.prefix(resting)) : matches
        let countText = selectedIDs.isEmpty
            ? welcome.services.none
            : Welcome.fill(welcome.services.picked, ["n": String(selectedIDs.count)])
        let heading = needle.isEmpty
            ? String(localized: .popularIn(page.region.inSentence))
            : String(localized: .matchingQuery(needle))

        let gridGap: CGFloat = Spacing.s12

        VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s16 : Spacing.s20) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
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
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
                    Text(verbatim: CountryFlag.emoji(page.region.code))
                        .font(.system(size: 14))
                        .accessibilityHidden(true)
                    Text(verbatim: "Services in \(page.region.inSentence)")
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                            pickingRegion.toggle()
                        }
                    } label: {
                        Text(.regionChange)
                            .kitFont(.meta, weight: .medium)
                            .foregroundStyle(.white.opacity(0.8))
                            .underline(true, color: .white.opacity(0.3))
                    }
                    .buttonStyle(.plain)
                    .padding(.vertical, Spacing.s4)
                    .contentShape(.rect)
                    .accessibilityLabel(Text(verbatim: "Change region, currently \(page.region.inSentence)"))
                    Spacer(minLength: 0)
                }

                if pickingRegion {
                    CountryPicker(countries: page.countries, selected: page.region.code) { code in
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { pickingRegion = false }
                        editor.choose(code, announce: true, data: settingsData, model: model, toast: toast) {
                            await session.servicesChanged(model: model)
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
                        onSubmitQuery: { _ in }
                    )
                    .padding(.top, Spacing.s4)
                }
            }

            if shown.isEmpty, !needle.isEmpty {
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

            if canFold {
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
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
            }
        }
        .padding(pose == .closed ? Spacing.s16 : Spacing.s20)
        .settingsCard()
    }

    private var columnCount: Int {
        switch pose {
        case .closed: 3
        case .tall: 4
        case .wide: 6
        }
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
        editor.save(next, data: settingsData, model: model, toast: nil, message: nil) {
            await session.servicesChanged(model: model)
        }
    }
}
