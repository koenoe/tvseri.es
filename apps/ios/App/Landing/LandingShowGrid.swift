import Core
import SwiftUI

/// A length's "All series" (the web's `LandingShowGrid`): no heading drawn
/// (the title names it for VoiceOver), the grid of captioned posters, and
/// the next page read when the reader is near its end, until every series
/// is there. A page that fails says so with a retry under the grid.
struct LandingShowGrid: View {
    let section: Landing.Section
    let kind: LandingKind
    let slug: String
    let source: String

    @Environment(AppModel.self) private var model
    @State private var more: [Landing.Show] = []
    @State private var cursor: String??
    @State private var reading = false
    @State private var failed = false

    var body: some View {
        let next = cursor ?? section.nextCursor
        let shows = Self.merged(section.shows, more)
        VStack(alignment: .leading, spacing: Spacing.s24) {
            PosterGrid(items: shows.map { .init(id: $0.id, poster: $0.poster, title: $0.title, fact: $0.runtime) }, source: source)
                .accessibilityElement(children: .contain)
                .accessibilityLabel(Text(verbatim: section.title.wide))
            if let next {
                Group {
                    if failed {
                        // The web's `PaginationNotice`: what failed, then
                        // the way out, announced as it appears.
                        HStack(spacing: Spacing.s12) {
                            Text(.loadMoreFailed)
                                .kitFont(.bodySm)
                                .foregroundStyle(.white.opacity(0.6))
                            Button { Task { await read(next) } } label: {
                                CapsuleLabel(title: .tryAgain, glyph: .chevronDown16)
                            }
                            .buttonStyle(.borderedCapsule())
                        }
                        .accessibilityElement(children: .contain)
                    } else {
                        ProgressView()
                            .tint(.white.opacity(0.6))
                            .frame(maxWidth: .infinity, minHeight: 44)
                            // In sight at the grid's end: read on (the web reads 600 before it).
                            .onScrollVisibilityChange(threshold: 0) { visible in
                                if visible { Task { await read(next) } }
                            }
                    }
                }
                .frame(maxWidth: .infinity)
            }
        }
    }

    private func read(_ next: String) async {
        guard !reading else { return }
        reading = true
        defer { reading = false }
        do {
            let page = try await model.load(.landingMore(kind, slug: slug, cursor: next))
            more.append(contentsOf: page.shows)
            cursor = .some(page.nextCursor)
            failed = false
        } catch {
            guard !error.isCancellation else { return }
            failed = true
            AccessibilityNotification.Announcement(String(localized: .loadMoreFailed)).post()
        }
    }

    /// The pages in order, a series a page repeats left where it was first.
    static func merged(_ first: [Landing.Show], _ more: [Landing.Show]) -> [Landing.Show] {
        var seen = Set<Int>()
        return (first + more).filter { seen.insert($0.id).inserted }
    }
}
