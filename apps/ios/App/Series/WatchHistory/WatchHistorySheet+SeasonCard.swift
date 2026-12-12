import Artwork
import Core
import SwiftUI

/// A season's card (`Show-history-episode.dc.html`): its header, chips,
/// the before-ask, the detail line and the date panel.
extension WatchHistorySheet {
    func seasonCard(_ season: SeriesHistory.SeasonGroup, ground: Color) -> some View {
        let nextUp = page.me?.nextUp
        let selectedCode = selectedBySeason[season.seasonNumber]
        let selectedEpisode = selectedCode.flatMap { code in
            season.episodes.first { $0.code == code }
        }
        let inlineEpisode: SeriesHistory.EpisodeItem? = if case let .episode(s, code) = inlineDate, s == season.seasonNumber {
            season.episodes.first { $0.code == code }
        } else {
            nil
        }
        let inlineRun: (refs: [Episode.Ref], rangeText: String)? = if case let .episodeRun(s, refs, text) = inlineDate, s == season.seasonNumber {
            (refs, text)
        } else {
            nil
        }
        let inlineSeasonDate = inlineDate == .season(season.seasonNumber)
        var highlightedCodes: Set<String> = []
        if let inlineEpisode { highlightedCodes.insert(inlineEpisode.code) }
        if let inlineRun {
            highlightedCodes.formUnion(inlineRun.refs.map(\.code))
        }

        return VStack(alignment: .leading, spacing: Spacing.s8) {
            // 44 pt header row: Season N, count, bordered 32×32 calendar button, bordered Season toggle
            HStack(spacing: Spacing.s8) {
                Text(season.name)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                Text(verbatim: "\(season.watchedCount) of \(season.airedCount)")
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                Spacer(minLength: Spacing.s4)

                // Board `k-borderedbtn k-xs` 32×32 calendar button
                Button {
                    withAnimation(.snappy(duration: 0.25)) {
                        inlineDate = inlineSeasonDate ? nil : .season(season.seasonNumber)
                    }
                } label: {
                    GlyphIcon(glyph: .calendar13, size: 15)
                        .foregroundStyle(.white)
                        .frame(width: 32, height: 32)
                        .background(.white.opacity(0.08), in: .circle)
                        .overlay {
                            Circle().strokeBorder(.white.opacity(0.16), lineWidth: 1)
                        }
                        .padding(.vertical, 6)
                        .contentShape(.rect)
                        .padding(.vertical, -6)
                }
                .buttonStyle(.plain)
                .disabled(season.airedCount == 0 || page.busyScope)
                .opacity(season.airedCount == 0 ? 0.3 : 1)
                .accessibilityLabel("One date for \(season.name)")

                // Board `k-borderedbtn k-xs k-has-icon`: "Mark season" / "Unmark season" (closed: "Season")
                Button {
                    if season.allAiredSkipped {
                        toast.show(MarkingCopy.allSkippedMessage(season: season.name))
                    } else if season.allAiredWatched {
                        pendingUnmarkScope = .season(number: season.seasonNumber, name: season.name)
                        confirmingUnmarkScope = true
                    } else {
                        runMarkScope(season: season.seasonNumber, when: .now)
                    }
                } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(
                            systemName: season.allAiredWatched ? "eye.fill" : "eye",
                            size: 14,
                            weight: .medium
                        )
                        .accessibilityHidden(true)
                        Text(seasonToggleLabel(season))
                            .kitFont(.caption, weight: .medium)
                            .lineLimit(1)
                    }
                    .foregroundStyle(.white)
                    .padding(.leading, 10)
                    .padding(.trailing, 14)
                    .frame(height: 32)
                    .background(.white.opacity(0.08), in: .capsule)
                    .overlay {
                        Capsule().strokeBorder(.white.opacity(0.16), lineWidth: 1)
                    }
                    .padding(.vertical, 6)
                    .contentShape(.rect)
                    .padding(.vertical, -6)
                }
                .buttonStyle(.plain)
                .disabled(season.airedCount == 0 || page.busyScope)
                .opacity(season.airedCount == 0 ? 0.3 : 1)
                .accessibilityLabel(season.allAiredWatched ? "Unmark \(season.name)" : "Mark \(season.name) watched")
            }
            .frame(minHeight: 44)

            // 5-column equal-width MarkChip grid with drag-to-paint runs
            ChipPaintGrid(
                season: season,
                mode: mode,
                nextUp: nextUp,
                busyCodes: busyCodes,
                highlightedCodes: highlightedCodes,
                groundColor: ground,
                onTap: { episode in
                    handleChipTap(episode, season: season.seasonNumber)
                },
                onCommit: { commit in
                    handlePaintCommit(commit, season: season.seasonNumber)
                },
                onPaintingChange: { painting in
                    isPainting = painting
                }
            )

