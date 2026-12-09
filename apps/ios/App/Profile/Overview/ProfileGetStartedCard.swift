import Artwork
import Core
import SwiftUI

/// Web `GetStarted` (`_components/overview/GetStarted.tsx`):
/// two inline iOS steps (`Your services` + `Already seen` 4/8-column grid),
/// omitting web's CSV/extension import step.
struct ProfileGetStartedCard: View {
    @Bindable var session: ProfileSession
    let getStarted: ProfileOverview.GetStarted
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var selectedServices: Set<Int>
    @State private var seenSeriesIDs: Set<Int> = []

    init(
        session: ProfileSession,
        getStarted: ProfileOverview.GetStarted,
        toast: ToastCenter
    ) {
        self.session = session
        self.getStarted = getStarted
        self.toast = toast
        self._selectedServices = State(
            initialValue: Set(getStarted.regionServices.filter(\.selected).map(\.id))
        )
    }

    var body: some View {
        let iosSteps = getStarted.steps.filter { $0.kind != .history }
        let servicesDone = !selectedServices.isEmpty || (iosSteps.first { $0.kind == .services }?.done ?? false)
        let seenDone = !seenSeriesIDs.isEmpty || (iosSteps.first { $0.kind == .alreadySeen }?.done ?? false)
        let doneCount = (servicesDone ? 1 : 0) + (seenDone ? 1 : 0)
        let providers = Array(getStarted.regionServices.prefix(6))
        let seenShows = Array(getStarted.seenSuggestions.prefix(8))

        if !iosSteps.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                ProfileSectionHead(
                    title: "Get started",
                    dotColor: .white,
                    trailing: {
                        progressIndicator(done: doneCount, total: iosSteps.count)
                    }
                )

                Text("Two steps and this page runs itself: what’s out, what’s next and what’s coming.")
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.top, -Spacing.s12)

