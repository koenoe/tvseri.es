import Core
import SwiftUI

/// All cast & crew (the web's `CastSheet` and `CastSheetList`; Overlays ·
/// Panels): plain system glass, the inline title (with the web's desktop
/// subtitle "Tulsa King · 394 people" open wide), Close only. Closed and held
/// tall a sheet at [.medium, .large] with the grabber; open wide the page's
/// inspector. Under a hairline: the sticky section overlines, then the rows,
/// 20 cast and 6 a crew section before "Show all N". People are rows, not
/// buttons, until the person page exists.
struct CreditsSheet: View {
    let series: Series
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @State private var credits: Credits?
    @State private var failed = false

    var body: some View {
        NavigationStack {
            content
                .navigationTitle(Text(.allCastAndCrew))
                .navigationSubtitle(subtitle)
                .toolbarTitleDisplayMode(.inline)
                .sheetChrome()
                .toolbar {
                    SheetClose(action: onClose)
                }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .task { await load() }
    }

    /// Open wide only, as the web's desktop panel.
    private var subtitle: String {
        guard pose == .wide, let count = credits?.count, !count.isEmpty else { return "" }
        return "\(series.title) · \(count)"
    }

    @ViewBuilder private var content: some View {
        ScrollView {
            Group {
                if let credits {
                    LazyVStack(alignment: .leading, spacing: 0, pinnedViews: [.sectionHeaders]) {
                        PeopleSection(title: String(localized: .castHeading), people: credits.cast, cap: 20)
                        ForEach(Array(credits.crew.enumerated()), id: \.offset) { _, section in
                            PeopleSection(title: section.title, people: section.people, cap: 6)
                        }
                    }
                } else if failed {
                    RetryLine(message: .castUnavailable) {
                        Task { await load() }
                    }
                    .padding(.top, Spacing.s16)
                } else {
                    CreditsGhost(count: 10)
                }
            }
            .padding(.leading, pose == .wide ? Spacing.s24 + Spacing.s4 : Spacing.s20)
            .padding(.trailing, pose == .wide ? Spacing.s24 : Spacing.s20)
            .padding(.bottom, Spacing.s24)
        }
        .scrollIndicators(.hidden)
        // The board's hairline under the bar.
        .overlay(alignment: .top) {
            Rectangle().fill(.white.opacity(0.08)).frame(height: 0.5)
        }
    }

    private func load() async {
        failed = false
        credits = credits ?? model.stored(.credits(of: series.id))
        do {
            credits = try await model.load(.credits(of: series.id))
        } catch {
            failed = credits == nil
        }
    }
}

/// A section: its sticky overline, its first `cap` people, then the web's
/// "Show all N" bar (48 tall, r12, white/5) that opens the rest in place.
private struct PeopleSection: View {
    let title: String
    let people: [Person]
    let cap: Int

    @Environment(\.pose) private var pose
    @State private var open = false

    /// The list's side insets (`CreditsSheet`), so the sticky header's
    /// material reaches the panel's edges.
    private var inset: (leading: CGFloat, trailing: CGFloat) {
        pose == .wide ? (Spacing.s24 + Spacing.s4, Spacing.s24) : (Spacing.s20, Spacing.s20)
    }

    var body: some View {
        if !people.isEmpty {
            Section {
                ForEach(Array(shown.enumerated()), id: \.offset) { _, person in
                    PersonRow(person: person)
                }
                if people.count > cap {
                    ShowAllBar(count: people.count, open: open) {
                        withAnimation(.snappy) { open.toggle() }
                    }
                    .padding(.top, Spacing.s8)
                }
            } header: {
                // The overline in `overline` white/80, 16 above and 4 below,
                // on the panel's glass so rows slide under it.
                // The bar's material runs the panel's full width behind it.
                Text(title)
                    .kitFont(.overline)
                    .textCase(.uppercase)
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.top, Spacing.s16)
                    .padding(.bottom, Spacing.s4)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.leading, inset.leading)
                    .padding(.trailing, inset.trailing)
                    .background(.bar)
                    .padding(.leading, -inset.leading)
                    .padding(.trailing, -inset.trailing)
                    .accessibilityAddTraits(.isHeader)
            }
        }
    }

    private var shown: ArraySlice<Person> {
        open ? people[...] : people.prefix(cap)
    }
}