            // Inline date panel under the chips (exact board `Closed · Tap sets a date, inline`)
            if let inlineEpisode {
                let status = inlineEpisode.statusLine()
                let sub = inlineEpisode.title.isEmpty
                    ? "\(inlineEpisode.code) · \(status)"
                    : "\(inlineEpisode.code) · \(inlineEpisode.title) · \(status)"
                InlineDatePanel(
                    title: "When did you watch \(MarkChip.episodeLabel(inlineEpisode.episodeNumber))?",
                    subtitle: sub,
                    airDate: inlineEpisode.airDate,
                    airDateText: inlineEpisode.airDateText,
                    isWatched: inlineEpisode.isWatched,
                    isSkipped: inlineEpisode.mark == .skipped,
                    allowSkip: true,
                    activeChoice: inlineEpisode.activeDateChoice(),
                    initialDate: inlineEpisode.watchedAt.map { Date(timeIntervalSince1970: Double($0) / 1000) },
                    onPickWhen: { when in
                        inlineDate = nil
                        applyEpisodeDate(inlineEpisode, season: season.seasonNumber, pick: when)
                    },
                    onToggleSkip: {
                        inlineDate = nil
                        toggleSkip(inlineEpisode, season: season.seasonNumber)
                    },
                    onUnmark: {
                        inlineDate = nil
                        if inlineEpisode.mark == .skipped {
                            toggleSkip(inlineEpisode, season: season.seasonNumber)
                        } else {
                            toggleWatch(inlineEpisode, season: season.seasonNumber)
                        }
                    },
                    onCancel: {
                        withAnimation(.snappy(duration: 0.22)) { inlineDate = nil }
                    }
                )
                .environment(\.leadingPane, wideLeadingColumnWidth.map { max(0, $0 - cardInnerHorizontalPadding) })
                .transition(.opacity)
            } else if let inlineRun {
                let word = inlineRun.refs.count == 1 ? "episode" : "episodes"
                let runHasWatched = season.episodes.contains { ep in
                    inlineRun.refs.contains { $0.episodeNumber == ep.episodeNumber } && (ep.isWatched || ep.mark == .skipped)
                }
                InlineDatePanel(
                    title: "When did you watch \(inlineRun.rangeText)?",
                    subtitle: "One date for all \(inlineRun.refs.count) \(word)",
                    isBulk: true,
                    isWatched: runHasWatched,
                    allowSkip: true,
                    onPickWhen: { when in
                        inlineDate = nil
                        applyRunDate(refs: inlineRun.refs, pick: when)
                    },
                    onToggleSkip: {
                        inlineDate = nil
                        skipRefs(inlineRun.refs)
                    },
                    onUnmark: {
                        inlineDate = nil
                        unmarkRefs(inlineRun.refs)
                    },
                    onCancel: {
                        withAnimation(.snappy(duration: 0.22)) { inlineDate = nil }
                    }
                )
                .environment(\.leadingPane, wideLeadingColumnWidth.map { max(0, $0 - cardInnerHorizontalPadding) })
                .transition(.opacity)
            } else if inlineSeasonDate, let history {
                let openRefs = history.openEpisodes(inSeason: season.seasonNumber)
                let skippedRefs = season.episodes
                    .filter { $0.isAired && $0.mark == .skipped }
                    .map { Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: $0.episodeNumber) }
                let allSkipped = openRefs.isEmpty && !skippedRefs.isEmpty
                let allAiredCount = history.airedNonSkippedEpisodes(inSeason: season.seasonNumber).count
                let word = allAiredCount == 1 ? "episode" : "episodes"
                InlineDatePanel(
                    title: "When did you watch \(season.name)?",
                    subtitle: "One date for all \(allAiredCount) \(word)",
                    isBulk: true,
                    isWatched: season.watchedCount > 0,
                    isSkipped: allSkipped,
                    allowSkip: !openRefs.isEmpty || !skippedRefs.isEmpty,
                    onPickWhen: { when in
                        inlineDate = nil
                        applyScopeDate(season: season.seasonNumber, history: history, pick: when)
                    },
                    onToggleSkip: {
                        inlineDate = nil
                        if allSkipped {
                            unskipRefs(skippedRefs)
                        } else {
                            skipRefs(openRefs)
                        }
                    },
                    onUnmark: {
                        inlineDate = nil
                        pendingUnmarkScope = .season(number: season.seasonNumber, name: season.name)
                        confirmingUnmarkScope = true
                    },
                    onCancel: {
                        withAnimation(.snappy(duration: 0.22)) { inlineDate = nil }
                    }
                )
                .environment(\.leadingPane, wideLeadingColumnWidth.map { max(0, $0 - cardInnerHorizontalPadding) })
                .transition(.opacity)
            } else if let askTarget = beforeAskTarget,
                      askTarget.seasonNumber == season.seasonNumber,
                      let history,
                      !history.neverAskBefore {
                let openBefore = history.openEpisodes(before: askTarget)
                if !openBefore.isEmpty {
                    beforeAskCard(target: askTarget, before: openBefore)
                        .padding(.top, Spacing.s4)
                        .transition(.opacity)
                }
            } else if let selectedEpisode {
                detailLine(selectedEpisode, season: season.seasonNumber)
                    .padding(.top, Spacing.s4)
                    .transition(.opacity)
            }
        }
        .padding(.top, Spacing.s8)
        .padding(.horizontal, cardInnerHorizontalPadding)
        .padding(.bottom, Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
    }

    private func seasonToggleLabel(_ season: SeriesHistory.SeasonGroup) -> String {
        if pose == .closed { return "Season" }
        return season.allAiredWatched ? "Unmark season" : "Mark season"
    }

    /// Web's `BeforeAsk.tsx`: shown inline inside the season card when marking
    /// a later episode while earlier aired episodes are still unwatched.
    func beforeAskCard(target: Episode.Ref, before: [Episode.Ref]) -> some View {
        return VStack(alignment: .leading, spacing: Spacing.s8 + Spacing.s2) {
            Text(verbatim: "Mark the \(before.count) before \(target.code) too?")
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)

            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                Button("Yes, just now") {
                    beforeAskTarget = nil
                    markBeforeEpisodes(before, when: .now)
                }
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.black.opacity(0.9))
                .padding(.horizontal, Spacing.s12)
                .frame(minHeight: 30)
                .background(.white, in: .capsule)
                .padding(.vertical, Spacing.s6 + 1)
                .contentShape(.rect)
                .padding(.vertical, -(Spacing.s6 + 1))
                .buttonStyle(.plain)

                Button("Yes, release dates") {
                    beforeAskTarget = nil
                    markBeforeEpisodes(before, when: .localRelease())
                }
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white)
                .padding(.horizontal, Spacing.s12)
                .frame(minHeight: 30)
                .background(.white.opacity(0.08), in: .capsule)
                .padding(.vertical, Spacing.s6 + 1)
                .contentShape(.rect)
                .padding(.vertical, -(Spacing.s6 + 1))
                .buttonStyle(.plain)

                Button("No") {
                    withAnimation(.snappy(duration: 0.2)) { beforeAskTarget = nil }
                }
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white)
                .padding(.horizontal, Spacing.s12)
                .frame(minHeight: 30)
                .background(.white.opacity(0.08), in: .capsule)
                .padding(.vertical, Spacing.s6 + 1)
                .contentShape(.rect)
                .padding(.vertical, -(Spacing.s6 + 1))
                .buttonStyle(.plain)

                Button("Never for this series") {
                    beforeAskTarget = nil
                    let plan = MarkPlan(commands: [.prefs(.init(neverAskBefore: true))])
                    Task { await page.press(plan, toast: toast) }
                }
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white.opacity(0.8))
                .padding(.horizontal, Spacing.s8)
                .frame(minWidth: 44, minHeight: 44)
                .contentShape(.rect)
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, Spacing.s12)
        .padding(.vertical, Spacing.s8 + Spacing.s2)
        .background(.black.opacity(0.22), in: RoundedRectangle(cornerRadius: 12))
    }
    /// Inline `DetailLine.tsx` (`bg-black/20`, `rounded-14`): shown under the
    /// chips after tapping an episode in `Tap marks` mode.
    private func detailLine(_ episode: SeriesHistory.EpisodeItem, season: Int) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s6) {
            HStack(spacing: Spacing.s6) {
                Text(verbatim: episode.title.isEmpty ? episode.code : "\(episode.code) · \(episode.title)")
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                if episode.isWatched, let source = episode.source {
                    HStack(spacing: Spacing.s4) {
                        if let logo = source.logo, !logo.isEmpty {
                            LogoMark(url: logo, slot: .icon) {
                                EmptyView()
                            }
                            .frame(width: 12, height: 12)
                            .clipShape(.circle)
                        }
                        Text(source.label)
                            .kitFont(.caption, weight: .medium)
                            .foregroundStyle(.white.opacity(0.75))
                            .lineLimit(1)
                    }
                    .padding(.horizontal, Spacing.s8)
                    .frame(height: 20)
                    .background(.white.opacity(0.1), in: .capsule)
                }
            }
            HStack(spacing: Spacing.s12) {
                // `DetailLine`: the line is `text-meta`.
                Text(episode.statusLine())
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
                Spacer(minLength: Spacing.s8)
                if episode.isAired {
                    Button(episode.isWatched ? "Change date" : "Add a date") {
                        withAnimation(.snappy(duration: 0.25)) {
                            inlineDate = .episode(season: season, code: episode.code)
                        }
                    }
                    .kitFont(.caption, weight: .medium)
                    .foregroundStyle(.white.opacity(0.85))
                    .padding(.horizontal, Spacing.s8)
                    .frame(minWidth: 44, minHeight: 44)
                    .contentShape(.rect)
                    .buttonStyle(.plain)
                }
            }
        }
        .padding(.horizontal, Spacing.s12 + Spacing.s2)
        .padding(.vertical, Spacing.s12)
        .background(.black.opacity(0.2), in: RoundedRectangle(cornerRadius: 12))
    }
}
