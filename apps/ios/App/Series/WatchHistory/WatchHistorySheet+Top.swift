import Artwork
import Core
import SwiftUI

/// The editor's top (web `SheetTop.tsx`): live progress, the whole-series
/// bar and the mode strip.
extension WatchHistorySheet {
    @ViewBuilder
    var progressSubheader: some View {
        if let progress = page.me?.progress {
            ProgressLineLayout {
                MemberProgressTrack(progress: progress)
                MemberProgressPercent(percent: progress.percent)
                MemberProgressCaption(progress: progress, includePercent: false, showChevron: false)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Ghost(shape: Capsule()).frame(height: 4)
                Ghost(shape: Capsule()).frame(width: 170, height: 14)
            }
            .frame(maxWidth: .infinity, minHeight: 28, alignment: .leading)
            .ghostPulse()
        }
    }

    func wholeSeriesCard(_ history: SeriesHistory) -> some View {
        let allComplete = history.isComplete
        let openRefs = history.openEpisodes(inSeason: nil)
        let nothingOpen = openRefs.isEmpty

        return VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: Spacing.s8) {
                if pose == .closed {
                    VStack(alignment: .leading, spacing: 2) {
                        seriesTitle
                        Text(verbatim: "\(history.watchedCount) of \(history.airedCount) watched")
                            .kitFont(.meta)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                    .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)
                } else {
                    HStack(spacing: 0) {
                        seriesTitle
                        // `SheetTop`: the line is `text-body-sm text-white/60`.
                        Text(verbatim: " · \(history.watchedCount) of \(history.airedCount) watched")
                            .kitFont(.bodySm)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                    .frame(minWidth: 0, maxWidth: .infinity, alignment: .leading)
                }

                Button {
                    withAnimation(.snappy(duration: 0.25)) {
                        inlineDate = inlineDate == .all ? nil : .all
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
                .disabled(nothingOpen || page.busyScope)
                .opacity(nothingOpen ? 0.3 : 1)
                .accessibilityLabel("When did you watch \(spokenTitle)?")

                Button {
                    if history.allAiredSkipped {
                        toast.show(MarkingCopy.allSkippedMessage())
                    } else if allComplete {
                        pendingUnmarkScope = .all
                        confirmingUnmarkScope = true
                    } else {
                        runMarkScope(season: nil, when: .now)
                    }
                } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(
                            systemName: allComplete ? "eye.fill" : "eye",
                            size: 14,
                            weight: .medium
                        )
                        .accessibilityHidden(true)
                        // `SheetToggle`: caption on a phone, `text-meta` from md.
                        Text(allComplete ? "Unmark all" : (pose == .closed ? "Mark all" : "Mark all watched"))
                            .kitFont(pose == .closed ? .caption : .meta, weight: .medium)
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
                .disabled(history.airedCount == 0 || page.busyScope)
                .opacity(history.airedCount == 0 ? 0.3 : 1)
                .accessibilityLabel(allComplete ? "Unmark the whole series" : "Mark the whole series watched")
            }
            .frame(minHeight: 44)

            if inlineDate == .all {
                InlineDatePanel(
                    title: "When did you watch \(spokenTitle)?",
                    subtitle: "One date for all \(openRefs.count) open episodes",
                    isBulk: true,
                    isWatched: history.watchedCount > 0,
                    allowSkip: false,
                    wideSplit: pose == .wide,
                    onPickWhen: { when in
                        inlineDate = nil
                        applyScopeDate(season: nil, history: history, pick: when)
                    },
                    onToggleSkip: {},
                    onUnmark: {
                        inlineDate = nil
                        pendingUnmarkScope = .all
                        confirmingUnmarkScope = true
                    },
                    onCancel: {
                        withAnimation(.snappy(duration: 0.22)) { inlineDate = nil }
                    }
                )
                .environment(\.leadingPane, wideLeadingColumnWidth.map { max(0, $0 - cardInnerHorizontalPadding) })
                .transition(.opacity)
            }
        }
        .padding(.horizontal, cardInnerHorizontalPadding)
        .padding(.vertical, Spacing.s8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 16))
    }

    private var legendToggleButton: some View {
        Button {
            withAnimation(.snappy(duration: 0.22)) {
                showLegend.toggle()
            }
        } label: {
            HStack(spacing: Spacing.s6) {
                Image(systemName: "questionmark.circle")
                    .font(.system(size: 14, weight: .medium))
                Text("Legend")
                    .kitFont(.bodySm, weight: .medium)
            }
            .foregroundStyle(showLegend ? .white : .white.opacity(0.7))
            .padding(.horizontal, Spacing.s12 - Spacing.s2)
            .frame(height: 32)
            .background(showLegend ? .white.opacity(0.1) : .clear, in: RoundedRectangle(cornerRadius: 8))
            .padding(.vertical, 6)
            .contentShape(.rect)
            .padding(.vertical, -6)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(showLegend ? "Hide legend" : "Show legend")
    }

    func modeStrip(disabled: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            if pose == .closed {
                Picker("Edit mode", selection: $mode) {
                    ForEach(HistoryEditMode.allCases) { item in
                        Text(item.compactLabel).tag(item)
                    }
                }
                .pickerStyle(.segmented)
                .disabled(disabled)
                .onChange(of: mode) { _, _ in
                    inlineDate = nil
                }

                HStack(alignment: .top, spacing: Spacing.s8) {
                    Text(mode.hint)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(2, reservesSpace: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    legendToggleButton
                        .disabled(disabled)
                }
            } else {
                HStack(spacing: Spacing.s16) {
                    Picker("Edit mode", selection: $mode) {
                        ForEach(HistoryEditMode.allCases) { item in
                            Text(item.label).tag(item)
                        }
                    }
                    .pickerStyle(.segmented)
                    .frame(maxWidth: 420)
                    .disabled(disabled)
                    .onChange(of: mode) { _, _ in
                        inlineDate = nil
                    }

                    Spacer(minLength: 0)

                    legendToggleButton
                        .disabled(disabled)
                }

                Text(mode.hint)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }
}
