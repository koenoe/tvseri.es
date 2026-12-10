import Core
import SwiftUI

/// All cast & crew (Overlays · Panels): a `.sheet` at `[.medium, .large]` with
/// the grabber closed and held tall; open wide `CreditsPanelBody` renders
/// inside `SeriesWidePanels` right of the fold. Plain system sheet glass,
/// uniform horizontal rails (20 closed, 24 tall, 28/24 open wide) so section
/// overlines, person rows and the "Show all N" bar all share one crisp edge.
struct CreditsSheet: View {
    let series: Series
    let onClose: () -> Void

    @State private var detent: PresentationDetent = .medium

    var body: some View {
        let expanded = detent == .large
        NavigationStack {
            CreditsPanelBody(series: series, inInspector: false)
                .background {
                    Color(ink: series.art.backdropColor)
                        .opacity(expanded ? 1 : 0)
                        .ignoresSafeArea()
                        .animation(.easeInOut(duration: 0.24), value: expanded)
                }
                .containerBackground(.clear, for: .navigation)
                .navigationTitle(Text(.allCastAndCrew))
                .toolbarTitleDisplayMode(.inline)
                .sheetChrome()
                .toolbar {
                    SheetClose(action: onClose)
                }
        }
        .presentationDetents([.medium, .large], selection: $detent)
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
    }
}

/// The scrollable cast and crew list shared by `CreditsSheet` (closed/tall)
/// and `SeriesWidePanels` (open wide).
struct CreditsPanelBody: View {
    let series: Series
    let inInspector: Bool
    var onCount: ((String) -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.closedCardDrag) private var closedCardDrag
    @State private var credits: Credits?
    @State private var failed = false
    @State private var scrolled = false

    var body: some View {
        let activeCredits = credits ?? model.stored(.credits(of: series.id))
        let ghostCount = estimatedGhostCount

        ScrollView {
            Group {
                if let activeCredits {
                    LazyVStack(alignment: .leading, spacing: 0, pinnedViews: [.sectionHeaders]) {
                        PeopleSection(
                            title: String(localized: .castHeading),
                            people: activeCredits.cast,
                            cap: 20,
                            isFirst: true,
                            scrolled: scrolled,
                            wideFaces: inInspector,
                            leadingInset: leadingInset,
                            trailingInset: trailingInset
                        )
                        ForEach(Array(activeCredits.crew.enumerated()), id: \.offset) { _, section in
                            PeopleSection(
                                title: section.title,
                                people: section.people,
                                cap: 6,
                                isFirst: false,
                                scrolled: scrolled,
                                wideFaces: inInspector,
                                leadingInset: leadingInset,
                                trailingInset: trailingInset
                            )
                        }
                    }
                } else if failed {
                    ZStack {
                        CreditsGhost(count: ghostCount, wideFaces: inInspector, look: .failed)
                            .padding(.leading, leadingInset)
                            .padding(.trailing, trailingInset)
                        RetryLine(message: .castUnavailable, look: .row) {
                            Task { await load() }
                        }
                        .padding(.horizontal, Spacing.s16)
                    }
                } else {
                    CreditsGhost(count: ghostCount, wideFaces: inInspector)
                        .padding(.leading, leadingInset)
                        .padding(.trailing, trailingInset)
                }
            }
            .padding(.bottom, Spacing.s32)
        }
        .onScrollGeometryChange(for: Bool.self) { geometry in
            geometry.contentOffset.y + geometry.contentInsets.top > 4
        } action: { _, isScrolled in
            scrolled = isScrolled
            if isScrolled {
                closedCardDrag?.onExpand?()
            }
        }
        .scrollIndicators(.hidden)
        .task { await load() }
    }

    private var leadingInset: CGFloat {
        if inInspector { return Spacing.s24 + Spacing.s4 }
        return pose == .tall ? Spacing.s24 : Spacing.s20
    }

    private var trailingInset: CGFloat {
        if inInspector { return Spacing.s24 }
        return pose == .tall ? Spacing.s24 : Spacing.s20
    }

    private var estimatedGhostCount: Int {
        guard let cast = series.cast else { return 10 }
        let extra = cast.more.flatMap { Int($0.filter(\.isNumber)) } ?? 0
        let total = cast.faces.count + extra
        return total > 0 ? min(total, 10) : 10
    }

    private func load() async {
        failed = false
        credits = credits ?? model.stored(.credits(of: series.id))
        if let count = credits?.count, !count.isEmpty {
            onCount?(count)
        }
        do throws(LoadError) {
            let loaded = try await model.load(.credits(of: series.id))
            credits = loaded
            if !loaded.count.isEmpty {
                onCount?(loaded.count)
            }
        } catch {
            failed = credits == nil && !error.isCancellation
        }
    }
}

/// One credits section: uppercase department header that sits flush on the
/// sheet's glass at rest (no opaque bar slab) and lifts into a frosted Liquid
/// Glass capsule as soon as it pins at the top while scrolling.
private struct PeopleSection: View {
    let title: String
    let people: [Person]
    let cap: Int
    let isFirst: Bool
    let scrolled: Bool
    let wideFaces: Bool
    let leadingInset: CGFloat
    let trailingInset: CGFloat

    @State private var open = false
    @State private var isPinned = false

