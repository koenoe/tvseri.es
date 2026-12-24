import Core
import SwiftUI

/// The services step, a vertically centred block: the head, then the Popular
/// card with its quiet region line (`Services in … · Change`), rounded-16
/// toggle tiles folded cleanly to 2 full rows per pose, and a quiet centred
/// `Show all N ⌄` link.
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
    /// The tiles that lead: picked as this region's services arrived, so
    /// nothing moves while picking
    @State private var lead: (region: String, ids: Set<Int>)?
    /// The country picked here: the note names what it leaves out
    @State private var switchedTo: String?

    var body: some View {
        WelcomeStepScroll {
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
        .scrollDismissesKeyboard(.interactively)
        // By the providers: a pick has the new region's code at once, its
        // services only once they arrive
        .onChange(of: settingsData.services?.providers, initial: true) {
            guard let page = settingsData.services, lead?.region != page.region.code else { return }
            lead = (page.region.code, ServicesShelf.heldIDs(of: page.providers, by: page.selected))
            query = ""
        }
    }

    @ViewBuilder
    private func servicesContent(_ page: SettingsServices) -> some View {
        let held = ServicesShelf.heldIDs(of: page.providers, by: page.selected)
        let pickedCount = page.selected.count
        let ordered = ServicesShelf.leading(lead?.ids ?? [], in: page.providers)
        let needle = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let matches = needle.isEmpty
            ? ordered
            : ordered.filter { $0.name.localizedStandardContains(needle) }
        let cols = columnCount
        // Derive resting row count from the stable window height (which ignores
        // keyboard insets) so focusing the filter field never collapses rows.
        let fitRows = min(max(Int((windowSize.height - 460) / 128), 2), 4)
        let pickedRows = (pickedCount + cols - 1) / cols
        let resting = max(cols * fitRows, pickedRows * cols)
        let canFold = needle.isEmpty && matches.count > resting
        let shown = canFold && !showAll ? Array(matches.prefix(resting)) : matches
        let countText = pickedCount == 0
            ? welcome.services.none
            : Welcome.fill(welcome.services.picked, ["n": String(pickedCount)])
        let heading = needle.isEmpty
            ? String(localized: .popularIn(page.region.inSentence))
            : String(localized: .matchingQuery(needle))
        // Only once the picked country's services are the ones shown
        let leftOut = switchedTo == page.region.code && !editor.switchingRegion
            ? ServicesShelf.leftOut(page.selected, by: page.providers).map(\.name)
            : []

        VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s20 : Spacing.s24) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                WelcomeServicesHeading(heading: heading, count: countText)

                WelcomeRegionLine(welcome: welcome, region: page.region) {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                        pickingRegion.toggle()
                    }
                }

                if !leftOut.isEmpty {
                    let names = leftOut.formatted(.list(type: .and))
                    let template = leftOut.count > 1 ? welcome.region.dropped.many : welcome.region.dropped.one
                    Text(verbatim: Welcome.fill(template, ["services": names, "country": page.region.inSentence]))
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }

                if pickingRegion {
                    CountryPicker(countries: page.countries, selected: page.region.code) { code in
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { pickingRegion = false }
                        if code != page.region.code { switchedTo = code }
                        editor.choose(code, data: settingsData, model: model, toast: toast, reduceMotion: reduceMotion) {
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
                WelcomeServiceTiles(services: shown, picked: held, columns: cols) { service in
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

    private func toggle(_ service: StreamingService, in page: SettingsServices) {
        editor.save(ServicesShelf.toggled(service, in: page.selected), data: settingsData, model: model, toast: toast, reduceMotion: reduceMotion, message: nil) {
            await session.servicesChanged(settingsData.services, model: model)
        }
    }
}
