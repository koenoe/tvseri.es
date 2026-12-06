import Core
import SwiftUI

/// The episode modal, as the web's: a sheet zoomed out of its tile at the
/// large detent with a grabber, ‹ › stepping through the episodes and Close.
/// The still fills the sheet under the web's dim; the series' logo heads the
/// facts, then the credits roll as text. Signed out there's no record row.
struct EpisodeSheet: View {
    let series: Series
    let start: Episode.Ref

    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var ref: Episode.Ref?
    @State private var episode: Episode?
    @State private var failed = false
    @State private var pose = Pose.closed

    var body: some View {
        let ink = Color(ink: series.art.backdropColor)
        NavigationStack {
            content
                .navigationTitle(episode?.code ?? "")
                .toolbarTitleDisplayMode(.inline)
                .toolbar { toolbar }
                .background(Color.clear)
        }
        .environment(\.pose, pose)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { pose = Pose(width: $0) }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .presentationBackground {
            EpisodeBackdrop(still: episode?.still ?? "", ground: ink.mix(with: pose == .wide ? .white : .black, by: pose == .wide ? 0.05 : 0.3))
        }
        .task(id: ref ?? start) { await load(ref ?? start) }
    }

    @ViewBuilder private var content: some View {
        if let episode {
            EpisodeDetails(series: series, episode: episode)
                .id(episode.ref)
        } else if failed {
            RetryLine(message: .episodeUnavailable) {
                Task { await load(ref ?? start) }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            ProgressView()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    @ToolbarContentBuilder private var toolbar: some ToolbarContent {
        ToolbarItemGroup(placement: .topBarLeading) {
            Button(.previousEpisode, systemImage: "chevron.left") { step(to: episode?.previous) }
                .disabled(episode?.previous == nil)
            Button(.nextEpisode, systemImage: "chevron.right") { step(to: episode?.next) }
                .disabled(episode?.next == nil)
        }
        ToolbarItem(placement: .topBarTrailing) {
            Button(role: .close) { dismiss() }
        }
    }

    private func step(to target: Episode.Ref?) {
        guard let target else { return }
        ref = target
    }

    private func load(_ target: Episode.Ref) async {
        failed = false
        let screen = Screen<Episode>.episode(target, of: series.id)
        if episode?.ref != target {
            episode = model.stored(screen)
        }
        do {
            let fresh = try await model.load(screen)
            guard (ref ?? start) == target else { return }
            episode = fresh
        } catch {
            if episode?.ref != target { failed = true }
        }
    }
}

/// The sheet's ground: the series' ink, the still filling the top, and the
/// web's two dims so the words read over it.
private struct EpisodeBackdrop: View {
    let still: String
    let ground: Color

    var body: some View {
        ZStack(alignment: .top) {
            ground
            Picture(still, .backdrop)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .mask {
                    LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .black, location: 0.35), .init(color: .clear, location: 0.8)], startPoint: .top, endPoint: .bottom)
                }
                .opacity(0.6)
            LinearGradient(colors: [ground.opacity(0.3), ground.opacity(0.9)], startPoint: .top, endPoint: .bottom)
        }
        .ignoresSafeArea()
    }
}
