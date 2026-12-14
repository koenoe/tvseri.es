import Core
import SwiftUI

/// Step 1 (Services): Settings' Popular card (`ServiceTileFace`) as one grid
/// with a compact inline region row (`CountryFlag` + country name + `Change`
/// expanding `CountryPicker` in place). Picked services lead on initial load or
/// region change, and hold their positions while tapping so nothing shifts.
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
    @State private var orderedIDs: [Int] = []
    @State private var orderedRegion: String = ""

    private let restingCount = 14

    var body: some View {
        ScrollView {
            VStack(spacing: Spacing.s20) {
                VStack(spacing: Spacing.s12) {
                    WelcomeStepHead(
                        title: welcome.services.title,
                        bodyText: welcome.services.body,
                        stepIndex: session.flow.index,
                        stepTotal: session.flow.steps.count,
                        stepLabel: session.flow.stepLabel ?? ""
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
            .padding(.horizontal, Spacing.page)
            .padding(.top, Spacing.s8)
            .padding(.bottom, Spacing.s32)
            .frame(maxWidth: pose == .wide ? 860 : 640)
            .frame(maxWidth: .infinity)
        }
        .scrollEdgeEffectStyle(.soft, for: .top)
        .scrollEdgeEffectStyle(.soft, for: .bottom)
        .scrollIndicators(.hidden)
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
        let resting = max(restingCount, selectedIDs.count)
        let canFold = ordered.count > resting + 3
        let shown = canFold && !showAll ? Array(ordered.prefix(resting)) : ordered
        let countText = selectedIDs.isEmpty
            ? welcome.services.none
            : Welcome.fill(welcome.services.picked, ["n": String(selectedIDs.count)])

        VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
                    Text(verbatim: String(localized: .popularIn(page.region.inSentence)))
                        .kitFont(.body, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Spacer(minLength: Spacing.s8)
                    Text(verbatim: countText)
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }

                HStack(spacing: Spacing.s8) {
                    Text(verbatim: CountryFlag.emoji(page.region.code))
                        .font(.system(size: 16))
                        .accessibilityHidden(true)
                    Text(verbatim: page.region.name)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.75))
                        .lineLimit(1)
                    Spacer(minLength: Spacing.s8)
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                            pickingRegion.toggle()
                        }
                    } label: {
                        CapsuleLabel(title: .regionChange, glyph: .search16, size: .xs)
                    }
                    .buttonStyle(.borderedCapsule(.xs, active: pickingRegion))
                }

                if pickingRegion {
                    CountryPicker(countries: page.countries, selected: page.region.code) { code in
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { pickingRegion = false }
                        editor.choose(code, announce: true, data: settingsData, model: model, toast: toast)
                        Task { await session.servicesChanged(model: model) }
                    }
                    .padding(.top, Spacing.s4)
                    .transition(.opacity)
                }
            }

            LazyVGrid(columns: gridColumns, spacing: Spacing.s12) {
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

            if canFold {
                FoldPill(
                    label: showAll ? "" : String(localized: .showAllCount(ordered.count)),
                    expanded: $showAll
                )
            }
        }
        .padding(Spacing.cardPad)
        .settingsCard()
    }

    private var gridColumns: [GridItem] {
        let count = switch pose {
        case .closed: 3
        case .tall: 4
        case .wide: 6
        }
        return Array(repeating: GridItem(.flexible(), spacing: Spacing.s8), count: count)
    }

    private func syncOrder() {
        guard let page = settingsData.services else { return }
        guard orderedRegion != page.region.code || orderedIDs.isEmpty else { return }
        orderedRegion = page.region.code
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
        editor.save(next, data: settingsData, model: model, toast: nil, message: nil)
        Task { await session.servicesChanged(model: model) }
    }
}
