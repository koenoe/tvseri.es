import Core
import SwiftUI

/// The person page's sections in the web's order (`PersonContent.tsx`), the
/// same in every pose: the head, Known for, Career, Series, Frequent
/// collaborators and Awards. Each section draws its own state: left out when
/// it has nothing to say, its failed card over its ghost when its read failed.
struct PersonPageView: View {
    let page: PersonPage
    let me: PersonMe?
    let loading: Bool
    let open: (PersonSheet) -> Void
    let retry: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var filter = PersonPage.Filter.ID.all
    @State private var unfolded = false

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: pose.sectionGap) {
                    PersonHeader(page: page, me: me, onReadMore: { open(.biography) }) {
                        scroll(proxy, to: .awards)
                    }
                    .padding(.horizontal, Spacing.page)
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("person-header")
                    if page.knownFor.state.draws {
                        PersonKnownFor(part: page.knownFor, retry: retry)
                            .ghostPulse(loading)
                            .recordsSnapshotFrame("person-known-for")
                    }
                    if page.career.state.draws {
                        PersonCareer(career: page.career, me: me, retry: retry) {
                            show(.series, unfold: true, proxy: proxy)
                        } onGuest: {
                            show(.guest, unfold: false, proxy: proxy)
                        }
                        .padding(.horizontal, Spacing.page)
                        .ghostPulse(loading)
                        .recordsSnapshotFrame("person-career")
                    }
                    if page.series.state.draws {
                        PersonSeriesList(
                            personID: page.id,
                            list: page.series,
                            me: me,
                            filter: $filter,
                            unfolded: $unfolded,
                            retry: retry
                        )
                        .padding(.horizontal, Spacing.page)
                        .ghostPulse(loading)
                        .recordsSnapshotFrame("person-series")
                        .id(Anchor.series)
                    }
                    if page.collaborators.state.draws {
                        PersonCollaborators(part: page.collaborators, retry: retry)
                            .ghostPulse(loading)
                            .recordsSnapshotFrame("person-collaborators")
                    }
                    if page.awards.state.draws {
                        PersonAwardsSection(awards: page.awards, retry: retry) { open(.awards) }
                            .padding(.horizontal, Spacing.page)
                            .ghostPulse(loading)
                            .recordsSnapshotFrame("person-awards")
                            .id(Anchor.awards)
                    }
                }
                .padding(.top, Spacing.s16)
                .padding(.bottom, Spacing.s48)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            // Search's keyboard comes up over the page, never into it.
            .ignoresSafeArea(.keyboard)
            .scrollIndicators(.hidden)
        }
    }

    private enum Anchor: Hashable {
        case series, awards
    }

    /// Career's "All 26" and its guest row: Series, on that filter.
    private func show(_ next: PersonPage.Filter.ID, unfold: Bool, proxy: ScrollViewProxy) {
        if page.series.filters.contains(where: { $0.id == next }) {
            filter = next
        }
        if unfold { unfolded = true }
        scroll(proxy, to: .series)
    }

    private func scroll(_ proxy: ScrollViewProxy, to anchor: Anchor) {
        withAnimation(reduceMotion ? nil : .snappy) {
            proxy.scrollTo(anchor, anchor: .top)
        }
    }
}

extension PersonPage.PartState {
    /// Whether the section is drawn: with its answer, or failed over its ghost.
    var draws: Bool { self == .ok || self == .failed }
}

// MARK: - Known for

/// The web's Known for: up to five posters with the part and its extent
/// under each. A series opens its page; a film is drawn desaturated and
/// opens nothing (the app has no film pages).
private struct PersonKnownFor: View {
    let part: PersonPage.KnownFor
    let retry: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        let width = pose == .wide ? pose.posterWidth : 128
        VStack(alignment: .leading, spacing: Spacing.s16) {
            SectionHeader(title: .personKnownFor)
                .padding(.horizontal, Spacing.page)
            if part.state == .failed {
                SectionFailedSlot(title: String(localized: .personKnownFor), height: width * 1.5 + 64, retry: retry)
                    .padding(.horizontal, Spacing.page)
            } else {
                EdgeRow {
                    ForEach(part.items) { item in
                        KnownForTile(item: item, width: width)
                    }
                }
            }
        }
    }
}

private struct KnownForTile: View {
    let item: PersonPage.KnownFor.Item
    let width: CGFloat

    @Environment(\.pose) private var pose

    var body: some View {
        let film = item.kind == .film
        VStack(alignment: .leading, spacing: Spacing.s8) {
            if film {
                Picture(item.poster, .poster, radius: pose.posterRadius, title: item.title)
                    .frame(width: width)
                    // The web's `saturate(.75) brightness(.85)`: a film reads
                    // as not this app's.
                    .saturation(0.75)
                    .colorMultiply(Color(white: 0.85))
            } else {
                PosterTile(id: item.id, poster: item.poster, title: item.title, source: "person-known-for", width: width)
            }
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: item.title)
                    .kitFont(.tileTitle)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                MetaItem(text: item.line1, glyph: film ? .variantGridFilm13 : nil)
                MetaItem(text: item.line2, glyph: nil)
            }
            .accessibilityHidden(true)
        }
        .frame(width: width, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(Text(verbatim: item.label))
    }
}

// MARK: - Frequent collaborators

/// Faces 96 × 120, the name and their role under each; a face opens their page.
private struct PersonCollaborators: View {
    let part: PersonPage.Collaborators
    let retry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            SectionHeader(title: .personCollaborators)
                .padding(.horizontal, Spacing.page)
            if part.state == .failed {
                SectionFailedSlot(title: String(localized: .personCollaborators), height: 172, retry: retry)
                    .padding(.horizontal, Spacing.page)
            } else {
                EdgeRow {
                    ForEach(part.people) { person in
                        NavigationLink(value: PersonRoute(id: person.id, name: person.name)) {
                            CollaboratorTile(person: person)
                        }
                        .buttonStyle(TileButton())
                        .accessibilityLabel(Text(verbatim: person.label))
                    }
                }
            }
        }
    }
}

private struct CollaboratorTile: View {
    let person: PersonPage.Collaborator

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s6) {
            PersonPortrait(image: person.image, size: CGSize(width: 96, height: 120), radius: 10, glyph: .user20)
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: person.name)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Text(verbatim: person.role)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            }
        }
        .frame(width: 96, alignment: .leading)
    }
}
