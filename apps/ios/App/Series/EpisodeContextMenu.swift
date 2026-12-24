import Core
import SwiftUI

/// What an episode tile's menu does, set by `SeriesScreen`: past the views
/// between, which have no menu.
struct EpisodeMenuActions {
    let presses: SeriesPresses
    let locked: Bool
    let onOpenSheet: (SeriesSheet) -> Void
}

extension EnvironmentValues {
    @Entry var episodeMenuActions: EpisodeMenuActions? = nil
}

/// Role-based long-press `.contextMenu` on aired episode tiles (`FocusTile`,
/// `EpisodeTileView`, `CompactRow`):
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
                            actions.onOpenSheet(.upTo(episode.ref))
                        } label: {
                            coded("Mark up to here", systemImage: "text.line.first.and.arrowtriangle.forward")
                        }
                        Button("Add a date…", systemImage: "calendar") {
                            actions.onOpenSheet(.episode(episode.ref, picksDate: true))
                        }
                        Button("Skip episode", systemImage: "forward.end") {
                            actions.presses.toggleSkip(episode)
                        }
                    case .watched, .undated:
                        Button(role: .destructive) {
                            actions.presses.toggle(episode)
                        } label: {
                            coded("Unmark", systemImage: "eye.slash")
                        }
                        Button("Change date…", systemImage: "calendar") {
                            actions.onOpenSheet(.episode(episode.ref, picksDate: true))
                        }
                        Button("Skip episode", systemImage: "forward.end") {
                            actions.presses.toggleSkip(episode)
                        }
                        Button("See full history", systemImage: "clock.arrow.circlepath") {
                            actions.onOpenSheet(.history(season: episode.seasonNumber))
                        }
                    case .skipped:
                        markKey(actions: actions)
                        Button("Unskip episode", systemImage: "arrow.uturn.backward") {
                            actions.presses.toggleSkip(episode)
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
            actions.presses.toggle(episode)
        } label: {
            coded("Mark watched", systemImage: "eye")
        }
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
        guard let series = actions?.presses.page.id else { return }
        let screen = Screen.episode(ref, of: series, signedIn: model.phase == .signedIn)
        let model = model
        Task { _ = await model.restore(screen) }
    }
}
