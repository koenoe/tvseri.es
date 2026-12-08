import Core
import SwiftUI

/// Callbacks supplied by `SeriesBody` so `FocusTile`, `EpisodeTileView`, and
/// `CompactRow` can attach role-based context menus without threading 5 parameters
/// through every intermediate view.
struct EpisodeMenuActions: @unchecked Sendable {
    let page: SeriesPage
    let toast: ToastCenter
    let locked: Bool
    let onOpenEpisode: @MainActor (Episode.Ref, _ startWithDatePicker: Bool) -> Void
    let onOpenUpTo: @MainActor (Episode.Ref) -> Void
    let onOpenHistory: @MainActor (Int) -> Void
}

extension EnvironmentValues {
    @Entry var episodeMenuActions: EpisodeMenuActions? = nil
}

/// Role-based long-press `.contextMenu` on aired episode tiles (`FocusTile`,
/// `EpisodeTileView`, `CompactRow`), matching `long-press-and-season-plan.md`:
/// - Unaired or signed out or locked: **no menu** (dead/disabled clutter stays off).
/// - Unwatched: Mark watched, Mark up to here, Add a date…, Skip episode.
/// - Watched: Unmark (destructive), Change date…, Skip episode (unmarks first), See full history.
/// - Skipped: Mark watched, Unskip episode.
private struct EpisodeTileContextMenu: ViewModifier {
    let episode: EpisodeTile

    @Environment(AppModel.self) private var model
    @Environment(\.episodeMenuActions) private var actions

    func body(content: Content) -> some View {
        if model.phase == .signedIn,
           episode.mark != .unaired,
           let actions,
           !actions.locked {
            content
                .contentShape(.contextMenuPreview, RoundedRectangle(cornerRadius: 12))
                .contextMenu {
                    switch episode.mark {
                    case .open, .next, .unknown:
                        Button("Mark \(episode.code) watched", systemImage: "eye") {
                            markWatched(actions: actions)
                        }
                        Button("Mark up to \(episode.code)", systemImage: "text.line.first.and.arrowtriangle.forward") {
                            actions.onOpenUpTo(episode.ref)
                        }
                        Button("Add a date…", systemImage: "calendar") {
                            actions.onOpenEpisode(episode.ref, true)
                        }
                        Button("Skip episode", systemImage: "forward.end") {
                            skipEpisode(actions: actions, wasWatched: false)
                        }
                    case .watched, .undated:
                        Button("Unmark \(episode.code)", systemImage: "eye.slash", role: .destructive) {
                            unmarkWatched(actions: actions)
                        }
                        Button("Change date…", systemImage: "calendar") {
                            actions.onOpenEpisode(episode.ref, true)
                        }
                        Button("Skip episode", systemImage: "forward.end") {
                            skipEpisode(actions: actions, wasWatched: true)
                        }
                        Button("See full history", systemImage: "clock.arrow.trianglehead.counterclockwise.rotate.90") {
                            actions.onOpenHistory(episode.seasonNumber)
                        }
                    case .skipped:
                        Button("Mark \(episode.code) watched", systemImage: "eye") {
                            markFromSkipped(actions: actions)
                        }
                        Button("Unskip episode", systemImage: "arrow.uturn.backward") {
                            unskipEpisode(actions: actions)
                        }
                    case .unaired:
                        EmptyView()
                    }
                }
        } else {
            content
        }
    }

