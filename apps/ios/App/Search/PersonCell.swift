import Core
import SwiftUI

struct PersonCell: View {
    let person: SearchResults.PersonResult
    let face: CGFloat
    let showsKnownFor: Bool

    var body: some View {
        VStack(spacing: 0) {
            Picture(person.image, .face)
                .frame(width: face, height: face)
                .overlay(Circle().strokeBorder(.black.opacity(0.1), lineWidth: 1))
                .padding(.bottom, Spacing.s12)
            Text(person.name)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(Color.rkText)
                .lineLimit(2)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 48, alignment: .top)
            if !person.role.isEmpty {
                MetaItem(text: person.role, glyph: .user13, color: .rkW64)
            }
            if showsKnownFor, !person.knownFor.isEmpty {
                MetaItem(text: person.knownFor, glyph: .star13, color: .rkW64)
            }
        }
        .padding(.vertical, Spacing.s4)
        .accessibilityElement(children: .combine)
    }
}
