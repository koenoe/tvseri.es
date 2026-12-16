import Core
import SwiftUI

/// The credits as the web's end roll (`CreditBlocks.tsx`), centred, in the
/// server's order (Directed by, Written by, Guest starring, Starring, the
/// rest): each role's overline, then crew as names and cast as name ·
/// character pairs in two equal columns. Open wide it's the board's roll
/// (blocks 32 apart after a 100 pt lead, so the names start clear of the top
/// fade); closed and tall the web's below-lg list (16 apart, crew names on
/// one line). The roll draws it twice; the copy is hidden from VoiceOver.
struct CreditBlocks: View {
    let credits: [Episode.Credit]
    let wide: Bool
    var copy = false

    /// Initial top lead open wide: starts the first block cleanly below the top
    /// fade mask on the 669 pt tall Duo display without leaving half the pane
    /// empty or creating an oversized gap between loop passes.
    private static let wideLead: CGFloat = 100

    var body: some View {
        VStack(spacing: wide ? Spacing.s32 : Spacing.s16) {
            ForEach(credits, id: \.role) { credit in
                block(credit)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.top, wide ? Self.wideLead : Spacing.s32)
        .accessibilityHidden(copy)
    }

    private func block(_ credit: Episode.Credit) -> some View {
        VStack(spacing: wide ? Spacing.s8 : Spacing.s6) {
            Text(credit.role)
                .textCase(.uppercase)
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityAddTraits(.isHeader)
            // Cast carry their character; crew carry none.
            if credit.people.contains(where: { !$0.role.isEmpty }) {
                VStack(spacing: wide ? Spacing.s6 : Spacing.s4) {
                    ForEach(credit.people) { person in
                        pair(person)
                    }
                }
            } else {
                names(credit.people)
            }
        }
        .multilineTextAlignment(.center)
    }

    /// Open wide one name a line; closed and tall on one line, comma
    /// separated (the web's below-lg block).
    @ViewBuilder private func names(_ people: [Person]) -> some View {
        if wide {
            VStack(spacing: Spacing.s6) {
                ForEach(people) { person in
                    Text(person.name)
                        .accessibilityIdentifier("credit-person-\(person.id)")
                }
            }
            // The web's credits roll from 896: `font-medium text-[16px] leading-[22px]`.
            .kitFont(.body, weight: .medium, lineHeight: 22)
            .foregroundStyle(.white)
        } else {
            Text(people.map(\.name).joined(separator: ", "))
                .kitFont(.bodySm)
                .foregroundStyle(.white)
        }
    }

    /// The name right-aligned to the middle, the character left of it.
    private func pair(_ person: Person) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: wide ? Spacing.s16 : Spacing.s24) {
            Text(person.name)
                .kitFont(.bodySm, weight: .medium)
                .multilineTextAlignment(.trailing)
                .frame(maxWidth: .infinity, alignment: .trailing)
            Text(person.role)
                .kitFont(.bodySm)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .foregroundStyle(.white.opacity(0.6))
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("credit-person-\(person.id)")
    }
}