    private func markWatched(actions: EpisodeMenuActions) {
        let what = MarkingCopy.episodeLabel(episode.ref, title: episode.title)
        let earlier = actions.page.me?.neverAskBefore != true
            ? actions.page.seasons[episode.seasonNumber]?.openEpisodes(before: episode.episodeNumber) ?? []
            : []
        Task {
            do {
                _ = try await actions.page.apply(.markEpisodes([.init(ref: episode.ref, when: .now)]))
                let message = MarkingCopy.markedMessage(what: what, when: "Just now")
                if !earlier.isEmpty {
                    let count = earlier.count
                    actions.toast.show(
                        message,
                        undoLabel: "Undo",
                        undo: { _ = try? await actions.page.apply(.unmarkEpisodes([episode.ref])) },
                        extraLabel: MarkingCopy.beforeTooLabel(count: count),
                        extra: {
                            let items = earlier.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: .now) }
                            do {
                                _ = try await actions.page.apply(.markEpisodes(items))
                                actions.toast.show(
                                    MarkingCopy.markedMessage(what: MarkingCopy.beforeWhat(count: count), when: "Just now"),
                                    undoLabel: "Undo"
                                ) {
                                    _ = try? await actions.page.apply(.unmarkEpisodes(earlier))
                                }
                            } catch {
                                actions.toast.show(MarkingCopy.errorMessage)
                            }
                        }
                    )
                } else {
                    actions.toast.show(message, undoLabel: "Undo") {
                        _ = try? await actions.page.apply(.unmarkEpisodes([episode.ref]))
                    }
                }
            } catch {
                actions.toast.show(MarkingCopy.errorMessage)
            }
        }
    }

    private func unmarkWatched(actions: EpisodeMenuActions) {
        let priorWhen = episode.previousWhen
        let what = MarkingCopy.episodeLabel(episode.ref, title: episode.title)
        Task {
            do {
                _ = try await actions.page.apply(.unmarkEpisodes([episode.ref]))
                actions.toast.show(MarkingCopy.unmarkedMessage(what), undoLabel: "Undo") {
                    _ = try? await actions.page.apply(.markEpisodes([.init(ref: episode.ref, when: priorWhen)]))
                }
            } catch {
                actions.toast.show(MarkingCopy.errorMessage)
            }
        }
    }

    private func markFromSkipped(actions: EpisodeMenuActions) {
        let what = MarkingCopy.episodeLabel(episode.ref, title: episode.title)
        let code = episode.code
        Task {
            do {
                _ = try await actions.page.apply(.prefs(.init(unskip: [code])))
                _ = try await actions.page.apply(.markEpisodes([.init(ref: episode.ref, when: .now)]))
                actions.toast.show(MarkingCopy.markedMessage(what: what, when: "Just now"), undoLabel: "Undo") {
                    _ = try? await actions.page.apply(.unmarkEpisodes([episode.ref]))
                    _ = try? await actions.page.apply(.prefs(.init(skip: [code])))
                }
            } catch {
                actions.toast.show(MarkingCopy.errorMessage)
            }
        }
    }

    private func skipEpisode(actions: EpisodeMenuActions, wasWatched: Bool) {
        let priorWhen = episode.previousWhen
        let what = MarkingCopy.episodeLabel(episode.ref, title: episode.title)
        let code = episode.code
        Task {
            do {
                if wasWatched {
                    _ = try await actions.page.apply(.unmarkEpisodes([episode.ref]))
                }
                _ = try await actions.page.apply(.prefs(.init(skip: [code])))
                actions.toast.show(MarkingCopy.skippedMessage(what), undoLabel: "Undo") {
                    _ = try? await actions.page.apply(.prefs(.init(unskip: [code])))
                    if wasWatched {
                        _ = try? await actions.page.apply(.markEpisodes([.init(ref: episode.ref, when: priorWhen)]))
                    }
                }
            } catch {
                actions.toast.show(MarkingCopy.errorMessage)
            }
        }
    }

    private func unskipEpisode(actions: EpisodeMenuActions) {
        let what = MarkingCopy.episodeLabel(episode.ref, title: episode.title)
        let code = episode.code
        Task {
            do {
                _ = try await actions.page.apply(.prefs(.init(unskip: [code])))
                actions.toast.show(MarkingCopy.unskippedMessage(what), undoLabel: "Undo") {
                    _ = try? await actions.page.apply(.prefs(.init(skip: [code])))
                }
            } catch {
                actions.toast.show(MarkingCopy.errorMessage)
            }
        }
    }
}

extension View {
    /// Attaches the role-based long-press context menu for an episode tile.
    func episodeContextMenu(_ episode: EpisodeTile) -> some View {
        modifier(EpisodeTileContextMenu(episode: episode))
    }
}
