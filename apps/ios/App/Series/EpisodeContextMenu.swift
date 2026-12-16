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
///
/// The episode's code is a key's second line, never its title.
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
                        markKey(actions: actions)
                        Button {
                            actions.onOpenUpTo(episode.ref)
                        } label: {
                            coded("Mark up to here", systemImage: "text.line.first.and.arrowtriangle.forward")
                        }
                        Button("Add a date…", systemImage: "calendar") {
                            actions.onOpenEpisode(episode.ref, true)
                        }
                        Button("Skip episode", systemImage: "forward.end") {
                            toggleSkip(actions: actions)
                        }
                    case .watched, .undated:
                        Button(role: .destructive) {
                            toggle(actions: actions)
                        } label: {
                            coded("Unmark", systemImage: "eye.slash")
                        }
                        Button("Change date…", systemImage: "calendar") {
                            actions.onOpenEpisode(episode.ref, true)
                        }
                        Button("Skip episode", systemImage: "forward.end") {
                            toggleSkip(actions: actions)
                        }
                        Button("See full history", systemImage: "clock.arrow.circlepath") {
                            actions.onOpenHistory(episode.seasonNumber)
                        }
                    case .skipped:
                        markKey(actions: actions)
                        Button("Unskip episode", systemImage: "arrow.uturn.backward") {
                            toggleSkip(actions: actions)
                        }
                    case .unaired:
                        EmptyView()
                    }
                }
        } else {
            content
        }
    }

    /// A key whose title stays short (owner, 12 Dec): the episode's code is
    /// its second line, iOS menus' place for detail.
    @ViewBuilder
    private func coded(_ title: String, systemImage: String) -> some View {
        Label(title, systemImage: systemImage)
        Text(verbatim: episode.code)
    }

    private func markKey(actions: EpisodeMenuActions) -> some View {
        Button {
            toggle(actions: actions)
        } label: {
            coded("Mark watched", systemImage: "eye")
        }
    }

    /// Mark, Unmark and Mark from skipped: the one episode toggle every surface shares.
    private func toggle(actions: EpisodeMenuActions) {
        let page = actions.page
        let plan = MarkPlan.toggle(
            episode.state(),
            openBefore: page.seasons[episode.seasonNumber]?.openEpisodes(before: episode.episodeNumber) ?? [],
            neverAskBefore: page.me?.neverAskBefore == true
        )
        Task { await page.press(plan, toast: actions.toast) }
    }

    private func toggleSkip(actions: EpisodeMenuActions) {
        let plan = MarkPlan.toggleSkip(episode.state())
        Task { await actions.page.press(plan, toast: actions.toast) }
    }
}

extension View {
    /// Attaches the role-based long-press context menu for an episode tile.
    func episodeContextMenu(_ episode: EpisodeTile) -> some View {
        modifier(EpisodeTileContextMenu(episode: episode))
            .modifier(EpisodePressWarm(ref: episode.ref))
    }
}

/// The episode's kept copy read in on the tile's press, so its sheet's first
/// frame finds it in memory (`EpisodeSheet.resolvedEpisode`).
private struct EpisodePressWarm: ViewModifier {
    let ref: Episode.Ref

    @Environment(AppModel.self) private var model
    @Environment(\.episodeMenuActions) private var actions

    func body(content: Content) -> some View {
        content.warmsOnPress(warm)
    }

    private func warm() {
        guard let series = actions?.page.id else { return }
        let screen = Screen.episode(ref, of: series, signedIn: model.phase == .signedIn)
        let model = model
        Task { _ = await model.restore(screen) }
    }
}