                VStack(alignment: .leading, spacing: Spacing.s8) {
                    ForEach(Array(iosSteps.enumerated()), id: \.element.id) { index, step in
                        let stepDone = step.kind == .services ? servicesDone : (step.kind == .alreadySeen ? seenDone : step.done)
                        stepRow(
                            number: index + 1,
                            step: step,
                            done: stepDone,
                            providers: providers,
                            seenShows: seenShows
                        )
                    }
                }
                .padding(18)
                .background(.black.opacity(0.22), in: .rect(cornerRadius: 30))
            }
            .onChange(of: getStarted.regionServices) { _, next in
                selectedServices = Set(next.filter(\.selected).map(\.id))
            }
        }
    }

    private func progressIndicator(done: Int, total: Int) -> some View {
        HStack(spacing: Spacing.s12) {
            Text("\(done) of \(total) done")
                .kitFont(.caption)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)

            HStack(spacing: Spacing.s4) {
                ForEach(0..<max(1, total), id: \.self) { index in
                    RoundedRectangle(cornerRadius: 2)
                        .fill(index < done ? Color.white : .white.opacity(0.12))
                        .frame(height: 4)
                }
            }
            .frame(width: 96)
        }
        .accessibilityElement(children: .combine)
    }

    private func stepRow(
        number: Int,
        step: ProfileOverview.GetStarted.Step,
        done: Bool,
        providers: [ProfileOverview.GetStarted.Service],
        seenShows: [ProfileOverview.GetStarted.Show]
    ) -> some View {
        HStack(alignment: .top, spacing: Spacing.s16) {
            stepCircle(number: number, done: done)

            VStack(alignment: .leading, spacing: Spacing.s6) {
                Text(step.title)
                    .kitFont(.body, weight: .semibold)
                    .foregroundStyle(.white)

                Text(step.kind == .services
                    ? "Coming up and suggestions only show what you can watch."
                    : "Seen series go to Finished and stay out of your suggestions.")
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.top, -Spacing.s4)
                    .padding(.bottom, Spacing.s4)

                switch step.kind {
                case .services:
                    servicesGrid(providers)
                case .alreadySeen:
                    seenGrid(seenShows)
                case .history, .unknown:
                    EmptyView()
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(Spacing.s16)
        .background(.white.opacity(0.04), in: .rect(cornerRadius: 12))
    }

    private func stepCircle(number: Int, done: Bool) -> some View {
        ZStack {
            if done {
                Circle()
                    .fill(.white)
                GlyphIcon(glyph: .check16, size: 16)
                    .foregroundStyle(Color.ink)
            } else {
                Circle()
                    .strokeBorder(.white.opacity(0.2), lineWidth: 2)
                Text("\(number)")
                    .kitFont(.bodySm, weight: .medium)
                    .monospacedDigit()
                    .foregroundStyle(.white)
            }
        }
        .frame(width: 32, height: 32)
        .animation(reduceMotion ? nil : .snappy(duration: 0.22), value: done)
        .accessibilityHidden(true)
    }

    private func servicesGrid(_ providers: [ProfileOverview.GetStarted.Service]) -> some View {
        FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
            ForEach(providers) { service in
                let active = selectedServices.contains(service.id)
                Button {
                    toggleService(service.id)
                } label: {
                    HStack(spacing: Spacing.s8) {
                        LogoMark(url: service.logo, slot: .icon) {
                            Color.white.opacity(0.12)
                        }
                        .frame(width: 20, height: 20)
                        .clipShape(.rect(cornerRadius: 5))
                        .overlay {
                            RoundedRectangle(cornerRadius: 5)
                                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                        }

                        Text(service.name)
                            .lineLimit(1)

                        if active {
                            GlyphIcon(glyph: .check13, size: 13)
                                .accessibilityHidden(true)
                        }
                    }
                }
                .buttonStyle(.borderedCapsule(.xs, leadingIcon: true, active: active))
                .disabled(session.isSavingProviders)
                .sensoryFeedback(.selection, trigger: active)
            }
        }
    }

    private func seenGrid(_ shows: [ProfileOverview.GetStarted.Show]) -> some View {
        let count = pose == .closed ? 4 : 8
        let columns = Array(repeating: GridItem(.flexible(), spacing: 10, alignment: .top), count: count)

        return LazyVGrid(columns: columns, spacing: 10) {
            ForEach(shows) { show in
                let isSeen = seenSeriesIDs.contains(show.seriesId)
                Button {
                    markAlreadySeen(show)
                } label: {
                    ZStack {
                        Picture(show.poster, .poster, radius: 8, title: show.title)
                            .aspectRatio(2 / 3, contentMode: .fit)
                            .brightness(isSeen ? -0.35 : 0)
                            .saturation(isSeen ? 0.5 : 1)

                        if isSeen {
                            VStack(spacing: Spacing.s6) {
                                ZStack {
                                    Circle().fill(.white)
                                    GlyphIcon(glyph: .check13, size: 13)
                                        .foregroundStyle(Color.ink)
                                }
                                .frame(width: 28, height: 28)

                                Text("Seen")
                                    .kitFont(.caption, weight: .medium)
                                    .foregroundStyle(.white)
                            }
                        } else {
                            ZStack {
                                Circle()
                                    .fill(Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.5))
                                    .overlay {
                                        Circle().strokeBorder(.white.opacity(0.2), lineWidth: 2)
                                    }
                                GlyphIcon(glyph: .eye13, size: 13)
                                    .foregroundStyle(.white)
                            }
                            .frame(width: 28, height: 28)
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
                            .padding(Spacing.s6)
                        }
                    }
                    .animation(reduceMotion ? nil : .snappy(duration: 0.22), value: isSeen)
                }
                .buttonStyle(TileButton())
                .disabled(isSeen)
                .accessibilityLabel(isSeen ? "\(show.title), seen" : "Mark \(show.title) as already seen")
            }
        }
    }

    private func toggleService(_ id: Int) {
        let prior = selectedServices
        if selectedServices.contains(id) {
            selectedServices.remove(id)
        } else {
            selectedServices.insert(id)
        }
        let next = Array(selectedServices).sorted()
        Task {
            let ok = await session.saveWatchProviders(next, model: model)
            if !ok {
                selectedServices = prior
                toast.show("Couldn’t save services.", isError: true)
            }
        }
    }

    /// The web's "Seen it" (`markSeen`, `lib/marking/showActions.ts`): marks
    /// what is open with no date, so this year's Stats and History stay
    /// untouched, and never unmarks (the server's mark-scope leaves watched
    /// and skipped episodes as they are). It decides from the series' own
    /// state first; Undo takes back only what this press marked, which the
    /// app knows only when nothing was watched before it.
    private func markAlreadySeen(_ show: ProfileOverview.GetStarted.Show) {
        guard !seenSeriesIDs.contains(show.seriesId) else { return }
        seenSeriesIDs.insert(show.seriesId)
        let region = session.region
        Task {
            // Without the series' state nothing is written, as the web refuses (`refuseUnavailable`).
            guard let prior = try? await model.load(.seriesMe(show.seriesId, region: region)) else {
                seenSeriesIDs.remove(show.seriesId)
                toast.show(MarkingCopy.unavailableMessage, isError: true)
                return
            }
            if prior.allWatched {
                toast.show(MarkingCopy.seenMessage)
                return
            }
            do {
                _ = try await model.applyMutation(
                    show.seriesId,
                    region: region,
                    command: .markScope(seasonNumber: nil, when: .unknown)
                )
            } catch {
                seenSeriesIDs.remove(show.seriesId)
                toast.show("Couldn’t mark \(show.title) watched.", isError: true)
                return
            }
            let message = MarkingCopy.seenMessage(title: show.title)
            guard prior.watchedCount == 0 else {
                toast.show(message)
                return
            }
            toast.show(message, undoLabel: "Undo") {
                seenSeriesIDs.remove(show.seriesId)
                _ = try? await model.applyMutation(
                    show.seriesId,
                    region: region,
                    command: .unmarkScope(seasonNumber: nil)
                )
            }
        }
    }
}
