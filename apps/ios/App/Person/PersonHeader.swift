import Artwork
import Core
import SwiftUI

/// The page's head, the web's sidebar at a phone's and the Duo's widths
/// (`Sidebar.tsx` below lg): one column in every pose, the portrait beside
/// the name and facts, the links, the biography across the column, family
/// and awards, the watched line (owner, 11 Dec: open wide as the web at the
/// same width, not two panes at the fold; text may cross the seam). A part
/// with nothing to say is left out (Degus: the name, a fact and IMDb).
struct PersonHeader: View {
    let page: PersonPage
    let me: PersonMe?
    let onReadMore: () -> Void
    let onAwards: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            PersonIdentity(page: page)
            if !page.links.isEmpty {
                // The column's width, measured like the ghost's: the row
                // hugs however many circles the answer has.
                PersonLinksRow(links: page.links)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .recordsSnapshotFrame("person-links")
            }
            PersonReading(page: page, me: me, onReadMore: onReadMore, onAwards: onAwards)
        }
    }
}

/// The portrait beside the name, the life years and the facts.
private struct PersonIdentity: View {
    let page: PersonPage

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let scale = pose.personPortraitScale
        // Open wide the portrait's top meets the name's cap height, not
        // its line box (the display face's ascent above the caps).
        let capHeight = pose == .wide ? Self.displayCapHeight(typeSize: typeSize, legibility: legibility) : nil
        HStack(alignment: .top, spacing: Spacing.s16) {
            PersonPortrait(image: page.image, size: CGSize(width: 112 * scale, height: 150 * scale), radius: 12 * scale)
                .recordsSnapshotFrame("person-portrait")
            VStack(alignment: .leading, spacing: Spacing.s8) {
                VStack(alignment: .leading, spacing: 0) {
                    PersonName(name: page.name, fit: page.nameFit)
                        .recordsSnapshotFrame("person-name")
                    if let lifeYears = page.lifeYears {
                        Text(verbatim: lifeYears)
                            .kitFont(.meta)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                    }
                }
                if !page.facts.isEmpty {
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        ForEach(Array(page.facts.enumerated()), id: \.offset) { _, fact in
                            PersonFactLine(glyph: fact.icon.glyph) {
                                Text(verbatim: fact.text)
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .recordsSnapshotFrame("person-facts")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .alignmentGuide(.top) { dimensions in
                capHeight.map { dimensions[.firstTextBaseline] - $0 } ?? dimensions[.top]
            }
        }
    }

    /// The open-wide name's cap height at the reader's text size.
    private static func displayCapHeight(typeSize: DynamicTypeSize, legibility: LegibilityWeight?) -> CGFloat {
        let display = KitFont.display.spec(wide: true)
        return KitFont.uiFont(
            face: display.face,
            size: display.size,
            weight: display.weight,
            textStyle: display.textStyle,
            typeSize: typeSize,
            legibility: legibility
        ).capHeight
    }
}

/// 112 × 150, 12 round (open wide `Pose.personPortraitScale` times), the face kept in frame; without a photo the
/// person glyph on white/7 (Degus).
struct PersonPortrait: View {
    let image: String
    var size = CGSize(width: 112, height: 150)
    var radius: CGFloat = 12
    var glyph: Glyph = .user24

    var body: some View {
        ZStack {
            Rectangle().fill(.white.opacity(0.07))
            GlyphIcon(glyph: glyph)
                .foregroundStyle(.white.opacity(0.5))
            if !image.isEmpty {
                // TMDB's 2:3 person file, decoded at a poster's size and
                // filling the frame from the top, where the face is.
                Picture(image, .hero, slot: .poster, focus: .top)
            }
        }
        .frame(width: size.width, height: size.height)
        .clipShape(.rect(cornerRadius: radius))
        .overlay {
            RoundedRectangle(cornerRadius: radius).strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
        .accessibilityHidden(true)
    }
}

/// The name in `display`, set smaller when its longest word would not fit
/// the column (the web's `nameFit`: min(display, column / em)).
private struct PersonName: View {
    let name: String
    let fit: Double?

    @Environment(\.kitWide) private var wide
    @State private var width: CGFloat = 0

    var body: some View {
        let display = KitFont.display.spec(wide: wide)
        let size: CGFloat? = if let fit, width > 0 { min(display.size, width / fit) } else { nil }
        // A ghost without the route's name holds two lines (`namelessName`).
        let nameless = name == PersonPage.namelessName
        Text(verbatim: name)
            .kitFont(.display, size: size, lineHeight: size.map { $0 * 1.15 })
            .lineLimit(nameless ? 2 : Int.max, reservesSpace: nameless)
            .foregroundStyle(.white)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
            .accessibilityAddTraits(.isHeader)
    }
}

/// A fact under the name or a family line: its 13 pt glyph on the text's
/// first line, `bodySm` white/80 (the web's `Fact`).
struct PersonFactLine<Words: View>: View {
    let glyph: Glyph?
    @ViewBuilder let words: Words

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
            if let glyph {
                GlyphIcon(glyph: glyph, size: 13, textStyle: .footnote)
                    .foregroundStyle(.white.opacity(0.6))
                    .accessibilityHidden(true)
            }
            words
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// IMDb as a 32 pt pill with its external mark, the socials as 32 pt
/// circles, each opening Safari (PERSON-10DEC: links are not playback).
private struct PersonLinksRow: View {
    let links: PersonPage.Links

    var body: some View {
        HStack(spacing: Spacing.s8) {
            if let imdb = links.imdb, let url = URL(string: imdb) {
                Link(destination: url) {
                    HStack(spacing: Spacing.iconGap) {
                        Text(verbatim: "IMDb")
                            .kitFont(.caption, weight: .medium)
                            .foregroundStyle(.white)
                        GlyphIcon(glyph: .external13, size: 13, textStyle: .caption)
                            .foregroundStyle(.white.opacity(0.4))
                    }
                    .padding(.leading, Spacing.s12)
                    .padding(.trailing, Spacing.s8 + Spacing.s2)
                    .frame(height: 32)
                    .overlay(Capsule().strokeBorder(.white.opacity(0.2), lineWidth: 2))
                    .frame(minHeight: 44)
                    .contentShape(.rect)
                }
                .accessibilityLabel(Text(.personOnImdb))
            }
            ForEach(links.socials, id: \.url) { social in
                if let url = URL(string: social.url), let glyph = social.kind.glyph {
                    Link(destination: url) {
                        GlyphIcon(glyph: glyph, size: 14)
                            .foregroundStyle(.white)
                            .frame(width: 32, height: 32)
                            .overlay(Circle().strokeBorder(.white.opacity(0.2), lineWidth: 2))
                            .frame(width: 44, height: 44)
                            .contentShape(.rect)
                    }
                    .accessibilityLabel(Text(verbatim: social.label))
                }
            }
        }
        // The 44 pt targets reach past the drawn 32 pt marks.
        .padding(.vertical, -Spacing.s6)
    }
}

extension PersonPage.Social.Kind {
    var glyph: Glyph? {
        switch self {
        case .instagram: .instagram14
        case .tiktok: .tiktok14
        case .x: .x14
        case .youtube: .youtube14
        case .unknown: nil
        }
    }
}

/// What to read under the links: the biography, family and awards, and
/// the viewer's watched line.
private struct PersonReading: View {
    let page: PersonPage
    let me: PersonMe?
    let onReadMore: () -> Void
    let onAwards: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if !page.biography.isEmpty {
                biography
            }
            if !page.family.isEmpty {
                PersonFamily(family: page.family, onAwards: onAwards)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .recordsSnapshotFrame("person-family")
            }
            if let watched = me?.watched {
                PersonWatchedLine(watched: watched)
                    .recordsSnapshotFrame("person-watched")
            } else if me == nil, model.phase == .signedIn {
                // The web's `WatchedHole` while `/me` is on its way, so the
                // page doesn't move when the line lands. Once it says
                // nothing was watched the room goes: Known for keeps one
                // section gap under the head (owner, 11 Dec).
                PersonWatchedLine(watched: .placeholder)
                    .hidden()
                    .accessibilityHidden(true)
                    .recordsSnapshotFrame("person-watched")
            }
        }
    }

    /// Three lines (five at the accessibility sizes) that hug their text,
    /// the paragraphs run on, "… more" on the last line when cut.
    private var biography: some View {
        ClampedText(
            text: page.biography,
            font: .body,
            opacity: 0.8,
            lines: typeSize.isAccessibilitySize ? 5 : 3,
            textFrame: "person-bio-text",
            moreFrame: "person-bio-more",
            onReadMore: onReadMore
        )
        .recordsSnapshotFrame("person-biography")
    }
}

/// Up to three lines: married to (the name opens their page when TMDB knows
/// them), the children, the awards (scrolls to Awards, as the web's anchor).
private struct PersonFamily: View {
    let family: PersonPage.Family
    let onAwards: () -> Void

    @Environment(\.openPerson) private var openPerson
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            if let spouse = family.spouse {
                PersonFactLine(glyph: .heart13) {
                    Text(spouseLine(spouse))
                }
            }
            if let children = family.children {
                PersonFactLine(glyph: .user13) {
                    Text(childrenLine(children))
                }
            }
            if let awards = family.awards {
                Button(action: onAwards) {
                    PersonFactLine(glyph: .award13) {
                        Text(verbatim: awards)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
            }
        }
        .environment(\.openURL, OpenURLAction { url in
            guard url.scheme == Self.scheme, let id = Int(url.host() ?? ""), let openPerson else {
                return .discarded
            }
            openPerson(PersonRoute(id: id, name: url.lastPathComponent))
            return .handled
        })
    }

    private static let scheme = "tvseries-person"

    private func spouseLine(_ spouse: PersonPage.Spouse) -> AttributedString {
        AttributedString(String(localized: .personMarriedTo) + " ") + name(spouse.person) + AttributedString(spouse.years)
    }

    /// "Daughter Taylor Dearden", "Sons A, B and C".
    private func childrenLine(_ children: PersonPage.Children) -> AttributedString {
        var line = AttributedString(children.label + " ")
        for (index, person) in children.people.enumerated() {
            if index > 0 {
                line += AttributedString(index == children.people.count - 1 ? String(localized: .personAnd) : ", ")
            }
            line += name(person)
        }
        return line
    }

    /// A name in white; one TMDB knows links to their page.
    private func name(_ person: PersonPage.FamilyPerson) -> AttributedString {
        var name = AttributedString(person.name)
        name.foregroundColor = .white
        if let id = person.id, openPerson != nil,
           let url = URL(string: "\(Self.scheme)://\(id)/\(person.name.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? "")") {
            name.link = url
            name.font = Font(KitFont.uiFont(face: .inter, size: 14, weight: .medium, textStyle: .subheadline, typeSize: typeSize, legibility: legibility))
        }
        return name
    }
}

/// Under a 2 pt white/8 rule: "Watched **74 episodes**, 3 of 67 series".
private struct PersonWatchedLine: View {
    let watched: PersonMe.Watched

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            Rectangle()
                .fill(.white.opacity(0.08))
                .frame(height: 2)
                .clipShape(.rect(cornerRadius: 2))
                .accessibilityHidden(true)
            PersonFactLine(glyph: .eye13) {
                Text(line)
            }
        }
    }

    private var line: AttributedString {
        var episodes = AttributedString(watched.episodes)
        episodes.foregroundColor = .white
        episodes.font = Font(KitFont.uiFont(face: .inter, size: 14, weight: .semibold, textStyle: .subheadline, typeSize: typeSize, legibility: legibility))
        return AttributedString(String(localized: .personWatched) + " ") + episodes + AttributedString(", " + watched.series)
    }
}