    var body: some View {
        if !people.isEmpty {
            let showGlass = isPinned && (!isFirst || scrolled)
            Section {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(shown.enumerated()), id: \.offset) { _, person in
                        PersonRow(person: person, wide: wideFaces)
                    }

                    if people.count > cap {
                        ShowAllBar(count: people.count, open: open) {
                            withAnimation(.snappy) { open.toggle() }
                        }
                        .padding(.top, Spacing.s12)
                    }
                }
                .padding(.leading, leadingInset)
                .padding(.trailing, trailingInset)
                .padding(.bottom, Spacing.s12)
            } header: {
                HStack(spacing: 0) {
                    Text(title)
                        .kitFont(.overline)
                        .textCase(.uppercase)
                        .foregroundStyle(showGlass ? .white.opacity(0.9) : .white.opacity(0.8))
                        .padding(.horizontal, Spacing.s12)
                        .padding(.vertical, Spacing.s4)
                        .background {
                            Color.clear
                                .glassEffect(.regular, in: .capsule)
                                .opacity(showGlass ? 1 : 0)
                        }
                    Spacer(minLength: 0)
                }
                .padding(.top, isFirst ? Spacing.s12 : Spacing.s16)
                .padding(.bottom, Spacing.s6)
                .padding(.leading, max(0, leadingInset - Spacing.s12))
                .padding(.trailing, trailingInset)
                .animation(.easeOut(duration: 0.16), value: showGlass)
                .onGeometryChange(for: Bool.self) { proxy in
                    proxy.frame(in: .scrollView(axis: .vertical)).minY <= 2
                } action: { pinned in
                    isPinned = pinned
                }
                .accessibilityAddTraits(.isHeader)
            }
        }
    }

    private var shown: ArraySlice<Person> {
        open ? people[...] : people.prefix(cap)
    }
}

/// A person row: 44 pt face closed/tall, 56 pt open wide, subtle 1 pt white/10
/// rim, the web's `SHEET_FACE` type: a white 14/20 name (15/22 open wide) and
/// a white/60 12/16 role (13/18 open wide).
private struct PersonRow: View {
    let person: Person
    let wide: Bool

    /// The series page's: the sheet closes and the person is pushed on the
    /// page's stack (PERSON-10DEC, decision 6).
    @Environment(\.openPerson) private var openPerson

    var body: some View {
        if let openPerson {
            Button {
                openPerson(PersonRoute(id: person.id, name: person.name))
            } label: {
                row.contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("cast-person-\(person.id)")
        } else {
            row
        }
    }

    private var row: some View {
        let faceSize: CGFloat = wide ? 56 : 44
        return HStack(spacing: wide ? Spacing.s16 : Spacing.s12) {
            Picture(person.image, .face)
                .frame(width: faceSize, height: faceSize)
                .overlay(Circle().strokeBorder(.white.opacity(0.1), lineWidth: 1))
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(person.name)
                    .kitFont(.tileTitle, size: wide ? 15 : nil, lineHeight: wide ? 22 : nil)
                    .foregroundStyle(.white)
                if !person.role.isEmpty {
                    Text(person.role)
                        .kitFont(wide ? .meta : .caption, lineHeight: wide ? 18 : 16)
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
            .lineLimit(1)
            Spacer(minLength: 0)
        }
        .padding(.vertical, Spacing.s8)
        .frame(minHeight: wide ? 68 : 60)
        .accessibilityElement(children: .combine)
    }
}

/// Inset "Show all N" disclosure bar aligned with the rows above it (never
/// flush to the sheet edge): 44 pt tall, r12, white/8 with a subtle white/14
/// hairline, `bodySm` 500 white and fitted `chevronDown15` icon.
private struct ShowAllBar: View {
    let count: Int
    let open: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: Spacing.s8) {
                Text(open ? String(localized: .showFewer) : String(localized: .showAllCount(count)))
                    .kitFont(.bodySm, weight: .medium)
                GlyphIcon(glyph: .chevronDown15, textStyle: .subheadline)
                    .rotationEffect(.degrees(open ? 180 : 0))
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white)
            .padding(.horizontal, Spacing.s16)
            .frame(maxWidth: .infinity, minHeight: 44)
        }
        .buttonStyle(ShowAllBarStyle())
    }
}

private struct ShowAllBarStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        configuration.label
            .background(.white.opacity(configuration.isPressed ? 0.14 : 0.08), in: shape)
            .overlay { shape.strokeBorder(.white.opacity(0.14), lineWidth: 1) }
            .contentShape(shape)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.98 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

/// Loading / failed ghost rows matching the exact header padding and avatar sizes.
private struct CreditsGhost: View {
    let count: Int
    let wideFaces: Bool
    var look: GhostLook = .loading

    var body: some View {
        let faceSize: CGFloat = wideFaces ? 56 : 44
        VStack(alignment: .leading, spacing: 0) {
            // `SHEET_SECTION_TITLE`: `text-overline text-white/80`.
            Text(.castHeading)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(.white.opacity(0.8))
                .padding(.vertical, Spacing.s4)
                .padding(.top, Spacing.s12)
                .padding(.bottom, Spacing.s6)
            ForEach(0..<count, id: \.self) { _ in
                HStack(spacing: wideFaces ? Spacing.s16 : Spacing.s12) {
                    Ghost(shape: Circle(), look: look)
                        .frame(width: faceSize, height: faceSize)
                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        Ghost(shape: Capsule(), look: look).frame(width: 160, height: 14)
                        Ghost(shape: Capsule(), look: look).frame(width: 112, height: 12)
                    }
                }
                .padding(.vertical, Spacing.s8)
                .frame(minHeight: wideFaces ? 68 : 60, alignment: .leading)
            }
        }
        .ghostPulse(look.pulses)
        .accessibilityHidden(true)
    }
}