/// A person: the face (44 pt closed and held tall, 56 open wide, cropped to
/// the top), the name in `tileTitle` and the role under it (`caption`
/// closed, `meta` open wide) at white/60, both one line; 8 above and below,
/// 12 between (16 open wide).
private struct PersonRow: View {
    let person: Person

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        HStack(spacing: wide ? Spacing.s16 : Spacing.s12) {
            Picture(person.image, .face)
                .frame(width: wide ? 56 : 44, height: wide ? 56 : 44)
            VStack(alignment: .leading, spacing: 0) {
                Text(person.name)
                    .kitFont(.tileTitle)
                    .foregroundStyle(.white)
                if !person.role.isEmpty {
                    Text(person.role)
                        .kitFont(wide ? .meta : .caption)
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

/// The web's `SHOW_ALL`: a full-width bar, 48 tall, r12, white/5, its label
/// in `bodySm` 500 white with the chevron 8 after it; pressed white/8.
private struct ShowAllBar: View {
    let count: Int
    let open: Bool
    let action: () -> Void


    var body: some View {
        Button(action: action) {
            HStack(spacing: Spacing.s8) {
                Text(open ? String(localized: .showFewer) : String(localized: .showAllPeople(count)))
                    .kitFont(.bodySm, weight: .medium)
                GlyphIcon(glyph: .chevronDown15)
                    .rotationEffect(.degrees(open ? 180 : 0))
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 48)
            .padding(.horizontal, Spacing.s16)
        }
        .buttonStyle(ShowAllBarStyle())
    }
}

private struct ShowAllBarStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(.white.opacity(configuration.isPressed ? 0.08 : 0.05), in: .rect(cornerRadius: 12))
            .contentShape(.rect(cornerRadius: 12))
    }
}

/// The rows while they load (the web's `RowsSkeleton`): the Cast overline,
/// then up to a screen of face and two-line ghosts, one pulse.
private struct CreditsGhost: View {
    let count: Int

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        VStack(alignment: .leading, spacing: 0) {
            Text(.castHeading)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(.white.opacity(0.8))
                .padding(.top, Spacing.s16)
                .padding(.bottom, Spacing.s4)
            ForEach(0..<count, id: \.self) { _ in
                HStack(spacing: wide ? Spacing.s16 : Spacing.s12) {
                    Ghost(shape: Circle())
                        .frame(width: wide ? 56 : 44, height: wide ? 56 : 44)
                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        Ghost(shape: Capsule()).frame(width: 160, height: 14)
                        Ghost(shape: Capsule()).frame(width: 112, height: 12)
                    }
                }
                .padding(.vertical, Spacing.s8)
                .frame(minHeight: wide ? 68 : 60, alignment: .leading)
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}

/// The whole description, from Read more (the web's `TextSheet`; Overlays ·
/// Panels): titled Synopsis (with the series' name under it open wide),
/// Close only, its paragraphs in `body` white/80, 16 apart. Closed and held
/// tall a sheet as tall as its text (the web's phoneHeight "fit"), up to
/// .large; open wide the page's inspector.
struct SynopsisSheet: View {
    let series: Series
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    @State private var contentHeight: CGFloat = 0

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    ForEach(Array(paragraphs.enumerated()), id: \.offset) { _, paragraph in
                        Text(paragraph)
                            .kitFont(.body)
                            .foregroundStyle(.white.opacity(0.8))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, pose == .wide ? Spacing.s24 : Spacing.s16)
                .padding(.leading, pose == .wide ? Spacing.s24 + Spacing.s4 : Spacing.s20)
                .padding(.trailing, pose == .wide ? Spacing.s24 : Spacing.s20)
                .padding(.bottom, Spacing.s24 + Spacing.s4)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { contentHeight = $0 }
            }
            .scrollBounceBehavior(.basedOnSize)
            .overlay(alignment: .top) {
                Rectangle().fill(.white.opacity(0.08)).frame(height: 0.5)
            }
            .navigationTitle(Text(.synopsis))
            .navigationSubtitle(pose == .wide ? series.title : "")
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        // As tall as the text plus the bar and grabber; the system stops it
        // at the large detent.
        .presentationDetents(contentHeight > 0 ? [.height(contentHeight + Self.barHeight)] : [.medium])
        .presentationDragIndicator(.visible)
    }

    /// The grabber and the inline bar above the text (the board's k-navbar
    /// at 56 under the grabber's 10).
    private static let barHeight: CGFloat = 66

    /// TMDB's prose as paragraphs (the web's `paragraphs`): blank lines and
    /// single breaks both start one.
    private var paragraphs: [String] {
        series.description
            .split(whereSeparator: \.isNewline)
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
    }
}
