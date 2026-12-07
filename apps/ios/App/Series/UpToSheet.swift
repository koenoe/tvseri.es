import Core
import SwiftUI

/// "I'm up to…" sheet (`DESIGN.md:336`, web `UpToDialog.tsx`): lets a viewer
/// pick the last episode they've watched and marks every aired episode from
/// S01E01 up to that episode in one action.
struct UpToSheet: View {
    enum WhenChoice: String, CaseIterable, Identifiable {
        case now = "Just now"
        case release = "On air date"
        case unknown = "I don't remember"
        case custom = "Pick a date"

        var id: Self { self }
    }

    let page: SeriesPage
    let series: Series
    let toast: ToastCenter
    let onClose: () -> Void

    @State private var history: SeriesHistory?
    @State private var selectedSeason: Int = 1
    @State private var selectedTarget: Episode.Ref?
    @State private var whenChoice: WhenChoice = .now
    @State private var customDate = Date.now
    @State private var saving = false
    @State private var failed = false

    var body: some View {
        NavigationStack {
            Group {
                if let history {
                    formBody(history)
                } else if failed {
                    RetryLine(message: .episodeUnavailable) {
                        Task { await loadHistory() }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    ProgressView()
                        .tint(.white)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .navigationTitle("I'm up to…")
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel", action: onClose)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(confirmLabel) {
                        Task { await save() }
                    }
                    .disabled(selectedCount == 0 || saving)
                }
            }
        }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
        .task { await loadHistory() }
    }

