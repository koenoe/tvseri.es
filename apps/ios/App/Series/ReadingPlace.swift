import Core
import SwiftUI

/// Where the viewer is reading on a series page, kept through a turn. The
/// page keeps its scroll offset when the window changes width, but the hero
/// and the wall above the episodes change height with the pose, so the rows
/// moved by up to 500 pt and could leave the screen (owner, 11 Dec). The
/// season's own top is no anchor: the wall reflows inside it.
///
/// Between turns, every scroll notes the topmost episode row on screen and
/// how far under the page's top it sits. A turn holds that row at the same
/// place for a moment: the hero settles over more than one layout pass (its
/// first screen follows the new height), so each pass that moves the row
/// puts it back. Kept whole on a shorter screen. A turn starts with the first
/// row laid out in the new pose, or with the page's new width: held tall to
/// open wide the wall was laid out in its new pose at the old width first,
/// and a tile only that pose has became the row read (24 Dec).
///
/// Offsets, not `scrollTo(id:anchor:)`: the rows sit deep in the wall's
/// `RowGrid` in a plain stack, no scroll target layout, and an anchor is a
/// fraction of the row and the screen, not the points the eye was at.
///
/// A class held in `@State`, never observed: the rows write their frames per
/// layout and nothing in the page draws from them.
@MainActor
final class ReadingPlace {
    /// The page content's coordinate space, which rows are measured in.
    nonisolated static let space = "series-reading"
    /// How long a turn holds the row read before scrolls note a new one.
    private static let hold: Duration = .milliseconds(600)

    nonisolated struct Mark: Equatable, Sendable {
        /// In the page content's space.
        var frame: CGRect
        /// The content's width when this frame was laid out.
        var width: CGFloat
        /// The pose it was laid out in.
        var pose: Pose
    }

    nonisolated struct Viewport: Equatable, Sendable {
        /// The visible part of the content, in its own space.
        var visible: CGRect
        var contentWidth: CGFloat
        var contentHeight: CGFloat
        var insets: EdgeInsets
    }

    private struct Anchor {
        var id: Episode.Ref
        /// The row's top under the visible top, in points.
        var dy: CGFloat
    }

    /// Moves the page to a content offset: the page's `ScrollPosition`.
    var scrollTo: ((CGFloat) -> Void)?

    private var rows: [Episode.Ref: Mark] = [:]
    /// The pose the last row was laid out in.
    private var pose: Pose?
    private var viewport: Viewport?
    private var anchor: Anchor?
    /// The row a turn holds in place, until `hold` after the last turn.
    private var held: Anchor?
    private var release: Task<Void, Never>?

    func measured(_ id: Episode.Ref, _ mark: Mark) {
        if let pose, pose != mark.pose { turned() }
        pose = mark.pose
        rows[id] = mark
        if held != nil {
            if held?.id == id { restore() }
        } else if let viewport, abs(mark.width - viewport.contentWidth) < 0.5 {
            // Content above changed without a turn (a picture, a stack
            // opened): the row on screen is still the one read.
            note()
        }
    }

    func forget(_ id: Episode.Ref) {
        rows[id] = nil
    }

    func scrolled(from old: Viewport, to new: Viewport) {
        viewport = new
        if abs(new.contentWidth - old.contentWidth) >= 0.5 { turned() }
        if held != nil {
            restore()
        } else {
            note()
        }
    }

    /// Holds the row read, until `hold` after the last sign of the turn.
    private func turned() {
        guard let read = held ?? anchor else { return }
        held = read
        release?.cancel()
        release = Task { [weak self] in
            try? await Task.sleep(for: Self.hold)
            guard !Task.isCancelled else { return }
            self?.held = nil
            self?.note()
        }
    }

    /// The viewer scrolls: what they read from now on is theirs.
    func viewerScrolls() {
        release?.cancel()
        held = nil
    }

    /// The topmost row whose top is on screen (the leading one of a row of
    /// tiles), or else the one the top edge cuts.
    private func note() {
        guard let viewport else { return }
        let top = viewport.visible.minY
        let bottom = viewport.visible.maxY
        let onScreen = rows.filter { abs($0.value.width - viewport.contentWidth) < 0.5 && $0.value.frame.maxY > top && $0.value.frame.minY < bottom }
        let whole = onScreen.filter { $0.value.frame.minY >= top }
        let pick = whole.min { Self.reads($0.value.frame, before: $1.value.frame) }
            ?? onScreen.max { Self.reads($0.value.frame, before: $1.value.frame) }
        anchor = pick.map { Anchor(id: $0.key, dy: $0.value.frame.minY - top) }
    }

    private static func reads(_ a: CGRect, before b: CGRect) -> Bool {
        abs(a.minY - b.minY) < 0.5 ? a.minX < b.minX : a.minY < b.minY
    }

    /// Puts the held row back once it's laid out at the page's width.
    private func restore() {
        guard let held, let viewport, let row = rows[held.id],
              abs(row.width - viewport.contentWidth) < 0.5 else { return }
        let height = viewport.visible.height
        // Kept whole when the screen got shorter than where it sat.
        let room = height - viewport.insets.bottom - row.frame.height
        let dy = min(held.dy, max(0, room))
        let lowest = max(-viewport.insets.top, viewport.contentHeight + viewport.insets.bottom - height)
        let y = min(max(row.frame.minY - dy, -viewport.insets.top), lowest)
        if abs(y - viewport.visible.minY) >= 0.5 { scrollTo?(y) }
    }
}

extension EnvironmentValues {
    /// The series page's reading place; nil outside a series page.
    @Entry var readingPlace: ReadingPlace?
}

extension View {
    /// An episode row the series page keeps in place through a turn.
    func readingRow(_ id: Episode.Ref) -> some View {
        modifier(ReadingRow(id: id))
    }
}

private struct ReadingRow: ViewModifier {
    let id: Episode.Ref
    @Environment(\.readingPlace) private var place
    @Environment(\.pose) private var pose
    /// Sent again when the row comes back (a page popped off it, a tab
    /// shown again) without having moved.
    @State private var mark: ReadingPlace.Mark?

    func body(content: Content) -> some View {
        if let place {
            content
                .onGeometryChange(for: ReadingPlace.Mark.self) { [pose] proxy in
                    let space = NamedCoordinateSpace.named(ReadingPlace.space)
                    return ReadingPlace.Mark(frame: proxy.frame(in: space), width: proxy.bounds(of: space)?.width ?? 0, pose: pose)
                } action: {
                    mark = $0
                    place.measured(id, $0)
                }
                .onAppear { if let mark { place.measured(id, mark) } }
                .onDisappear { place.forget(id) }
                .recordsSnapshotFrame("reading-\(id.code)")
        } else {
            content
        }
    }
}