    private func formBody(_ history: SeriesHistory) -> some View {
        let activeSeason = history.seasons.first { $0.seasonNumber == selectedSeason } ?? history.seasons.first
        let columns = [GridItem(.adaptive(minimum: 48), spacing: Spacing.s8)]

        return ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s20) {
                Text("Tap the last episode you watched. Everything before it will be marked watched too.")
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.65))

                if history.seasons.count > 1 {
                    if history.seasons.count <= 5 {
                        Picker("Season", selection: $selectedSeason) {
                            ForEach(history.seasons) { season in
                                Text(verbatim: "S\(season.seasonNumber)").tag(season.seasonNumber)
                            }
                        }
                        .pickerStyle(.segmented)
                    } else {
                        Menu {
                            ForEach(history.seasons) { season in
                                Button(season.name) { selectedSeason = season.seasonNumber }
                            }
                        } label: {
                            HStack(spacing: Spacing.s6) {
                                Text(activeSeason?.name ?? "Season \(selectedSeason)")
                                    .kitFont(.body, weight: .semibold)
                                GlyphIcon(systemName: "chevron.up.chevron.down", size: 12, textStyle: .body, weight: .semibold)
                                    .accessibilityHidden(true)
                            }
                            .foregroundStyle(.white)
                            .padding(.horizontal, Spacing.s16)
                            .frame(height: 40)
                            .background(.white.opacity(0.1), in: .capsule)
                        }
                    }
                }

                if let activeSeason {
                    LazyVGrid(columns: columns, spacing: Spacing.s12) {
                        ForEach(activeSeason.episodes) { episode in
                            let ref = Episode.Ref(seasonNumber: activeSeason.seasonNumber, episodeNumber: episode.episodeNumber)
                            let included = isIncluded(ref)
                            let isEndpoint = selectedTarget == ref
                            let shape = RoundedRectangle(cornerRadius: 12)
                            Button {
                                selectedTarget = ref
                            } label: {
                                Text(verbatim: "\(episode.episodeNumber)")
                                    .kitFont(.bodySm, weight: included ? .semibold : .medium)
                                    .monospacedDigit()
                                    .foregroundStyle(episode.isAired ? .white : .white.opacity(0.25))
                                    .frame(maxWidth: .infinity)
                                    .frame(height: 44)
                                    .background(
                                        isEndpoint
                                            ? Color.cyan.opacity(0.4)
                                            : included
                                                ? Color.cyan.opacity(0.2)
                                                : Color.white.opacity(episode.isAired ? 0.06 : 0.03),
                                        in: shape
                                    )
                                    .overlay {
                                        shape.strokeBorder(
                                            included ? Color.cyan.opacity(isEndpoint ? 1 : 0.65) : .white.opacity(episode.isAired ? 0.16 : 0.06),
                                            lineWidth: isEndpoint ? 2 : 1
                                        )
                                    }
                            }
                            .buttonStyle(.plain)
                            .disabled(!episode.isAired)
                        }
                    }
                }

                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text("WHEN")
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))

                    let whenColumns = [GridItem(.flexible(), spacing: Spacing.s8), GridItem(.flexible(), spacing: Spacing.s8)]
                    LazyVGrid(columns: whenColumns, spacing: Spacing.s8) {
                        ForEach(WhenChoice.allCases) { choice in
                            let selected = whenChoice == choice
                            Button {
                                whenChoice = choice
                            } label: {
                                Text(choice.rawValue)
                                    .kitFont(.caption, weight: selected ? .semibold : .medium)
                                    .foregroundStyle(selected ? .white : .white.opacity(0.75))
                                    .lineLimit(2)
                                    .multilineTextAlignment(.center)
                                    .frame(maxWidth: .infinity, minHeight: 40)
                                    .padding(.horizontal, Spacing.s8)
                                    .background(
                                        selected ? Color.cyan.opacity(0.24) : Color.white.opacity(0.06),
                                        in: RoundedRectangle(cornerRadius: 10)
                                    )
                                    .overlay {
                                        RoundedRectangle(cornerRadius: 10)
                                            .strokeBorder(
                                                selected ? Color.cyan.opacity(0.85) : .white.opacity(0.14),
                                                lineWidth: selected ? 1.5 : 1
                                            )
                                    }
                            }
                            .buttonStyle(.plain)
                            .accessibilityAddTraits(selected ? .isSelected : [])
                        }
                    }

                    if whenChoice == .custom {
                        DatePicker(
                            "Watched date",
                            selection: $customDate,
                            in: ...Date.now,
                            displayedComponents: [.date]
                        )
                        .datePickerStyle(.graphical)
                        .padding(.top, Spacing.s8)
                    }
                }
            }
            .padding(.horizontal, Spacing.s20)
            .padding(.top, Spacing.s12)
            .padding(.bottom, Spacing.s32)
        }
        .scrollIndicators(.hidden)
    }

    private func isIncluded(_ ref: Episode.Ref) -> Bool {
        guard let target = selectedTarget else { return false }
        return (ref.seasonNumber, ref.episodeNumber) <= (target.seasonNumber, target.episodeNumber)
    }

    private var selectedEpisodes: [Episode.Ref] {
        guard let history, let target = selectedTarget else { return [] }
        var refs: [Episode.Ref] = []
        for season in history.seasons {
            for episode in season.episodes where episode.isAired {
                let ref = Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: episode.episodeNumber)
                if (ref.seasonNumber, ref.episodeNumber) <= (target.seasonNumber, target.episodeNumber) {
                    refs.append(ref)
                }
            }
        }
        return refs
    }

    private var selectedCount: Int {
        selectedEpisodes.count
    }

    private var confirmLabel: String {
        selectedCount > 0 ? "Mark \(selectedCount)" : "Mark"
    }

    private func resolvedWhen() -> MarkWhen {
        switch whenChoice {
        case .now: .now
        case .release: .localRelease()
        case .unknown: .unknown
        case .custom: .date(Int64(customDate.timeIntervalSince1970 * 1000))
        }
    }

    private func save() async {
        let refs = selectedEpisodes
        guard !refs.isEmpty else { return }
        saving = true
        defer { saving = false }
        let when = resolvedWhen()
        let items = refs.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: when) }
        do {
            _ = try await page.apply(.markEpisodes(items))
            onClose()
            let word = refs.count == 1 ? "episode" : "episodes"
            toast.show("Marked \(refs.count) \(word) watched")
        } catch {
            toast.show("Couldn't mark episodes")
        }
    }

    private func loadHistory() async {
        failed = false
        do {
            let loaded = try await page.loadHistory()
            history = loaded
            if let first = loaded.seasons.first?.seasonNumber {
                selectedSeason = first
            }
        } catch {
            failed = history == nil
        }
    }
}
